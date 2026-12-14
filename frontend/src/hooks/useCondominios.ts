import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as condominiosApi from '../api/condominios';
import * as solicitacoesApi from '../api/solicitacoes';
import { chaves } from '../query/keys';
import type { Role } from '../types';

export function useCondominiosPublicos(enabled = true) {
  return useQuery({
    queryKey: chaves.condominiosPublicos,
    queryFn: condominiosApi.listarPublicos,
    enabled,
    retry: false,
  });
}

export function useCondominios(enabled = true) {
  return useQuery({
    queryKey: chaves.condominios,
    queryFn: condominiosApi.listar,
    enabled,
  });
}

export function useCondominioDoSindico(enabled = true) {
  return useQuery({
    queryKey: chaves.condominioDoSindico,
    queryFn: condominiosApi.obterDoSindico,
    enabled,
  });
}

export function useCriarCondominio() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: condominiosApi.criar,
    onSuccess: () => void qc.invalidateQueries({ queryKey: chaves.condominios }),
  });
}

export function useDefinirGestor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: {
      condominioId: number;
      usuarioId?: number;
      email?: string;
    }) =>
      condominiosApi.definirGestor(v.condominioId, {
        usuarioId: v.usuarioId,
        email: v.email,
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: chaves.condominios }),
  });
}

export function useMinhaSolicitacao(enabled = true) {
  return useQuery({
    queryKey: chaves.minhaSolicitacao,
    queryFn: solicitacoesApi.minha,
    enabled,
    retry: false,
  });
}

export function useSolicitacoesPendentes(enabled = true) {
  return useQuery({
    queryKey: chaves.solicitacoesPendentes,
    queryFn: solicitacoesApi.pendentes,
    enabled,
  });
}

export function useEntrarCondominio() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: solicitacoesApi.entrar,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: chaves.minhaSolicitacao });
      void qc.invalidateQueries({ queryKey: chaves.solicitacoesPendentes });
    },
  });
}

export function useAprovarSolicitacao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: {
      id: number;
      papel: Extract<Role, 'CONDOMINO' | 'PRESTADOR'>;
      especialidade?: string;
      setor?: string;
    }) =>
      solicitacoesApi.aprovar(v.id, {
        papel: v.papel,
        especialidade: v.especialidade,
        setor: v.setor,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: chaves.solicitacoesPendentes });
      void qc.invalidateQueries({ queryKey: chaves.diretorio });
    },
  });
}

export function useRecusarSolicitacao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: number; motivo?: string }) =>
      solicitacoesApi.recusar(v.id, { motivo: v.motivo }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: chaves.solicitacoesPendentes });
    },
  });
}
