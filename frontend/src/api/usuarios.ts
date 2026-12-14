import type { Role, Usuario, UsuarioResumo } from '../types';
import { del, get, patch, post } from './client';
import {
  respostaDesvinculacaoSchema,
  respostaImpactoDesvinculacaoSchema,
  respostaOkSchema,
  respostaResumoSchema,
  respostaTokenResetSchema,
  respostaUsuarioSchema,
  respostaUsuariosSchema,
} from './schemas';

export async function listar(): Promise<Usuario[]> {
  const res = await get('/usuarios', respostaUsuariosSchema);
  return res.usuarios;
}

export async function listarResumo(): Promise<UsuarioResumo[]> {
  const res = await get('/usuarios/resumo', respostaResumoSchema);
  return res.usuarios;
}

export async function criar(dados: {
  nome: string;
  email: string;
  senha: string;
  role: Role;
  especialidade?: string;
  setor?: string;
}): Promise<Usuario> {
  const res = await post('/usuarios', dados, respostaUsuarioSchema);
  return res.usuario;
}

export async function alterarRole(id: number, role: Role): Promise<Usuario> {
  const res = await patch(
    `/usuarios/${id}/role`,
    { role },
    respostaUsuarioSchema,
  );
  return res.usuario;
}

export async function editarDetalhe(id: number, detalhe: string): Promise<Usuario> {
  const res = await patch(
    `/usuarios/${id}/detalhe`,
    { detalhe },
    respostaUsuarioSchema,
  );
  return res.usuario;
}

export async function excluir(id: number): Promise<void> {
  await del(`/usuarios/${id}`, respostaOkSchema);
}

export async function gerarTokenReset(
  id: number,
): Promise<{ token: string; expiraEm: string }> {
  const res = await post(
    `/usuarios/${id}/token-reset`,
    undefined,
    respostaTokenResetSchema,
  );
  return { token: res.token, expiraEm: res.expiraEm };
}


export async function impactoDesvinculacao(id: number) {
  const res = await get(`/usuarios/${id}/desvinculacao-impacto`, respostaImpactoDesvinculacaoSchema);
  return res;
}

export async function desvincular(id: number, forcar = false): Promise<{ usuario: Usuario; chamadosReabertos: number; chamados: { id: number; titulo: string; status: string }[] }> {
  const res = await post(`/usuarios/${id}/desvincular`, { forcar }, respostaDesvinculacaoSchema);
  return { usuario: res.usuario, chamadosReabertos: res.chamadosReabertos, chamados: res.chamados };
}
