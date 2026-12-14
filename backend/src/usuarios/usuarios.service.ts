import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import type { Repository } from 'typeorm';
import { DETALHE_PADRAO_PRESTADOR, detalheAoMudarCargo } from '../common/detalhe.js';
import type { UsuarioPublico, UsuarioResumo } from '../contrato.js';
import { StoreService } from '../dados/store.service.js';
import { ChamadoEntity } from '../database/entities/chamado.entity.js';
import { HistoricoEntity } from '../database/entities/historico.entity.js';
import { TokenResetEntity } from '../database/entities/token-reset.entity.js';
import { UsuarioEntity } from '../database/entities/usuario.entity.js';
import { mapUsuarioToContrato } from '../database/mappers/usuario.mapper.js';
import type { UsuarioInterno } from '../dados/seed.js';
import type { AlterarRoleDto, CriarUsuarioDto } from './dto/usuarios.dto.js';

const SALT_ROUNDS = 10;

@Injectable()
export class UsuariosService {
  constructor(
    private readonly store: StoreService,
    @Inject('USUARIO_REPO') private readonly usuarioRepo: Repository<UsuarioEntity>,
    @Optional()
    @Inject('TOKEN_RESET_REPO')
    private readonly tokenResetRepo?: Repository<TokenResetEntity>,
    @Optional()
    @Inject('CHAMADO_REPO')
    private readonly chamadoRepo?: Repository<ChamadoEntity>,
  ) {}

  async listar(autenticado?: UsuarioInterno): Promise<{ ok: true; usuarios: UsuarioPublico[] }> {
    if (this.usaStore()) {
      let usuarios = this.store.getUsuariosPublicos();
      if (autenticado?.role === 'SINDICO') {
        usuarios = usuarios.filter((u) => u.condominioId === autenticado.condominioId);
      }
      return { ok: true, usuarios };
    }
    const where = autenticado?.role === 'SINDICO' ? { condominioId: autenticado.condominioId ?? -1 } : {};
    const usuarios = await this.usuarioRepo.find({ where: where as any, order: { id: 'ASC' } });
    return { ok: true, usuarios: usuarios.map(mapUsuarioToContrato) };
  }

  async listarResumo(
    autenticado: UsuarioInterno,
  ): Promise<{ ok: true; usuarios: UsuarioResumo[] }> {
    const escopar = autenticado.role !== 'ADMINISTRADOR';
    if (this.usaStore()) {
      let usuarios = this.store.getUsuariosPublicos();
      if (escopar) {
        usuarios = usuarios.filter(
          (u) => u.condominioId === autenticado.condominioId,
        );
      }
      return {
        ok: true,
        usuarios: usuarios.map((usuario) => ({
          id: usuario.id,
          nome: usuario.nome,
          role: usuario.role,
          especialidade: usuario.especialidade,
          condominioId: usuario.condominioId ?? null,
        })),
      };
    }
    const where = escopar
      ? ({ condominioId: autenticado.condominioId ?? -1 } as any)
      : {};
    const usuarios = await this.usuarioRepo.find({
      where,
      order: { id: 'ASC' },
    });
    return {
      ok: true,
      usuarios: usuarios.map((u) => ({
        id: u.id,
        nome: u.nome,
        role: u.papel,
        especialidade: u.especialidade ?? undefined,
        condominioId: u.condominioId ?? null,
      })),
    };
  }

  async criar(dados: CriarUsuarioDto, autenticado?: UsuarioInterno): Promise<{ ok: true; usuario: UsuarioPublico }> {
    const condominioId = this.condominioDoNovoUsuario(dados, autenticado);
    if (Buffer.byteLength(dados.senha, 'utf8') > 72) {
      throw new BadRequestException('A senha inicial deve ter no máximo 72 bytes.');
    }
    const email = dados.email.trim().toLowerCase();
    if (this.usaStore()) {
      if (this.store.getUsuarioPorEmail(email)) throw new ConflictException('Este e-mail já está cadastrado.');
      const role = dados.role ?? 'CONDOMINO';
      const novo: UsuarioInterno = {
        id: this.store.incProximoIdUsuario(),
        nome: dados.nome.trim(),
        email,
        role,
        condominioId,
        especialidade: role === 'PRESTADOR' ? dados.especialidade?.trim() : undefined,
        setor: role === 'PRESTADOR' ? DETALHE_PADRAO_PRESTADOR : dados.setor?.trim(),
        unidade: role === 'PRESTADOR' ? DETALHE_PADRAO_PRESTADOR : undefined,
        ativo: true,
        criadoEm: new Date().toISOString(),
        senhaHash: await bcrypt.hash(dados.senha, SALT_ROUNDS),
      };
      this.store.salvarUsuario(novo);
      return { ok: true, usuario: this.paraPublico(novo) };
    }
    if (await this.usuarioRepo.findOne({ where: { email } })) {
      throw new ConflictException('Este e-mail já está cadastrado.');
    }
    const role = dados.role ?? 'CONDOMINO';
    const entidade = this.usuarioRepo.create({
      nome: dados.nome.trim(),
      email,
      papel: role,
      condominioId,
      especialidade: role === 'PRESTADOR' ? (dados.especialidade?.trim() ?? null) : null,
      setor: role === 'PRESTADOR' ? DETALHE_PADRAO_PRESTADOR : (dados.setor?.trim() ?? null),
      unidade: role === 'PRESTADOR' ? DETALHE_PADRAO_PRESTADOR : null,
      ativo: true,
      senhaHash: await bcrypt.hash(dados.senha, SALT_ROUNDS),
    });
    const salvo = await this.usuarioRepo.save(entidade);
    return { ok: true, usuario: mapUsuarioToContrato(salvo) };
  }

  // O síndico só cadastra condômino e prestador, já no próprio condomínio (sem o
  // vínculo o usuário sumiria da lista dele). O admin cadastra sem vínculo.
  private condominioDoNovoUsuario(
    dados: CriarUsuarioDto,
    autenticado?: UsuarioInterno,
  ): number | null {
    if (autenticado?.role !== 'SINDICO') return null;
    const role = dados.role ?? 'CONDOMINO';
    if (role !== 'CONDOMINO' && role !== 'PRESTADOR') {
      throw new ForbiddenException('Só o administrador cadastra síndicos e administradores.');
    }
    if (autenticado.condominioId == null) {
      throw new ForbiddenException('Você ainda não está vinculado a um condomínio.');
    }
    return autenticado.condominioId;
  }

  async alterarRole(id: number, dados: AlterarRoleDto, autenticadoId: number): Promise<{ ok: true; usuario: UsuarioPublico }> {
    if (this.usaStore()) {
      const alvo = this.buscarStore(id);
      this.validarProtecao(alvo, autenticadoId);
      if (alvo.role === 'ADMINISTRADOR' && dados.role !== 'ADMINISTRADOR' && this.contarAdminsStore() <= 1) {
        throw new BadRequestException('Não é possível remover o último administrador.');
      }
      const mudanca = detalheAoMudarCargo(alvo, dados.role);
      const atualizado: UsuarioInterno = {
        ...alvo,
        role: dados.role,
        ...(mudanca && {
          unidade: mudanca.detalhe ?? undefined,
          setor: mudanca.detalhe ?? undefined,
        }),
      };
      this.store.atualizarUsuario(atualizado);
      return { ok: true, usuario: this.paraPublico(atualizado) };
    }
    const alvo = await this.usuarioRepo.findOne({ where: { id } });
    if (!alvo) throw new NotFoundException('Usuário não encontrado.');
    if (alvo.id === autenticadoId) throw new BadRequestException('Você não pode realizar esta ação na própria conta.');
    if (alvo.papel === 'ADMINISTRADOR' && dados.role !== 'ADMINISTRADOR') {
      const admins = await this.usuarioRepo.count({ where: { papel: 'ADMINISTRADOR' } });
      if (admins <= 1) throw new BadRequestException('Não é possível remover o último administrador.');
    }
    const mudanca = detalheAoMudarCargo(
      { role: alvo.papel, unidade: alvo.unidade, setor: alvo.setor },
      dados.role,
    );
    if (mudanca) {
      alvo.unidade = mudanca.detalhe;
      alvo.setor = mudanca.detalhe;
    }
    alvo.papel = dados.role;
    const salvo = await this.usuarioRepo.save(alvo);
    return { ok: true, usuario: mapUsuarioToContrato(salvo) };
  }

  async editarDetalhe(id: number, texto: string): Promise<{ ok: true; usuario: UsuarioPublico }> {
    if (this.usaStore()) {
      const alvo = this.buscarStore(id);
      const detalhe = this.normalizarDetalhe(alvo.role, texto);
      const atualizado: UsuarioInterno = {
        ...alvo,
        unidade: detalhe ?? undefined,
        setor: detalhe ?? undefined,
      };
      this.store.atualizarUsuario(atualizado);
      return { ok: true, usuario: this.paraPublico(atualizado) };
    }
    const alvo = await this.usuarioRepo.findOne({ where: { id } });
    if (!alvo) throw new NotFoundException('Usuário não encontrado.');
    const detalhe = this.normalizarDetalhe(alvo.papel, texto);
    alvo.unidade = detalhe;
    alvo.setor = detalhe;
    const salvo = await this.usuarioRepo.save(alvo);
    return { ok: true, usuario: mapUsuarioToContrato(salvo) };
  }

  private normalizarDetalhe(role: string, texto: string): string | null {
    if (role !== 'CONDOMINO' && role !== 'PRESTADOR') {
      throw new BadRequestException('Só é possível editar o detalhe de condômino ou prestador.');
    }
    return texto.trim() || (role === 'PRESTADOR' ? DETALHE_PADRAO_PRESTADOR : null);
  }

  async excluir(id: number, autenticadoId: number): Promise<{ ok: true }> {
    if (this.usaStore()) {
      const alvo = this.buscarStore(id);
      this.validarProtecao(alvo, autenticadoId);
      if (alvo.role === 'ADMINISTRADOR' && this.contarAdminsStore() <= 1) {
        throw new BadRequestException('Não é possível excluir o último administrador.');
      }
      this.store.excluirUsuario(id);
      return { ok: true };
    }
    const alvo = await this.usuarioRepo.findOne({ where: { id } });
    if (!alvo) throw new NotFoundException('Usuário não encontrado.');
    if (alvo.id === autenticadoId) throw new BadRequestException('Você não pode realizar esta ação na própria conta.');
    if (alvo.papel === 'ADMINISTRADOR') {
      const admins = await this.usuarioRepo.count({ where: { papel: 'ADMINISTRADOR' } });
      if (admins <= 1) throw new BadRequestException('Não é possível excluir o último administrador.');
    }
    await this.usuarioRepo.delete(id);
    return { ok: true };
  }

  async gerarTokenReset(
    id: number,
    autenticado: UsuarioInterno,
  ): Promise<{ ok: true; token: string; expiraEm: string }> {
    const token = randomBytes(32).toString('base64url');
    const expiraEm = new Date(Date.now() + 60 * 60 * 1000);

    if (this.usaStore()) {
      const alvo = this.buscarStore(id);
      this.validarPodeGerarToken(autenticado, alvo);
      this.store.salvarTokenReset({
        id: this.store.incProximoIdTokenReset(),
        usuarioId: alvo.id,
        token,
        expiraEm,
        usadoEm: null,
        criadoEm: new Date(),
      });
      return { ok: true, token, expiraEm: expiraEm.toISOString() };
    }

    const alvo = await this.usuarioRepo.findOne({ where: { id } });
    if (!alvo) throw new NotFoundException('Usuário não encontrado.');
    this.validarPodeGerarToken(autenticado, {
      role: alvo.papel,
      condominioId: alvo.condominioId,
    });
    if (!this.tokenResetRepo) {
      throw new BadRequestException('Persistência de tokens indisponível.');
    }
    const entidade = this.tokenResetRepo.create({ usuarioId: alvo.id, token, expiraEm });
    await this.tokenResetRepo.save(entidade);
    return { ok: true, token, expiraEm: expiraEm.toISOString() };
  }

  private validarPodeGerarToken(
    autenticado: UsuarioInterno,
    alvo: { role: string; condominioId?: number | null },
  ): void {
    if (autenticado.role === 'ADMINISTRADOR') return;
    if (autenticado.role !== 'SINDICO') {
      throw new ForbiddenException('Acesso restrito ao gestor ou administrador.');
    }
    if (autenticado.condominioId == null || alvo.condominioId !== autenticado.condominioId) {
      throw new ForbiddenException('Você só pode gerar tokens para usuários do seu condomínio.');
    }
  }

  private usaStore(): boolean {
    return process.env.NODE_ENV === 'test' || !!process.env.VITEST;
  }

  private validarProtecao(alvo: UsuarioInterno, autenticadoId: number): void {
    if (alvo.id === autenticadoId) {
      throw new BadRequestException('Você não pode realizar esta ação na própria conta.');
    }
  }

  private buscarStore(id: number): UsuarioInterno {
    const usuario = this.store.getUsuarioInternoPorId(id);
    if (!usuario) throw new NotFoundException('Usuário não encontrado.');
    return usuario;
  }

  private contarAdminsStore(): number {
    return this.store.getUsuariosInternos().filter((u) => u.role === 'ADMINISTRADOR').length;
  }

  
  async impactoDesvinculacao(
    id: number,
    autenticado: UsuarioInterno,
  ): Promise<{ ok: true; usuario: UsuarioPublico; chamadosAtivos: number; chamados: { id: number; titulo: string; status: string }[] }> {
    if (this.usaStore()) {
      const alvo = this.buscarStore(id);
      this.validarPodeGerenciarVinculo(autenticado, alvo);
      const ativos = this.store.getChamados().filter((c) => c.prestadorId === alvo.id && this.ehChamadoAtivoPrestador(c.status));
      return { ok: true, usuario: this.paraPublico(alvo), chamadosAtivos: ativos.length, chamados: ativos.map((c) => ({ id: c.id, titulo: c.titulo, status: c.status })) };
    }
    const alvo = await this.usuarioRepo.findOne({ where: { id } });
    if (!alvo) throw new NotFoundException('Usu?rio n?o encontrado.');
    this.validarPodeGerenciarVinculo(autenticado, this.entidadeParaInterno(alvo));
    const chamadoRepo = this.chamadoRepo ?? this.usuarioRepo.manager.getRepository(ChamadoEntity);
    const ativos = await chamadoRepo.find({
      where: [
        { tecnicoId: alvo.id, status: 'AGUARDANDO_ACEITE' as any },
        { tecnicoId: alvo.id, status: 'REVISADO' as any },
        { tecnicoId: alvo.id, status: 'EM_ANDAMENTO' as any },
      ],
      order: { id: 'ASC' },
      select: { id: true, titulo: true, status: true } as any,
    });
    return { ok: true, usuario: mapUsuarioToContrato(alvo), chamadosAtivos: ativos.length, chamados: ativos.map((c: any) => ({ id: c.id, titulo: c.titulo, status: c.status })) };
  }

  async desvincular(
    id: number,
    autenticado: UsuarioInterno,
    forcar = false,
  ): Promise<{ ok: true; usuario: UsuarioPublico; chamadosReabertos: number; chamados: { id: number; titulo: string; status: string }[] }> {
    if (this.usaStore()) {
      const alvo = this.buscarStore(id);
      this.validarPodeGerenciarVinculo(autenticado, alvo);
      if (alvo.condominioId == null) {
        return { ok: true, usuario: this.paraPublico(alvo), chamadosReabertos: 0, chamados: [] };
      }
      const ativos = this.store.getChamados().filter((c) => c.prestadorId === alvo.id && this.ehChamadoAtivoPrestador(c.status));
      if (ativos.length > 0 && !forcar) {
        throw new ConflictException({ message: 'O prestador possui chamados ativos. Confirme o desv?nculo para reabri-los.', codigo: 'DESVINCULO_COM_CHAMADOS_ATIVOS', chamadosAtivos: ativos.length, chamados: ativos.map((c) => ({ id: c.id, titulo: c.titulo, status: c.status })) } as any);
      }
      const agora = new Date().toISOString();
      const reabertos: { id: number; titulo: string; status: string }[] = [];
      for (const chamado of ativos) {
        const de = chamado.status;
        const para = 'REVISADO' as const;
        const historico = {
          id: this.store.incProximoIdHistorico(),
          usuarioId: autenticado.id,
          de,
          para,
          dataHora: agora,
          observacao: de === 'EM_ANDAMENTO'
            ? 'Chamado reaberto para triagem porque o prestador foi desvinculado do condom?nio durante a execu??o.'
            : 'Chamado reaberto para triagem porque o prestador foi desvinculado do condom?nio antes do aceite.',
        };
        const atualizado = { ...chamado, status: para, prestadorId: null, atualizadoEm: agora, historico: [...(chamado.historico ?? []), historico] };
        this.store.salvarChamado(atualizado as any);
        reabertos.push({ id: chamado.id, titulo: chamado.titulo, status: para });
      }
      const atualizado: UsuarioInterno = { ...alvo, condominioId: null, role: alvo.role === 'SINDICO' ? 'CONDOMINO' : alvo.role };
      this.store.atualizarUsuario(atualizado);
      return { ok: true, usuario: this.paraPublico(atualizado), chamadosReabertos: reabertos.length, chamados: reabertos };
    }

    const alvo = await this.usuarioRepo.findOne({ where: { id } });
    if (!alvo) throw new NotFoundException('Usu?rio n?o encontrado.');
    this.validarPodeGerenciarVinculo(autenticado, this.entidadeParaInterno(alvo));
    if (alvo.condominioId == null) {
      return { ok: true, usuario: mapUsuarioToContrato(alvo), chamadosReabertos: 0, chamados: [] };
    }

    const reabertos: { id: number; titulo: string; status: string }[] = [];
    await this.usuarioRepo.manager.transaction(async (manager) => {
      const usuarioRepo = manager.getRepository(UsuarioEntity);
      const cRepo = manager.getRepository(ChamadoEntity);
      const hRepo = manager.getRepository(HistoricoEntity);
      const alvoTx = await usuarioRepo.findOne({ where: { id } });
      if (!alvoTx) throw new NotFoundException('Usu?rio n?o encontrado.');
      this.validarPodeGerenciarVinculo(autenticado, this.entidadeParaInterno(alvoTx));

      const ativosTx = await cRepo.find({
        where: [
          { tecnicoId: alvoTx.id, status: 'AGUARDANDO_ACEITE' as any },
          { tecnicoId: alvoTx.id, status: 'REVISADO' as any },
          { tecnicoId: alvoTx.id, status: 'EM_ANDAMENTO' as any },
        ],
        order: { id: 'ASC' },
      });
      if (ativosTx.length > 0 && !forcar) {
        throw new ConflictException({ message: 'O prestador possui chamados ativos. Confirme o desv?nculo para reabri-los.', codigo: 'DESVINCULO_COM_CHAMADOS_ATIVOS', chamadosAtivos: ativosTx.length, chamados: ativosTx.map((c: any) => ({ id: c.id, titulo: c.titulo, status: c.status })) } as any);
      }

      for (const chamado of ativosTx as any[]) {
        const de = chamado.status as string;
        chamado.status = 'REVISADO';
        chamado.prestadorId = null;
        await cRepo.save(chamado);
        await hRepo.save(hRepo.create({
          chamadoId: chamado.id,
          usuarioId: autenticado.id,
          deStatus: de as any,
          paraStatus: 'REVISADO' as any,
          observacao: de === 'EM_ANDAMENTO'
            ? 'Chamado reaberto para triagem porque o prestador foi desvinculado do condom?nio durante a execu??o.'
            : 'Chamado reaberto para triagem porque o prestador foi desvinculado do condom?nio antes do aceite.',
        }));
        reabertos.push({ id: chamado.id, titulo: chamado.titulo, status: 'REVISADO' });
      }

      alvoTx.condominioId = null;
      if (alvoTx.papel === 'SINDICO') alvoTx.papel = 'CONDOMINO';
      await usuarioRepo.save(alvoTx);
    });

    const salvo = await this.usuarioRepo.findOne({ where: { id } });
    return { ok: true, usuario: mapUsuarioToContrato(salvo!), chamadosReabertos: reabertos.length, chamados: reabertos };
  }

  private ehChamadoAtivoPrestador(status: string): boolean {
    return status === 'AGUARDANDO_ACEITE' || status === 'REVISADO' || status === 'EM_ANDAMENTO';
  }

  private entidadeParaInterno(u: UsuarioEntity): UsuarioInterno {
    return {
      id: u.id,
      nome: u.nome,
      email: u.email,
      role: u.papel as any,
      condominioId: u.condominioId ?? null,
      especialidade: u.especialidade ?? undefined,
      setor: u.setor ?? undefined,
      ativo: u.ativo,
      senhaHash: u.senhaHash,
    } as UsuarioInterno;
  }

  private validarPodeGerenciarVinculo(autenticado: UsuarioInterno, alvo: UsuarioInterno): void {
    if (alvo.id === autenticado.id) {
      throw new BadRequestException('Voc? n?o pode desvincular a pr?pria conta.');
    }
    if (autenticado.role === 'ADMINISTRADOR') return;
    if (autenticado.role !== 'SINDICO') {
      throw new ForbiddenException('Acesso restrito ao gestor ou administrador.');
    }
    if (autenticado.condominioId == null || alvo.condominioId !== autenticado.condominioId) {
      throw new ForbiddenException('Voc? s? pode gerenciar membros do seu condom?nio.');
    }
    if (alvo.role === 'SINDICO' || alvo.role === 'ADMINISTRADOR') {
      throw new ForbiddenException('O gestor n?o pode desvincular outro gestor ou administrador.');
    }
    if (alvo.role !== 'CONDOMINO' && alvo.role !== 'PRESTADOR') {
      throw new ForbiddenException('Perfil n?o permitido para desv?nculo.');
    }
  }
private paraPublico({ senhaHash: _senha, ...usuario }: UsuarioInterno): UsuarioPublico {
    return usuario;
  }
}
