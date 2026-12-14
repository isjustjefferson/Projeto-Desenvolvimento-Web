import type { Condominio, CondominioPublico, Usuario } from '../types';
import { get, patch, post } from './client';
import {
  respostaCondominioSchema,
  respostaCondominiosPublicosSchema,
  respostaCondominiosSchema,
  respostaUsuarioSchema,
} from './schemas';

export async function listarPublicos(): Promise<CondominioPublico[]> {
  const res = await get(
    '/condominios/publicos',
    respostaCondominiosPublicosSchema,
  );
  return res.condominios;
}

export async function listar(): Promise<Condominio[]> {
  const res = await get('/condominios', respostaCondominiosSchema);
  return res.condominios;
}

export async function obterDoSindico(): Promise<Condominio> {
  const res = await get('/condominios/meu', respostaCondominioSchema);
  return res.condominio;
}

export async function criar(dados: {
  nome: string;
  codigoConvite?: string;
}): Promise<Condominio> {
  const res = await post('/condominios', dados, respostaCondominioSchema);
  return res.condominio;
}

export async function definirGestor(
  condominioId: number,
  dados: { usuarioId?: number; email?: string },
): Promise<Usuario> {
  const res = await patch(
    `/condominios/${condominioId}/gestor`,
    dados,
    respostaUsuarioSchema,
  );
  return res.usuario;
}
