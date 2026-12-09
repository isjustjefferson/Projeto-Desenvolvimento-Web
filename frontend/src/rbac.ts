import type { Categoria, Chamado, Role, Status, Usuario } from './types';

// Centraliza as regras de acesso por perfil (RBAC).
// Cada perfil enxerga um conjunto de status de chamados.
export const statusVisiveisPorRole: Record<Role, Status[]> = {
  CONDOMINO: ['AGUARDANDO_APROVACAO', 'EM_ANDAMENTO', 'CONCLUIDO', 'RECUSADO'],
  PRESTADOR: ['REVISADO', 'AGUARDANDO_ACEITE', 'RECUSADO_PELO_PRESTADOR', 'EM_ANDAMENTO', 'CONCLUIDO'],
  SINDICO: ['AGUARDANDO_APROVACAO', 'REVISADO', 'AGUARDANDO_ACEITE', 'RECUSADO_PELO_PRESTADOR', 'EM_ANDAMENTO', 'CONCLUIDO', 'RECUSADO'],
  ADMINISTRADOR: ['AGUARDANDO_APROVACAO', 'REVISADO', 'AGUARDANDO_ACEITE', 'RECUSADO_PELO_PRESTADOR', 'EM_ANDAMENTO', 'CONCLUIDO', 'RECUSADO'],
};

// Ações que cada perfil pode executar. O Administrador pode tudo; o Síndico
// opera os chamados, mas não gerencia usuários (cadastro, promoção, rebaixamento).
export const acoesPorRole: Record<Role, string[]> = {
  CONDOMINO: ['criar', 'visualizar_proprios'],
  PRESTADOR: ['iniciar', 'concluir', 'candidatar', 'responder_atribuicao', 'visualizar_atribuidos_disponiveis'],
  SINDICO: ['criar', 'triar', 'aprovar', 'iniciar', 'dashboard', 'relatorios', 'gerenciar_vinculos_condominio'],
  ADMINISTRADOR: ['tudo'],
};

export const pode = (role: Role, acao: string): boolean => {
  if (acoesPorRole[role].includes('tudo')) return true;
  return acoesPorRole[role].includes(acao);
};

// Síndico e Administrador operam os chamados da mesma forma (triagem, aprovação,
// despesas, orçamentos, relatórios). Só a gestão de usuários os diferencia.
export const ehGestao = (role: Role | undefined | null): boolean =>
  role === 'SINDICO' || role === 'ADMINISTRADOR';

const CATEGORIAS: Categoria[] = [
  'ELETRICA',
  'HIDRAULICA',
  'CLIMATIZACAO',
  'MOBILIARIO',
  'ESTRUTURAL',
  'OUTROS',
];

// A especialidade do prestador é texto livre ("Elétrica", "Hidráulica"), enquanto
// Chamado.categoria é um enum. Normaliza (sem acento, maiúsculas) para casar.
// Aceita null porque o payload validado usa nullish() nos campos opcionais.
export function especialidadeParaCategoria(
  especialidade?: string | null,
): Categoria | null {
  if (!especialidade) return null;
  const normalizada = especialidade
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toUpperCase();
  return CATEGORIAS.find((c) => c === normalizada) ?? null;
}

// Prestador sem especialidade reconhecida só enxerga os chamados atribuídos a ele.
export function prestadorSemEspecialidade(usuario: Usuario): boolean {
  return (
    usuario.role === 'PRESTADOR' &&
    especialidadeParaCategoria(usuario.especialidade) === null
  );
}

// Recorte único de visibilidade por perfil — usado pelo Dashboard e pela lista.
export function chamadosVisiveis(
  chamados: Chamado[],
  usuario: Usuario,
): Chamado[] {
  const statusPermitidos = statusVisiveisPorRole[usuario.role];

  return chamados.filter((c) => {
    if (!statusPermitidos.includes(c.status)) return false;

    // Condômino só enxerga os próprios chamados
    if (usuario.role === 'CONDOMINO') {
      return c.criadoPorId === usuario.id;
    }

    // Prestador enxerga todos os chamados em aberto (de qualquer categoria; o
    // filtro por especialidade é opcional na lista) e os já atribuídos a ele
    if (usuario.role === 'PRESTADOR') {
      const abertoParaCandidatura = c.status === 'REVISADO' && !c.prestadorId;
      return c.prestadorId === usuario.id || abertoParaCandidatura;
    }

    // Síndico e Administrador têm visão geral
    return ehGestao(usuario.role);
  });
}
