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
import type { UsuarioPublico, UsuarioResumo } from '../contrato.js';
import { StoreService } from '../dados/store.service.js';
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
  ) {}

  async listar(): Promise<{ ok: true; usuarios: UsuarioPublico[] }> {
    if (this.usaStore()) return { ok: true, usuarios: this.store.getUsuariosPublicos() };
    const usuarios = await this.usuarioRepo.find({ order: { id: 'ASC' } });
    return { ok: true, usuarios: usuarios.map(mapUsuarioToContrato) };
  }

  async listarResumo(): Promise<{ ok: true; usuarios: UsuarioResumo[] }> {
    if (this.usaStore()) {
      return {
        ok: true,
        usuarios: this.store.getUsuariosPublicos().map((usuario) => ({
          id: usuario.id,
          nome: usuario.nome,
          role: usuario.role,
          especialidade: usuario.especialidade,
        })),
      };
    }
    const usuarios = await this.usuarioRepo.find({ order: { id: 'ASC' } });
    return {
      ok: true,
      usuarios: usuarios.map((u) => ({
        id: u.id,
        nome: u.nome,
        role: u.papel,
        especialidade: u.especialidade ?? undefined,
      })),
    };
  }

  async criar(dados: CriarUsuarioDto): Promise<{ ok: true; usuario: UsuarioPublico }> {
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
        especialidade: role === 'PRESTADOR' ? dados.especialidade?.trim() : undefined,
        setor: role !== 'PRESTADOR' ? dados.setor?.trim() : undefined,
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
      especialidade: role === 'PRESTADOR' ? (dados.especialidade?.trim() ?? null) : null,
      setor: role !== 'PRESTADOR' ? (dados.setor?.trim() ?? null) : null,
      ativo: true,
      senhaHash: await bcrypt.hash(dados.senha, SALT_ROUNDS),
    });
    const salvo = await this.usuarioRepo.save(entidade);
    return { ok: true, usuario: mapUsuarioToContrato(salvo) };
  }

  async alterarRole(id: number, dados: AlterarRoleDto, autenticadoId: number): Promise<{ ok: true; usuario: UsuarioPublico }> {
    if (this.usaStore()) {
      const alvo = this.buscarStore(id);
      this.validarProtecao(alvo, autenticadoId);
      if (alvo.role === 'ADMINISTRADOR' && dados.role !== 'ADMINISTRADOR' && this.contarAdminsStore() <= 1) {
        throw new BadRequestException('Não é possível remover o último administrador.');
      }
      const atualizado: UsuarioInterno = { ...alvo, role: dados.role };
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
    alvo.papel = dados.role;
    const salvo = await this.usuarioRepo.save(alvo);
    return { ok: true, usuario: mapUsuarioToContrato(salvo) };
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

  private paraPublico({ senhaHash: _senha, ...usuario }: UsuarioInterno): UsuarioPublico {
    return usuario;
  }
}
