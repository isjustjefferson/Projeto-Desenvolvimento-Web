import { Injectable } from '@nestjs/common';
import type { Prioridade } from '../contrato.js';
import type { EntradaCriticidade } from './criticidade.js';

export const PROVEDOR_CRITICIDADE_IA = 'PROVEDOR_CRITICIDADE_IA';

const PRIORIDADES: Prioridade[] = ['BAIXA', 'MEDIA', 'ALTA', 'CRITICA'];
const TEMPO_LIMITE_PADRAO = 7_000;

export interface ClassificacaoIa {
  prioridadeSugerida: Prioridade;
  pontuacao: number;
  motivos: string[];
  confianca: number;
  justificativa: string;
  modelo: string;
}

export interface ProvedorCriticidadeIa {
  classificar(entrada: EntradaCriticidade): Promise<ClassificacaoIa>;
}

export class ErroProvedorIa extends Error {
  constructor(
    mensagem: string,
    readonly tentavel: boolean,
  ) {
    super(mensagem);
    this.name = 'ErroProvedorIa';
  }
}

function tempoLimite(): number {
  const valor = Number(process.env.CRITICIDADE_IA_TIMEOUT_MS);
  if (!Number.isFinite(valor)) return TEMPO_LIMITE_PADRAO;
  return Math.min(60_000, Math.max(1_000, Math.trunc(valor)));
}

function urlApi(): string {
  const texto = process.env.CRITICIDADE_IA_URL?.trim();
  if (!texto || !URL.canParse(texto)) {
    throw new ErroProvedorIa('CRITICIDADE_IA_URL inválida.', false);
  }
  const url = new URL(texto);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password
  ) {
    throw new ErroProvedorIa(
      'CRITICIDADE_IA_URL deve ser uma URL HTTP(S) sem credenciais.',
      false,
    );
  }
  return url.toString();
}

function token(): string {
  const valor = process.env.CRITICIDADE_IA_TOKEN?.trim();
  if (!valor) {
    throw new ErroProvedorIa('CRITICIDADE_IA_TOKEN não configurado.', false);
  }
  return valor;
}

function objeto(valor: unknown): Record<string, unknown> {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) {
    throw new ErroProvedorIa('A API de IA não retornou um objeto JSON.', false);
  }
  return valor as Record<string, unknown>;
}

function texto(valor: unknown, limite: number): string {
  if (typeof valor !== 'string') {
    throw new ErroProvedorIa('A API de IA retornou um texto inválido.', false);
  }
  const normalizado = valor.trim();
  if (!normalizado) {
    throw new ErroProvedorIa('A API de IA retornou um texto vazio.', false);
  }
  return normalizado.slice(0, limite);
}

function statusTentavel(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

function validarResposta(valor: unknown): ClassificacaoIa {
  const dados = objeto(valor);
  const prioridadeSugerida = dados.prioridade_sugerida;
  if (
    typeof prioridadeSugerida !== 'string' ||
    !PRIORIDADES.includes(prioridadeSugerida as Prioridade)
  ) {
    throw new ErroProvedorIa(
      'A API de IA retornou uma prioridade inválida.',
      false,
    );
  }

  const pontuacao = Number(dados.pontuacao);
  if (!Number.isFinite(pontuacao)) {
    throw new ErroProvedorIa(
      'A API de IA retornou uma pontuação inválida.',
      false,
    );
  }

  const motivosBrutos = dados.motivos;
  if (!Array.isArray(motivosBrutos)) {
    throw new ErroProvedorIa('A API de IA não retornou motivos.', false);
  }
  const motivos = motivosBrutos
    .filter(
      (motivo): motivo is string =>
        typeof motivo === 'string' && !!motivo.trim(),
    )
    .map((motivo) => motivo.trim().slice(0, 160))
    .slice(0, 4);
  if (!motivos.length) {
    throw new ErroProvedorIa(
      'A API de IA não retornou motivos válidos.',
      false,
    );
  }

  const confiancaBruta = Number(dados.confianca);
  const confianca = Number.isFinite(confiancaBruta)
    ? Math.min(1, Math.max(0, confiancaBruta))
    : 0.5;

  return {
    prioridadeSugerida: prioridadeSugerida as Prioridade,
    pontuacao: Math.round(Math.min(100, Math.max(0, pontuacao))),
    motivos,
    confianca,
    justificativa:
      typeof dados.justificativa === 'string'
        ? dados.justificativa.trim().slice(0, 400)
        : '',
    modelo: texto(dados.modelo, 120),
  };
}

@Injectable()
export class ApiCriticidadeProvider implements ProvedorCriticidadeIa {
  async classificar(entrada: EntradaCriticidade): Promise<ClassificacaoIa> {
    const endpoint = urlApi();
    const autorizacao = token();

    let resposta: Response;
    try {
      resposta = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${autorizacao}`,
        },
        redirect: 'error',
        signal: AbortSignal.timeout(tempoLimite()),
        body: JSON.stringify({
          titulo: entrada.titulo.trim().slice(0, 300),
          descricao: entrada.descricao.trim().slice(0, 4000),
          categoria: entrada.categoria,
          local: entrada.local ?? null,
        }),
      });
    } catch (erro) {
      const nome = erro instanceof Error ? erro.name : 'desconhecido';
      const mensagem =
        nome === 'TimeoutError' || nome === 'AbortError'
          ? 'Tempo limite ao consultar a API de IA.'
          : 'Falha de conexão com a API de IA.';
      throw new ErroProvedorIa(mensagem, true);
    }

    if (!resposta.ok) {
      throw new ErroProvedorIa(
        `API de IA respondeu HTTP ${resposta.status}.`,
        statusTentavel(resposta.status),
      );
    }

    let corpo: unknown;
    try {
      corpo = await resposta.json();
    } catch {
      throw new ErroProvedorIa(
        'A API de IA retornou uma resposta JSON inválida.',
        false,
      );
    }

    return validarResposta(corpo);
  }
}
