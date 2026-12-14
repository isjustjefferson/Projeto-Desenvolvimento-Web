import { useMemo } from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import * as usuariosApi from '../api/usuarios';
import { useAuth } from '../context/AuthContext';
import { pode } from '../rbac';
import { chaves } from '../query/keys';
import type { Role, UsuarioResumo } from '../types';

// Substitui o antigo DiretorioContext + a listagem manual da página Usuários.

export function useUsuarios() {
  const { usuario } = useAuth();

  // Igual ao antigo efeito: só o administrador busca a lista completa.
  return useQuery({
    queryKey: chaves.usuarios,
    queryFn: usuariosApi.listar,
    enabled: usuario ? (pode(usuario.role, 'gerenciar_usuarios') || pode(usuario.role, 'gerenciar_vinculos_condominio')) : false,
  });
}

interface Diretorio {
  usuarios: UsuarioResumo[];
  prestadores: UsuarioResumo[];
  nomeUsuario: (id: number | null | undefined) => string;
}

// Apoio de exibição (nomes e select de prestadores): falha aqui não pode quebrar
// a tela, então devolve lista vazia em vez de propagar erro.
export function useDiretorio(): Diretorio {
  const { usuario } = useAuth();
  const { data } = useQuery({
    queryKey: chaves.diretorio,
    queryFn: usuariosApi.listarResumo,
    enabled: Boolean(usuario),
    retry: false,
  });

  return useMemo(() => {
    const todos = data ?? [];
    const visiveis = !usuario
      ? todos
      : usuario.role === 'ADMINISTRADOR'
        ? todos
        : todos.filter((u) => u.condominioId === usuario.condominioId);
    return {
      usuarios: visiveis,
      prestadores: visiveis.filter((u) => u.role === 'PRESTADOR'),
      nomeUsuario: (id: number | null | undefined) =>
        id ? visiveis.find((u) => u.id === id)?.nome || '—' : '—',
    };
  }, [data, usuario]);
}

// O prefixo 'usuarios' cobre a lista da página E o resumo do diretório: uma
// mutation só precisa invalidar uma vez e as duas telas se atualizam.
function invalidarUsuarios(qc: QueryClient) {
  void qc.invalidateQueries({ queryKey: chaves.usuarios });
}

export function useCriarUsuario() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: usuariosApi.criar,
    onSuccess: () => invalidarUsuarios(queryClient),
  });
}

export function useAlterarCargo() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (v: { id: number; role: Role }) =>
      usuariosApi.alterarRole(v.id, v.role),
    onSuccess: () => invalidarUsuarios(queryClient),
  });
}

export function useEditarDetalhe() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (v: { id: number; detalhe: string }) =>
      usuariosApi.editarDetalhe(v.id, v.detalhe),
    onSuccess: () => invalidarUsuarios(queryClient),
  });
}

export function useExcluirUsuario() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => usuariosApi.excluir(id),
    onSuccess: () => invalidarUsuarios(queryClient),
  });
}


export function useDesvincularUsuario() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: number; forcar?: boolean }) => usuariosApi.desvincular(v.id, !!v.forcar),
    onSuccess: () => invalidarUsuarios(queryClient),
  });
}

export function useImpactoDesvinculacao() {
  return useMutation({
    mutationFn: (id: number) => usuariosApi.impactoDesvinculacao(id),
  });
}
