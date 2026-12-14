import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Role, Usuario } from '../../../frontend/src/types';
import { EntrarPage } from '../../../frontend/src/pages/EntrarPage';
import { SolicitacoesPage } from '../../../frontend/src/pages/SolicitacoesPage';
import { Usuarios } from '../../../frontend/src/pages/Usuarios';

const estado = vi.hoisted(() => ({
  usuario: null as Usuario | null,
  lista: [] as Usuario[],
  entrar: vi.fn(),
  aprovar: vi.fn(),
  editarDetalhe: vi.fn(),
}));

function mutacao(mutateAsync: ReturnType<typeof vi.fn>) {
  return { mutateAsync, isPending: false };
}

vi.mock('../../../frontend/src/context/AuthContext', () => ({
  useAuth: () => ({ usuario: estado.usuario, recarregar: vi.fn() }),
}));

vi.mock('../../../frontend/src/hooks/useCondominios', () => ({
  useCondominiosPublicos: () => ({ data: [{ id: 1, nome: 'Jardim' }] }),
  useMinhaSolicitacao: () => ({ data: null }),
  useEntrarCondominio: () => mutacao(estado.entrar),
  useCondominioDoSindico: () => ({
    data: { id: 1, nome: 'Jardim', codigoConvite: 'JARDIM2026' },
  }),
  useSolicitacoesPendentes: () => ({
    data: [
      {
        id: 7,
        usuarioId: 20,
        condominioId: 1,
        status: 'PENDENTE',
        papelSolicitado: 'PRESTADOR',
        criadoEm: '2026-01-01T00:00:00.000Z',
      },
    ],
    isPending: false,
    isError: false,
  }),
  useAprovarSolicitacao: () => mutacao(estado.aprovar),
  useRecusarSolicitacao: () => mutacao(vi.fn()),
}));

vi.mock('../../../frontend/src/hooks/useUsuarios', () => ({
  useDiretorio: () => ({
    usuarios: [],
    prestadores: [],
    nomeUsuario: () => '—',
  }),
  useUsuarios: () => ({ data: estado.lista, isPending: false, isError: false }),
  useCriarUsuario: () => mutacao(vi.fn()),
  useAlterarCargo: () => mutacao(vi.fn()),
  useExcluirUsuario: () => mutacao(vi.fn()),
  useDesvincularUsuario: () => mutacao(vi.fn()),
  useImpactoDesvinculacao: () => mutacao(vi.fn()),
  useEditarDetalhe: () => mutacao(estado.editarDetalhe),
}));

vi.mock('../../../frontend/src/hooks/useChamados', () => ({
  useAtribuirChamado: () => mutacao(vi.fn()),
}));

function pessoa(id: number, role: Role, extra: Partial<Usuario> = {}): Usuario {
  return {
    id,
    nome: `Pessoa ${id}`,
    email: `p${id}@example.test`,
    role,
    ativo: true,
    ...extra,
  } as Usuario;
}

function abrir(tela: React.ReactNode) {
  render(<MemoryRouter>{tela}</MemoryRouter>);
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('solicitações do síndico', () => {
  beforeEach(() => {
    estado.usuario = pessoa(5, 'SINDICO', { condominioId: 1 });
  });

  it('mostra o código do condomínio', () => {
    abrir(<SolicitacoesPage />);
    expect(screen.getByText('JARDIM2026')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /copiar código/i }),
    ).toBeInTheDocument();
  });

  it('aprova com o cargo pedido, sem permitir trocar', async () => {
    abrir(<SolicitacoesPage />);
    expect(screen.queryByText('Atribuir cargo')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /aprovar/i }));
    await waitFor(() =>
      expect(estado.aprovar).toHaveBeenCalledWith({
        id: 7,
        papel: 'PRESTADOR',
      }),
    );
  });
});

describe('entrada no condomínio', () => {
  it('prestador só pede entrada como prestador', async () => {
    estado.usuario = pessoa(20, 'PRESTADOR');
    abrir(<EntrarPage />);
    expect(
      screen.queryByRole('button', { name: /condômino/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText('Código de convite'),
    ).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Condomínio'), {
      target: { value: '1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /solicitar entrada/i }));
    await waitFor(() =>
      expect(estado.entrar).toHaveBeenCalledWith({
        tipo: 'PRESTADOR',
        condominioId: 1,
      }),
    );
  });

  it('condômino só pede entrada como condômino', () => {
    estado.usuario = pessoa(21, 'CONDOMINO');
    abrir(<EntrarPage />);
    expect(
      screen.queryByRole('button', { name: /prestador/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText('Código de convite')).toBeInTheDocument();
    expect(screen.queryByLabelText('Condomínio')).not.toBeInTheDocument();
  });

  it('síndico sem condomínio não vê o formulário', () => {
    estado.usuario = pessoa(22, 'SINDICO');
    abrir(<EntrarPage />);
    expect(
      screen.queryByRole('button', { name: /solicitar entrada/i }),
    ).not.toBeInTheDocument();
  });
});

describe('detalhe na lista de usuários', () => {
  beforeEach(() => {
    estado.lista = [
      pessoa(1, 'CONDOMINO', { unidade: 'Bloco A' }),
      pessoa(2, 'PRESTADOR'),
      pessoa(5, 'SINDICO'),
    ];
  });

  it('prestador sem detalhe aparece como "Manutenção"', () => {
    estado.usuario = pessoa(6, 'ADMINISTRADOR');
    abrir(<Usuarios />);
    expect(screen.getByText('Manutenção')).toBeInTheDocument();
  });

  it('admin edita o detalhe de condômino e prestador', async () => {
    estado.usuario = pessoa(6, 'ADMINISTRADOR');
    abrir(<Usuarios />);
    const botoes = screen.getAllByRole('button', { name: /editar detalhe/i });
    expect(botoes).toHaveLength(2);
    fireEvent.click(botoes[0]);
    const campo = screen.getByLabelText('Detalhe');
    expect(campo).toHaveValue('Bloco A');
    fireEvent.change(campo, { target: { value: 'Bloco C' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(estado.editarDetalhe).toHaveBeenCalledWith({
        id: 1,
        detalhe: 'Bloco C',
      }),
    );
  });

  it('síndico não edita o detalhe', () => {
    estado.usuario = pessoa(5, 'SINDICO', { condominioId: 1 });
    abrir(<Usuarios />);
    expect(
      screen.queryByRole('button', { name: /editar detalhe/i }),
    ).not.toBeInTheDocument();
  });
});

describe('perfis no cadastro de novo usuário', () => {
  function opcoes(quem: Role) {
    estado.usuario = pessoa(5, quem, { condominioId: 1 });
    estado.lista = [];
    abrir(<Usuarios />);
    fireEvent.click(screen.getByRole('button', { name: /novo usuário/i }));
    return screen.getAllByRole('option').map((o) => o.textContent);
  }

  it('síndico escolhe entre condômino e prestador', () => {
    expect(opcoes('SINDICO')).toEqual(['Condômino', 'Prestador de Serviços']);
  });

  it('administrador escolhe qualquer perfil', () => {
    expect(opcoes('ADMINISTRADOR')).toEqual([
      'Condômino',
      'Prestador de Serviços',
      'Síndico',
      'Administrador',
    ]);
  });
});
