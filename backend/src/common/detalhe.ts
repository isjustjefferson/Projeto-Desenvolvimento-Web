import type { Role } from '../contrato.js';

// "Detalhe" é o que a tela de usuários mostra: unidade ou, na falta dela, setor.
// Os dois são gravados juntos para a edição aparecer sempre.
export const DETALHE_PADRAO_PRESTADOR = 'Manutenção';

// Quem vira prestador começa com o detalhe padrão; quem deixa de ser perde o
// padrão (um detalhe digitado à mão é mantido). Devolve null quando nada muda.
export function detalheAoMudarCargo(
  atual: { role: Role; unidade?: string | null; setor?: string | null },
  novoCargo: Role,
): { detalhe: string | null } | null {
  if (atual.role === novoCargo) return null;
  if (novoCargo === 'PRESTADOR') return { detalhe: DETALHE_PADRAO_PRESTADOR };
  if ((atual.unidade || atual.setor) === DETALHE_PADRAO_PRESTADOR)
    return { detalhe: null };
  return null;
}
