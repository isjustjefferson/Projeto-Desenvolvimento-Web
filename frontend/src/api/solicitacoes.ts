import type { Role, SolicitacaoEntrada, Usuario } from '../types';
import { get, post } from './client';
import {
  respostaAprovarSolicitacaoSchema,
  respostaSolicitacaoOpcionalSchema,
  respostaSolicitacaoSchema,
  respostaSolicitacoesSchema,
} from './schemas';

export async function minha(): Promise<SolicitacaoEntrada | null> {
  const res = await get('/solicitacoes/minha', respostaSolicitacaoOpcionalSchema);
  return res.solicitacao;
}

export async function entrar(dados: {
  tipo: 'CONDOMINO' | 'PRESTADOR';
  codigoConvite?: string;
  condominioId?: number;
}): Promise<SolicitacaoEntrada> {
  const res = await post('/solicitacoes/entrar', dados, respostaSolicitacaoSchema);
  return res.solicitacao;
}

export async function pendentes(): Promise<SolicitacaoEntrada[]> {
  const res = await get('/solicitacoes/pendentes', respostaSolicitacoesSchema);
  return res.solicitacoes;
}

export async function aprovar(
  id: number,
  dados: { papel: Extract<Role, 'CONDOMINO' | 'PRESTADOR'>; especialidade?: string; setor?: string },
): Promise<{ solicitacao: SolicitacaoEntrada; usuario: Usuario }> {
  const res = await post(
    `/solicitacoes/${id}/aprovar`,
    dados,
    respostaAprovarSolicitacaoSchema,
  );
  return { solicitacao: res.solicitacao, usuario: res.usuario };
}

export async function recusar(
  id: number,
  dados: { motivo?: string } = {},
): Promise<SolicitacaoEntrada> {
  const res = await post(
    `/solicitacoes/${id}/recusar`,
    dados,
    respostaSolicitacaoSchema,
  );
  return res.solicitacao;
}
