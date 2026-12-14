import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { Usuarios } from '../../../frontend/src/pages/Usuarios';

const mutacao = () => ({ mutateAsync: vi.fn(), isPending: false });

vi.mock('../../../frontend/src/context/AuthContext', () => ({
  useAuth: () => ({
    usuario: { id: 5, nome: 'Ricardo', role: 'SINDICO', condominioId: 1 },
  }),
}));

vi.mock('../../../frontend/src/hooks/useChamados', () => ({
  useAtribuirChamado: () => mutacao(),
}));

vi.mock('../../../frontend/src/hooks/useUsuarios', () => ({
  useUsuarios: () => ({
    data: [
      {
        id: 1,
        nome: 'Ana Souza',
        email: 'ana@predial.com',
        role: 'CONDOMINO',
        condominioId: 1,
        ativo: true,
      },
    ],
    isPending: false,
    isError: false,
  }),
  useDiretorio: () => ({ prestadores: [] }),
  useCriarUsuario: () => mutacao(),
  useAlterarCargo: () => mutacao(),
  useExcluirUsuario: () => mutacao(),
  useDesvincularUsuario: () => mutacao(),
  useImpactoDesvinculacao: () => mutacao(),
  useEditarDetalhe: () => mutacao(),
}));

describe('Usuarios', () => {
  it('confirma a remoção do condomínio sem falar em excluir a conta', async () => {
    render(
      <MemoryRouter>
        <Usuarios />
      </MemoryRouter>,
    );

    await userEvent.click(
      screen.getByRole('button', { name: 'Remover do condomínio' }),
    );

    expect(
      screen.getByText(/Remover Ana Souza do condomínio\? A conta continua/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Excluir a conta/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remover' })).toBeInTheDocument();
  });
});
