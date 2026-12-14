import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Repository } from 'typeorm';
import { DETALHE_PADRAO_PRESTADOR } from '../common/detalhe.js';
import type { SolicitacaoEntrada, UsuarioPublico } from '../contrato.js';
import { StoreService } from '../dados/store.service.js';
import type { UsuarioInterno } from '../dados/seed.js';
import { CondominioEntity } from '../database/entities/condominio.entity.js';
import { SolicitacaoEntradaEntity } from '../database/entities/solicitacao-entrada.entity.js';
import { UsuarioEntity } from '../database/entities/usuario.entity.js';
import {
  AprovarSolicitacaoDto,
  EntrarCondominioDto,
  RecusarSolicitacaoDto,
} from './dto/condominios.dto.js';

function paraContrato(s: SolicitacaoEntradaEntity): SolicitacaoEntrada {
  return {
    id: s.id,
    usuarioId: s.usuarioId,
    condominioId: s.condominioId,
    status: s.status,
    papelSolicitado: s.papelSolicitado ?? null,
    papelAtribuido: s.papelAtribuido ?? null,
    respondidoPorId: s.respondidoPorId ?? null,
    criadoEm: s.criadoEm.toISOString(),
    respondidoEm: s.respondidoEm ? s.respondidoEm.toISOString() : null,
    usuario: s.usuario
      ? { id: s.usuario.id, nome: s.usuario.nome, email: s.usuario.email }
      : undefined,
    condominio: s.condominio
      ? { id: s.condominio.id, nome: s.condominio.nome }
      : undefined,
  };
}

@Injectable()
export class SolicitacoesService {
  constructor(
    private readonly store: StoreService,
    @Inject('SOLICITACAO_ENTRADA_REPO')
    private readonly solicitacaoRepo: Repository<SolicitacaoEntradaEntity>,
    @Inject('CONDOMINIO_REPO')
    private readonly condominioRepo: Repository<CondominioEntity>,
    @Inject('USUARIO_REPO')
    private readonly usuarioRepo: Repository<UsuarioEntity>,
  ) {}

  async entrar(
    usuario: UsuarioInterno,
    dto: EntrarCondominioDto,
  ): Promise<{ ok: true; solicitacao: SolicitacaoEntrada }> {
    if (usuario.condominioId != null) {
      throw new ConflictException('Você já participa de um condomínio.');
    }
    if (usuario.role !== dto.tipo) {
      throw new ForbiddenException(
        'Você só pode solicitar entrada com o cargo atribuído à sua conta. Se o cargo mudou há pouco, recarregue a página.',
      );
    }

    if (this.usaStore()) {
      const pendente = this.store.getSolicitacaoPendenteDoUsuario(usuario.id);
      if (pendente) {
        throw new ConflictException('Você já possui uma solicitação de entrada pendente.');
      }
      const condominio = this.resolverCondominioStore(dto);
      const solicitacao: SolicitacaoEntrada = {
        id: this.store.incProximoIdSolicitacao(),
        usuarioId: usuario.id,
        condominioId: condominio.id,
        status: 'PENDENTE',
        papelSolicitado: dto.tipo,
        papelAtribuido: null,
        respondidoPorId: null,
        criadoEm: new Date().toISOString(),
        respondidoEm: null,
        condominio: { id: condominio.id, nome: condominio.nome },
      };
      this.store.salvarSolicitacao(solicitacao);
      return { ok: true, solicitacao };
    }

    const pendente = await this.solicitacaoRepo.findOne({
      where: { usuarioId: usuario.id, status: 'PENDENTE' },
    });
    if (pendente) {
      throw new ConflictException('Você já possui uma solicitação de entrada pendente.');
    }

    const condominio = await this.resolverCondominioRepo(dto);
    const entidade = this.solicitacaoRepo.create({
      usuarioId: usuario.id,
      condominioId: condominio.id,
      status: 'PENDENTE',
      papelSolicitado: dto.tipo,
      papelAtribuido: null,
      respondidoPorId: null,
      respondidoEm: null,
    });
    const salva = await this.solicitacaoRepo.save(entidade);
    return {
      ok: true,
      solicitacao: {
        ...paraContrato(salva),
        condominio: { id: condominio.id, nome: condominio.nome },
      },
    };
  }

  async minha(usuario: UsuarioInterno): Promise<{ ok: true; solicitacao: SolicitacaoEntrada | null }> {
    if (this.usaStore()) {
      const ultima = [...this.store.getSolicitacoes()]
        .filter((s) => s.usuarioId === usuario.id)
        .sort((a, b) => b.id - a.id)[0];
      return { ok: true, solicitacao: ultima ?? null };
    }
    const ultima = await this.solicitacaoRepo.findOne({
      where: { usuarioId: usuario.id },
      relations: { usuario: true, condominio: true },
      order: { id: 'DESC' },
    });
    return { ok: true, solicitacao: ultima ? paraContrato(ultima) : null };
  }

  async pendentes(gestor: UsuarioInterno): Promise<{ ok: true; solicitacoes: SolicitacaoEntrada[] }> {
    if (gestor.condominioId == null) {
      throw new ForbiddenException('Você ainda não está vinculado a um condomínio.');
    }

    if (this.usaStore()) {
      const solicitacoes = this.store
        .getSolicitacoesPorCondominio(gestor.condominioId)
        .filter((s) => s.status === 'PENDENTE')
        .map((s) => {
          const usuario = this.store.getUsuarioInternoPorId(s.usuarioId);
          const condominio = this.store.getCondominioPorId(s.condominioId);
          return {
            ...s,
            usuario: usuario
              ? { id: usuario.id, nome: usuario.nome, email: usuario.email }
              : undefined,
            condominio: condominio
              ? { id: condominio.id, nome: condominio.nome }
              : undefined,
          };
        });
      return { ok: true, solicitacoes };
    }

    const solicitacoes = await this.solicitacaoRepo.find({
      where: { condominioId: gestor.condominioId, status: 'PENDENTE' },
      relations: { usuario: true, condominio: true },
      order: { id: 'DESC' },
    });
    return { ok: true, solicitacoes: solicitacoes.map(paraContrato) };
  }

  async aprovar(
    gestor: UsuarioInterno,
    id: number,
    dto: AprovarSolicitacaoDto,
  ): Promise<{ ok: true; solicitacao: SolicitacaoEntrada; usuario: UsuarioPublico }> {
    if (this.usaStore()) {
      const solicitacao = this.buscarSolicitacaoStore(id);
      this.validarGestor(gestor, solicitacao.condominioId);
      this.validarPendente(solicitacao.status);

      const usuario = this.store.getUsuarioInternoPorId(solicitacao.usuarioId);
      if (!usuario) throw new NotFoundException('Usuário não encontrado.');
      if (usuario.condominioId != null) {
        throw new ConflictException('Este usuário já participa de um condomínio.');
      }

      this.validarCargo(usuario.role, dto.papel);
      const detalhe =
        dto.papel === 'PRESTADOR'
          ? (usuario.unidade || usuario.setor || DETALHE_PADRAO_PRESTADOR)
          : undefined;

      const atualizado: UsuarioInterno = {
        ...usuario,
        role: dto.papel,
        condominioId: solicitacao.condominioId,
        especialidade:
          dto.papel === 'PRESTADOR' ? (dto.especialidade?.trim() || usuario.especialidade) : undefined,
        unidade: detalhe ?? usuario.unidade,
        setor: detalhe ?? dto.setor?.trim() ?? usuario.setor,
      };
      this.store.atualizarUsuario(atualizado);

      const respondida: SolicitacaoEntrada = {
        ...solicitacao,
        status: 'APROVADA',
        papelAtribuido: dto.papel,
        respondidoPorId: gestor.id,
        respondidoEm: new Date().toISOString(),
      };
      this.store.salvarSolicitacao(respondida);
      return {
        ok: true,
        solicitacao: respondida,
        usuario: this.paraPublico(atualizado),
      };
    }

    return this.usuarioRepo.manager.transaction(async (manager) => {
      const repoSolicitacao = manager.getRepository(SolicitacaoEntradaEntity);
      const repoUsuario = manager.getRepository(UsuarioEntity);

      const solicitacao = await repoSolicitacao.findOne({
        where: { id },
        relations: { usuario: true, condominio: true },
      });
      if (!solicitacao) throw new NotFoundException('Solicitação não encontrada.');
      this.validarGestor(gestor, solicitacao.condominioId);
      this.validarPendente(solicitacao.status);

      const usuario = solicitacao.usuario ?? (await repoUsuario.findOne({ where: { id: solicitacao.usuarioId } }));
      if (!usuario) throw new NotFoundException('Usuário não encontrado.');
      if (usuario.condominioId != null) {
        throw new ConflictException('Este usuário já participa de um condomínio.');
      }

      this.validarCargo(usuario.papel, dto.papel);
      usuario.papel = dto.papel;
      usuario.condominioId = solicitacao.condominioId;
      if (dto.papel === 'PRESTADOR') {
        usuario.especialidade = dto.especialidade?.trim() || usuario.especialidade;
      } else {
        usuario.especialidade = null;
      }
      if (dto.papel === 'PRESTADOR') {
        const detalhe = usuario.unidade || usuario.setor || DETALHE_PADRAO_PRESTADOR;
        usuario.unidade = detalhe;
        usuario.setor = detalhe;
      } else if (dto.setor !== undefined) {
        usuario.setor = dto.setor.trim();
      }
      const usuarioSalvo = await repoUsuario.save(usuario);

      solicitacao.status = 'APROVADA';
      solicitacao.papelAtribuido = dto.papel;
      solicitacao.respondidoPorId = gestor.id;
      solicitacao.respondidoEm = new Date();
      const salva = await repoSolicitacao.save(solicitacao);

      return {
        ok: true,
        solicitacao: paraContrato(salva),
        usuario: this.mapearUsuario(usuarioSalvo),
      };
    });
  }

  async recusar(
    gestor: UsuarioInterno,
    id: number,
    _dto: RecusarSolicitacaoDto,
  ): Promise<{ ok: true; solicitacao: SolicitacaoEntrada }> {
    if (this.usaStore()) {
      const solicitacao = this.buscarSolicitacaoStore(id);
      this.validarGestor(gestor, solicitacao.condominioId);
      this.validarPendente(solicitacao.status);
      const respondida: SolicitacaoEntrada = {
        ...solicitacao,
        status: 'RECUSADA',
        respondidoPorId: gestor.id,
        respondidoEm: new Date().toISOString(),
      };
      this.store.salvarSolicitacao(respondida);
      return { ok: true, solicitacao: respondida };
    }

    const solicitacao = await this.solicitacaoRepo.findOne({
      where: { id },
      relations: { usuario: true, condominio: true },
    });
    if (!solicitacao) throw new NotFoundException('Solicitação não encontrada.');
    this.validarGestor(gestor, solicitacao.condominioId);
    this.validarPendente(solicitacao.status);

    solicitacao.status = 'RECUSADA';
    solicitacao.respondidoPorId = gestor.id;
    solicitacao.respondidoEm = new Date();
    const salva = await this.solicitacaoRepo.save(solicitacao);
    return { ok: true, solicitacao: paraContrato(salva) };
  }

  private resolverCondominioStore(dto: EntrarCondominioDto) {
    let condominio;
    if (dto.tipo === 'CONDOMINO') {
      if (!dto.codigoConvite?.trim()) {
        throw new BadRequestException('Informe o código de convite do condomínio.');
      }
      condominio = this.store.getCondominioPorCodigo(dto.codigoConvite);
      if (!condominio) throw new BadRequestException('Código de convite inválido.');
    } else {
      if (!dto.condominioId) {
        throw new BadRequestException('Selecione o condomínio.');
      }
      condominio = this.store.getCondominioPorId(dto.condominioId);
      if (!condominio) throw new NotFoundException('Condomínio não encontrado.');
    }
    if (!condominio.ativo) throw new BadRequestException('Este condomínio não está ativo.');
    return condominio;
  }

  private async resolverCondominioRepo(dto: EntrarCondominioDto): Promise<CondominioEntity> {
    let condominio: CondominioEntity | null;
    if (dto.tipo === 'CONDOMINO') {
      if (!dto.codigoConvite?.trim()) {
        throw new BadRequestException('Informe o código de convite do condomínio.');
      }
      condominio = await this.condominioRepo.findOne({
        where: { codigoConvite: dto.codigoConvite.trim().toUpperCase() },
      });
      if (!condominio) throw new BadRequestException('Código de convite inválido.');
    } else {
      if (!dto.condominioId) {
        throw new BadRequestException('Selecione o condomínio.');
      }
      condominio = await this.condominioRepo.findOne({ where: { id: dto.condominioId } });
      if (!condominio) throw new NotFoundException('Condomínio não encontrado.');
    }
    if (!condominio.ativo) throw new BadRequestException('Este condomínio não está ativo.');
    return condominio;
  }

  private buscarSolicitacaoStore(id: number): SolicitacaoEntrada {
    const solicitacao = this.store.getSolicitacaoPorId(id);
    if (!solicitacao) throw new NotFoundException('Solicitação não encontrada.');
    return solicitacao;
  }

  private validarGestor(gestor: UsuarioInterno, condominioId: number): void {
    if (gestor.role !== 'SINDICO') {
      throw new ForbiddenException('Apenas o gestor do condomínio pode responder solicitações.');
    }
    if (gestor.condominioId !== condominioId) {
      throw new ForbiddenException('Você não gerencia este condomínio.');
    }
  }

  private validarCargo(atual: string, aprovado: string): void {
    if (atual !== aprovado) {
      throw new ConflictException(
        'O cargo da conta é diferente do aprovado. Recuse o pedido e peça um novo.',
      );
    }
  }

  private validarPendente(status: SolicitacaoEntrada['status']): void {
    if (status !== 'PENDENTE') {
      throw new BadRequestException('Esta solicitação já foi respondida.');
    }
  }

  private usaStore(): boolean {
    return process.env.NODE_ENV === 'test' || !!process.env.VITEST;
  }

  private paraPublico({ senhaHash: _senha, ...usuario }: UsuarioInterno): UsuarioPublico {
    return usuario;
  }

  private mapearUsuario(usuario: UsuarioEntity): UsuarioPublico {
    return {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      role: usuario.papel,
      condominioId: usuario.condominioId ?? null,
      localizacao: usuario.localizacao ?? undefined,
      unidade: usuario.unidade ?? undefined,
      setor: usuario.setor ?? undefined,
      especialidade: usuario.especialidade ?? undefined,
      ativo: usuario.ativo,
      criadoEm: usuario.criadoEm.toISOString(),
    };
  }
}
