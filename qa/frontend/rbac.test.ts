import { describe, expect, it } from 'vitest';
import { chamadosVisiveis, pode } from '../../frontend/src/rbac';
import type { Chamado, Usuario } from '../../frontend/src/types';

function criarUsuario(
  overrides: Partial<Usuario> & Pick<Usuario, 'id' | 'role'>,
): Usuario {
  return {
    nome: `Usuário ${overrides.id}`,
    email: `usuario${overrides.id}@predial.com`,
    ativo: true,
    ...overrides,
  };
}

function criarChamado(
  overrides: Partial<Chamado> & Pick<Chamado, 'id' | 'status' | 'criadoPorId'>,
): Chamado {
  return {
    titulo: `Chamado ${overrides.id}`,
    descricao: 'Descrição do chamado',
    categoria: 'OUTROS',
    local: { predio: 'A' },
    prioridade: null,
    criadoEm: '2026-01-01T10:00:00.000Z',
    atualizadoEm: '2026-01-01T10:00:00.000Z',
    historico: [],
    ...overrides,
  };
}

const condomino = criarUsuario({ id: 1, role: 'CONDOMINO' });
const condominoOutro = criarUsuario({ id: 2, role: 'CONDOMINO' });
const prestadorEletrica = criarUsuario({
  id: 3,
  role: 'PRESTADOR',
  especialidade: 'Elétrica',
});

const base = { criadoPorId: condomino.id, status: 'EM_ANDAMENTO' } as const;

describe('pode', () => {
  it('respeita as ações declaradas de cada perfil', () => {
    expect(pode('ADMINISTRADOR', 'aprovar')).toBe(true);
    expect(pode('CONDOMINO', 'criar')).toBe(true);
    expect(pode('CONDOMINO', 'aprovar')).toBe(false);
    expect(pode('PRESTADOR', 'iniciar')).toBe(true);
    expect(pode('PRESTADOR', 'aprovar')).toBe(false);
    expect(pode('SINDICO', 'aprovar')).toBe(true);
    expect(pode('SINDICO', 'concluir')).toBe(false);
  });
});

describe('chamadosVisiveis — isolamento por perfil', () => {
  const chamados: Chamado[] = [
    criarChamado({ id: 10, ...base, categoria: 'ELETRICA' }),
    criarChamado({
      id: 11,
      ...base,
      categoria: 'HIDRAULICA',
      criadoPorId: condominoOutro.id,
    }),
    criarChamado({
      id: 12,
      status: 'AGUARDANDO_APROVACAO',
      criadoPorId: condominoOutro.id,
    }),
    criarChamado({ id: 13, status: 'REVISADO', criadoPorId: condominoOutro.id }),
  ];

  it('CONDOMINO vê apenas os próprios chamados', () => {
    const visiveis = chamadosVisiveis(chamados, condomino);
    expect(visiveis.map((c) => c.id)).toEqual([10]);
  });

  it('PRESTADOR não vê chamados em andamento de terceiros, exceto se atribuído a ele', () => {
    const atribuido = criarChamado({
      id: 14,
      ...base,
      categoria: 'HIDRAULICA',
      criadoPorId: condominoOutro.id,
      prestadorId: prestadorEletrica.id,
    });
    const visiveis = chamadosVisiveis([...chamados, atribuido], prestadorEletrica);
    expect(visiveis.map((c) => c.id).sort()).toEqual([13, 14]);
  });
});
