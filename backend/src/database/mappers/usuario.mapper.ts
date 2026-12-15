import type { UsuarioPublico } from '../../contrato.js';
import type { UsuarioInterno } from '../../dados/seed.js';
import { UsuarioEntity } from '../entities/usuario.entity.js';

export function mapUsuarioToContrato(u: UsuarioEntity): UsuarioPublico {
  return {
    id: u.id,
    nome: u.nome,
    email: u.email,
    role: u.papel,
    condominioId: u.condominioId ?? null,
    localizacao: u.localizacao ?? undefined,
    unidade: u.unidade ?? undefined,
    setor: u.setor ?? undefined,
    especialidade: u.especialidade ?? undefined,
    ativo: u.ativo,
    // A API devolve data URL, pronta para o <img src>
    foto: u.foto ? `data:image/jpeg;base64,${u.foto.toString('base64')}` : undefined,
    criadoEm: u.criadoEm.toISOString(),
  };
}

export function mapUsuarioToInterno(u: UsuarioEntity): UsuarioInterno {
  return {
    ...mapUsuarioToContrato(u),
    senhaHash: u.senhaHash,
  };
}
