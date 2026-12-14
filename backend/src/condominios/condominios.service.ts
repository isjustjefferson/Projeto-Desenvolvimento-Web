import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { Repository } from 'typeorm';
import type { Condominio, UsuarioPublico } from '../contrato.js';
import { StoreService } from '../dados/store.service.js';
import type { UsuarioInterno } from '../dados/seed.js';
import { CondominioEntity } from '../database/entities/condominio.entity.js';
import { UsuarioEntity } from '../database/entities/usuario.entity.js';
import { mapUsuarioToContrato } from '../database/mappers/usuario.mapper.js';
import { CriarCondominioDto, DefinirGestorDto } from './dto/condominios.dto.js';

const CARACTERES_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function gerarCodigoConvite(): string {
  const bytes = randomBytes(8);
  let codigo = '';
  for (const byte of bytes) {
    codigo += CARACTERES_CODIGO[byte % CARACTERES_CODIGO.length];
  }
  return codigo;
}

function paraContrato(c: CondominioEntity): Condominio {
  return {
    id: c.id,
    nome: c.nome,
    codigoConvite: c.codigoConvite,
    ativo: c.ativo,
    criadoEm: c.criadoEm.toISOString(),
  };
}

@Injectable()
export class CondominiosService {
  constructor(
    private readonly store: StoreService,
    @Inject('CONDOMINIO_REPO') private readonly condominioRepo: Repository<CondominioEntity>,
    @Inject('USUARIO_REPO') private readonly usuarioRepo: Repository<UsuarioEntity>,
  ) {}

  async listarPublicos(): Promise<{ ok: true; condominios: { id: number; nome: string }[] }> {
    if (this.usaStore()) {
      const condominios = this.store
        .getCondominios()
        .filter((c) => c.ativo)
        .map((c) => ({ id: c.id, nome: c.nome }));
      return { ok: true, condominios };
    }
    const condominios = await this.condominioRepo.find({
      where: { ativo: true },
      order: { nome: 'ASC' },
    });
    return {
      ok: true,
      condominios: condominios.map((c) => ({ id: c.id, nome: c.nome })),
    };
  }

  async listar(): Promise<{ ok: true; condominios: Condominio[] }> {
    if (this.usaStore()) {
      return { ok: true, condominios: this.store.getCondominios() };
    }
    const condominios = await this.condominioRepo.find({ order: { id: 'ASC' } });
    return { ok: true, condominios: condominios.map(paraContrato) };
  }

  async obterDoSindico(
    sindico: UsuarioInterno,
  ): Promise<{ ok: true; condominio: Condominio }> {
    const id = sindico.condominioId;
    if (id != null) {
      if (this.usaStore()) {
        const condominio = this.store.getCondominioPorId(id);
        if (condominio) return { ok: true, condominio };
      } else {
        const condominio = await this.condominioRepo.findOne({ where: { id } });
        if (condominio) return { ok: true, condominio: paraContrato(condominio) };
      }
    }
    throw new NotFoundException('Você ainda não está vinculado a um condomínio.');
  }

  async criar(dto: CriarCondominioDto): Promise<{ ok: true; condominio: Condominio }> {
    const nome = dto.nome.trim();
    const codigo = (dto.codigoConvite?.trim() || gerarCodigoConvite()).toUpperCase();

    if (this.usaStore()) {
      if (this.store.getCondominioPorCodigo(codigo)) {
        throw new ConflictException('Já existe um condomínio com este código de convite.');
      }
      const condominio: Condominio = {
        id: this.store.incProximoIdCondominio(),
        nome,
        codigoConvite: codigo,
        ativo: true,
        criadoEm: new Date().toISOString(),
      };
      this.store.salvarCondominio(condominio);
      return { ok: true, condominio };
    }

    if (await this.condominioRepo.findOne({ where: { codigoConvite: codigo } })) {
      throw new ConflictException('Já existe um condomínio com este código de convite.');
    }
    const entidade = this.condominioRepo.create({
      nome,
      codigoConvite: codigo,
      ativo: true,
    });
    const salvo = await this.condominioRepo.save(entidade);
    return { ok: true, condominio: paraContrato(salvo) };
  }

  async definirGestor(
    condominioId: number,
    dto: DefinirGestorDto,
  ): Promise<{ ok: true; usuario: UsuarioPublico }> {
    if (this.usaStore()) {
      const condominio = this.store.getCondominioPorId(condominioId);
      if (!condominio) throw new NotFoundException('Condomínio não encontrado.');
      const alvo = this.resolverUsuarioStore(dto);
      if (alvo.role === 'ADMINISTRADOR') {
        throw new BadRequestException('Um administrador não pode ser definido como gestor.');
      }
      const atual = this.store
        .getUsuariosInternos()
        .find((u) => u.condominioId === condominioId && u.role === 'SINDICO');
      if (atual && atual.id !== alvo.id) {
        this.store.atualizarUsuario({ ...atual, role: 'CONDOMINO' });
      }
      const promovido = {
        ...alvo,
        role: 'SINDICO' as const,
        condominioId: condominioId,
      };
      this.store.atualizarUsuario(promovido);
      return { ok: true, usuario: this.paraPublico(promovido) };
    }

    const gestor = await this.usuarioRepo.manager.transaction(async (manager) => {
      const repoCondominio = manager.getRepository(CondominioEntity);
      const repoUsuario = manager.getRepository(UsuarioEntity);

      const condominio = await repoCondominio.findOne({ where: { id: condominioId } });
      if (!condominio) throw new NotFoundException('Condomínio não encontrado.');

      const alvo = await this.resolverUsuarioRepo(repoUsuario, dto);
      if (alvo.papel === 'ADMINISTRADOR') {
        throw new BadRequestException('Um administrador não pode ser definido como gestor.');
      }

      const atual = await repoUsuario.findOne({
        where: { condominioId, papel: 'SINDICO' },
      });
      if (atual && atual.id !== alvo.id) {
        atual.papel = 'CONDOMINO';
        await repoUsuario.save(atual);
      }

      alvo.papel = 'SINDICO';
      alvo.condominioId = condominioId;
      return repoUsuario.save(alvo);
    });

    return { ok: true, usuario: mapUsuarioToContrato(gestor) };
  }

  private resolverUsuarioStore(dto: DefinirGestorDto) {
    if (dto.usuarioId) {
      const alvo = this.store.getUsuarioInternoPorId(dto.usuarioId);
      if (!alvo) throw new NotFoundException('Usuário não encontrado.');
      return alvo;
    }
    if (dto.email) {
      const alvo = this.store.getUsuarioPorEmail(dto.email);
      if (!alvo) throw new NotFoundException('Usuário não encontrado.');
      return alvo;
    }
    throw new BadRequestException('Informe o usuário (usuarioId ou email) que será o gestor.');
  }

  private async resolverUsuarioRepo(
    repo: Repository<UsuarioEntity>,
    dto: DefinirGestorDto,
  ): Promise<UsuarioEntity> {
    if (dto.usuarioId) {
      const alvo = await repo.findOne({ where: { id: dto.usuarioId } });
      if (!alvo) throw new NotFoundException('Usuário não encontrado.');
      return alvo;
    }
    if (dto.email) {
      const alvo = await repo.findOne({ where: { email: dto.email.trim().toLowerCase() } });
      if (!alvo) throw new NotFoundException('Usuário não encontrado.');
      return alvo;
    }
    throw new BadRequestException('Informe o usuário (usuarioId ou email) que será o gestor.');
  }

  private usaStore(): boolean {
    return process.env.NODE_ENV === 'test' || !!process.env.VITEST;
  }

  private paraPublico({ senhaHash: _senha, ...usuario }: UsuarioInterno): UsuarioPublico {
    return usuario;
  }
}
