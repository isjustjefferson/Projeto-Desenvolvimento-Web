import {
  BadRequestException, ConflictException, HttpException, HttpStatus, Inject, Injectable, Logger,
  NotFoundException, ServiceUnavailableException, UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { ChamadosService } from '../chamados/chamados.service.js';
import type { UsuarioInterno } from '../dados/seed.js';

export const tiposImagemOcr = ['image/jpeg', 'image/jpg', 'image/png'];
const limiteImagemOcr = 5 * 1024 * 1024;
const limiteBase64 = Math.ceil(limiteImagemOcr / 3) * 4;
export const limiteConteudoOcr = limiteBase64 + 30;
const tentativasMaximas = 3;
const limiteRascunhosAtivos = 5;
const namespaceRascunhos = 1347571523;
const assinaturaJpeg = Buffer.from([0xff, 0xd8, 0xff]);
const assinaturaPng = Buffer.from('89504e470d0a1a0a', 'hex');

function decodificarImagem(mimeType: string, conteudo: string) {
  if (!tiposImagemOcr.includes(mimeType)) {
    throw new BadRequestException('O OCR do computador aceita imagens JPEG e PNG.');
  }
  const mime = mimeType === 'image/jpg' ? 'image/jpeg' : mimeType;
  const cabecalho = /^data:(image\/(?:jpeg|jpg|png));base64,/i.exec(conteudo);
  const mimeDeclarado = cabecalho?.[1]?.toLowerCase().replace(/^image\/jpg$/, 'image/jpeg');
  if (mimeDeclarado && mimeDeclarado !== mime) {
    throw new BadRequestException('O conteúdo da imagem não corresponde ao formato enviado.');
  }
  const base64 = conteudo.slice(cabecalho?.[0].length ?? 0);
  if (!base64 || base64.length > limiteBase64) {
    throw new BadRequestException('Envie uma imagem de até 5 MB.');
  }
  const imagem = Buffer.from(base64, 'base64');
  if (imagem.length > limiteImagemOcr) {
    throw new BadRequestException('Envie uma imagem de até 5 MB.');
  }
  const assinatura = mime === 'image/png' ? assinaturaPng : assinaturaJpeg;
  if (!imagem.subarray(0, assinatura.length).equals(assinatura) || imagem.toString('base64') !== base64) {
    throw new BadRequestException('Não foi possível ler a imagem enviada.');
  }
  return { imagem, mime };
}

interface ItemOcr {
  descricao: string;
  quantidade?: string | null;
  unitario?: string | null;
  valor?: string | null;
}

export interface ResultadoOcr {
  itens: ItemOcr[];
  texto: string;
}

export interface TrabalhoOcr {
  id: number;
  estado: 'PENDENTE' | 'PROCESSANDO' | 'CONCLUIDO' | 'FALHOU';
  resultado: ResultadoOcr | null;
}

@Injectable()
export class OcrTrabalhosService {
  private readonly logger = new Logger(OcrTrabalhosService.name);

  constructor(
    @Inject('DATA_SOURCE') private readonly db: DataSource,
    private readonly chamados: ChamadosService,
  ) {}

  async solicitar(chamadoId: number, despesaId: number, anexoId: number, usuario: UsuarioInterno) {
    this.tokenConfigurado();
    const { anexo } = await this.chamados.obterConteudoAnexoDespesa(chamadoId, despesaId, anexoId, usuario);
    if (!tiposImagemOcr.includes(anexo.mimeType)) {
      throw new BadRequestException('O OCR do computador aceita imagens JPEG e PNG.');
    }
    const [enfileirado] = await this.db.query<{ id: number }[]>(
      `WITH enfileirado AS (INSERT INTO trabalhos_ocr (anexo_id) VALUES ($1)
       ON CONFLICT (anexo_id) DO UPDATE SET estado = 'PENDENTE', tentativas = 0,
         reserva = NULL, reserva_ate = NULL, resultado = NULL, atualizado_em = now()
       WHERE trabalhos_ocr.estado = 'FALHOU' RETURNING id)
       SELECT id FROM enfileirado`,
      [anexoId],
    );
    if (enfileirado) this.logger.log({ evento: 'ocr_enfileirado', trabalhoId: enfileirado.id });
    return this.consultar(chamadoId, despesaId, anexoId, usuario);
  }

  async consultar(chamadoId: number, despesaId: number, anexoId: number, usuario: UsuarioInterno) {
    await this.chamados.validarAcessoFinanceiro(chamadoId, usuario);
    if (!process.env.OCR_WORKER_TOKEN?.trim()) return { habilitado: false, trabalho: null };
    const [trabalho] = await this.db.query<TrabalhoOcr[]>(
      `SELECT t.id, t.estado, t.resultado
         FROM trabalhos_ocr t
         JOIN anexos_despesa a ON a.id = t.anexo_id
         JOIN despesas d ON d.id = a.despesa_id
        WHERE t.anexo_id = $1 AND a.despesa_id = $2 AND d.chamado_id = $3`,
      [anexoId, despesaId, chamadoId],
    );
    return { habilitado: true, trabalho: trabalho ?? null };
  }

  async solicitarRascunho(chamadoId: number, usuario: UsuarioInterno, mimeType: string, conteudo: string) {
    this.tokenConfigurado();
    await this.chamados.validarLancamentoDespesa(chamadoId, usuario);
    const { imagem, mime } = decodificarImagem(mimeType, conteudo);
    const hash = createHash('sha256').update(imagem).digest('hex');
    const { resposta, enfileirado } = await this.db.transaction(async (conexao) => {
      // Serializa os pedidos do mesmo usuário para aplicar a cota sem corridas.
      await conexao.query('SELECT pg_advisory_xact_lock($1, $2)', [namespaceRascunhos, usuario.id]);
      await this.limparExpirados(conexao);
      const [existente] = await conexao.query<(TrabalhoOcr & { tentativas: number })[]>(
        `SELECT id, estado, resultado, tentativas FROM trabalhos_ocr
          WHERE rascunho_usuario_id = $1 AND rascunho_chamado_id = $2 AND rascunho_hash = $3
            AND rascunho_expira_em > now()
          FOR UPDATE`,
        [usuario.id, chamadoId, hash],
      );
      if (existente && (existente.estado !== 'FALHOU' || existente.tentativas >= tentativasMaximas)) {
        const { id, estado, resultado } = existente;
        return { resposta: { habilitado: true, trabalho: { id, estado, resultado } }, enfileirado: false };
      }
      const [{ ativos }] = await conexao.query<{ ativos: number }[]>(
        `SELECT count(*)::integer AS ativos FROM trabalhos_ocr
          WHERE rascunho_usuario_id = $1 AND rascunho_expira_em > now()
            AND estado IN ('PENDENTE', 'PROCESSANDO')`,
        [usuario.id],
      );
      if (ativos >= limiteRascunhosAtivos) {
        throw new HttpException('Aguarde as análises em andamento para enviar outra foto.', HttpStatus.TOO_MANY_REQUESTS);
      }
      const [trabalho] = existente
        ? await conexao.query<TrabalhoOcr[]>(
          `WITH retomado AS (
             UPDATE trabalhos_ocr SET rascunho_imagem = $2, estado = 'PENDENTE',
               resultado = NULL, atualizado_em = now()
             WHERE id = $1 RETURNING id, estado, resultado
           ) SELECT id, estado, resultado FROM retomado`,
          [existente.id, imagem],
        )
        : await conexao.query<TrabalhoOcr[]>(
          `INSERT INTO trabalhos_ocr (
             rascunho_chamado_id, rascunho_usuario_id, rascunho_hash,
             rascunho_mime_type, rascunho_imagem, rascunho_expira_em
           ) VALUES ($1, $2, $3, $4, $5, now() + interval '30 minutes')
           RETURNING id, estado, resultado`,
          [chamadoId, usuario.id, hash, mime, imagem],
        );
      return { resposta: { habilitado: true, trabalho }, enfileirado: true };
    });
    if (enfileirado) this.logger.log({ evento: 'ocr_enfileirado', trabalhoId: resposta.trabalho.id });
    return resposta;
  }

  async consultarRascunho(chamadoId: number, trabalhoId: number, usuario: UsuarioInterno) {
    await this.chamados.validarLancamentoDespesa(chamadoId, usuario);
    const [trabalho] = await this.db.query<TrabalhoOcr[]>(
      `SELECT id, estado, resultado FROM trabalhos_ocr
        WHERE id = $1 AND rascunho_chamado_id = $2 AND rascunho_usuario_id = $3
          AND rascunho_expira_em > now()`,
      [trabalhoId, chamadoId, usuario.id],
    );
    if (!trabalho) throw new NotFoundException('Análise de OCR inexistente ou expirada.');
    return { habilitado: true, trabalho };
  }

  private async limparExpirados(conexao: Pick<DataSource, 'query'>) {
    await conexao.query('DELETE FROM trabalhos_ocr WHERE rascunho_expira_em <= now()');
  }

  async reservar(token: string | undefined) {
    this.autenticarWorker(token);
    await this.limparExpirados(this.db);
    const esgotados = await this.db.query<{ id: number }[]>(
      `WITH esgotados AS (UPDATE trabalhos_ocr
          SET estado = 'FALHOU', reserva = NULL, reserva_ate = NULL, rascunho_imagem = NULL, atualizado_em = now()
        WHERE estado = 'PROCESSANDO' AND reserva_ate <= now() AND tentativas >= $1
        RETURNING id) SELECT id FROM esgotados`,
      [tentativasMaximas],
    );
    for (const { id } of esgotados) {
      this.logger.warn({ evento: 'ocr_falhou', trabalhoId: id, motivo: 'reserva_expirada' });
    }
    const [trabalho] = await this.db.query<{
      id: number; reserva: string; mimeType: string; conteudo: string; tentativas: number; idadeMs: number;
    }[]>(
      `WITH candidato AS (
         SELECT t.id FROM trabalhos_ocr t
          WHERE (t.estado = 'PENDENTE' OR (t.estado = 'PROCESSANDO' AND t.reserva_ate <= now()))
            AND t.tentativas < $2
            AND (t.rascunho_expira_em IS NULL OR t.rascunho_expira_em > now())
          ORDER BY t.criado_em, t.id LIMIT 1 FOR UPDATE SKIP LOCKED
       ), reservado AS (
         UPDATE trabalhos_ocr t SET estado = 'PROCESSANDO', reserva = $1,
           reserva_ate = LEAST(now() + interval '5 minutes', t.rascunho_expira_em),
           tentativas = tentativas + 1, atualizado_em = now()
         FROM candidato c WHERE t.id = c.id
         RETURNING t.id, t.anexo_id, t.reserva, t.rascunho_mime_type, t.rascunho_imagem,
                   t.tentativas, t.criado_em
       )
       SELECT r.id, r.reserva, COALESCE(a.mime_type, r.rascunho_mime_type) AS "mimeType",
              encode(COALESCE(a.conteudo, r.rascunho_imagem), 'base64') AS conteudo,
              r.tentativas, (EXTRACT(EPOCH FROM now() - r.criado_em) * 1000)::double precision AS "idadeMs"
       FROM reservado r LEFT JOIN anexos_despesa a ON a.id = r.anexo_id`,
      [randomUUID(), tentativasMaximas],
    );
    if (!trabalho) return { trabalho: null };
    const { tentativas, idadeMs, ...dadosWorker } = trabalho;
    this.logger.log({ evento: 'ocr_reservado', trabalhoId: trabalho.id, tentativa: tentativas, idadeMs: Math.round(idadeMs) });
    return { trabalho: dadosWorker };
  }

  async finalizar(token: string | undefined, id: number, reserva: string, resultado: ResultadoOcr | null) {
    this.autenticarWorker(token);
    const [atualizado] = await this.db.query<{ id: number }[]>(
      `WITH atualizado AS (
         UPDATE trabalhos_ocr SET estado = $3, resultado = $4::jsonb, reserva = NULL,
           reserva_ate = NULL, rascunho_imagem = NULL, atualizado_em = now()
         WHERE id = $1 AND reserva = $2::uuid AND estado = 'PROCESSANDO' AND reserva_ate > now()
         RETURNING id
       ) SELECT id FROM atualizado`,
      [id, reserva, resultado ? 'CONCLUIDO' : 'FALHOU', resultado ? JSON.stringify(resultado) : null],
    );
    if (!atualizado) throw new ConflictException('A reserva expirou ou já foi usada.');
    if (resultado) this.logger.log({ evento: 'ocr_concluido', trabalhoId: id });
    else this.logger.warn({ evento: 'ocr_falhou', trabalhoId: id, motivo: 'falha_no_processamento' });
    return { ok: true };
  }

  private tokenConfigurado(): string {
    const token = process.env.OCR_WORKER_TOKEN?.trim();
    if (!token) throw new ServiceUnavailableException('O worker de OCR ainda não está configurado.');
    return token;
  }

  private autenticarWorker(token: string | undefined): void {
    const esperado = Buffer.from(this.tokenConfigurado());
    const recebido = Buffer.from(token ?? '');
    if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) {
      throw new UnauthorizedException('Credencial do worker inválida.');
    }
  }
}
