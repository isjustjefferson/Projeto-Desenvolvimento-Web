import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Chamado } from '../../../frontend/src/types';
import { ChamadoDetalhe } from '../../../frontend/src/pages/ChamadoDetalhe';

const estado = vi.hoisted(() => ({ prestadorId: null as number | null }));

const mutacao = () => ({ mutateAsync: vi.fn(), isPending: false });
const consulta = (data: unknown) => ({
  data,
  isPending: false,
  isError: false,
});

vi.mock('../../../frontend/src/context/AuthContext', () => ({
  useAuth: () => ({
    usuario: { id: 5, nome: 'Ricardo', role: 'SINDICO', condominioId: 1 },
  }),
}));

vi.mock('../../../frontend/src/hooks/useChamados', () => ({
  useChamado: () =>
    consulta({
      id: 1,
      titulo: 'Tomada sem energia',
      descricao: 'Sala sem energia',
      categoria: 'ELETRICA',
      local: { predio: 'Bloco A' },
      status: 'REVISADO',
      prioridade: 'ALTA',
      criadoPorId: 1,
      prestadorId: estado.prestadorId,
      criadoEm: '2026-01-01T00:00:00.000Z',
      atualizadoEm: '2026-01-01T00:00:00.000Z',
      historico: [],
    } satisfies Chamado),
  useCandidaturas: () => consulta([]),
  useDespesas: () => consulta(undefined),
  useAprovarChamado: () => mutacao(),
  useAprovarCandidatura: () => mutacao(),
  useCandidatarChamado: () => mutacao(),
  useAprovarDespesa: () => mutacao(),
  useConcluirChamado: () => mutacao(),
  useCorrigirValorOcr: () => mutacao(),
  useCriarDespesa: () => mutacao(),
  useIniciarChamado: () => mutacao(),
  useRecusarChamado: () => mutacao(),
  useResponderAtribuicao: () => mutacao(),
  useRejeitarDespesa: () => mutacao(),
  useRemoverDespesa: () => mutacao(),
}));

vi.mock('../../../frontend/src/hooks/useOrcamentos', () => ({
  useOrcamentos: () => consulta({ orcamentos: [] }),
  useAprovarOrcamento: () => mutacao(),
  useCriarOrcamento: () => mutacao(),
  useRejeitarOrcamento: () => mutacao(),
}));

vi.mock('../../../frontend/src/hooks/useUsuarios', () => ({
  useDiretorio: () => ({ prestadores: [], nomeUsuario: () => 'Alguém' }),
}));

function abrir() {
  render(
    <MemoryRouter initialEntries={['/chamados/1']}>
      <Routes>
        <Route path="/chamados/:id" element={<ChamadoDetalhe />} />
      </Routes>
    </MemoryRouter>,
  );
}

const botaoIniciar = () =>
  screen.queryByRole('button', { name: 'Iniciar atendimento' });

describe('ChamadoDetalhe', () => {
  beforeEach(() => {
    estado.prestadorId = null;
  });

  it('não oferece iniciar um chamado revisado sem prestador', () => {
    abrir();
    expect(botaoIniciar()).not.toBeInTheDocument();
  });

  it('oferece iniciar quando há prestador', () => {
    estado.prestadorId = 3;
    abrir();
    expect(botaoIniciar()).toBeInTheDocument();
  });
});
