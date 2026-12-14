import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RequireAuth, RequireRoles } from '../../frontend/src/App';
import type { Usuario } from '../../frontend/src/types';

// Sessão controlada pelos testes — o AuthContext real é substituído.
const sessao = vi.hoisted(() => ({
  usuario: null as Usuario | null,
  carregando: false,
}));

vi.mock('../../frontend/src/context/AuthContext', () => ({
  useAuth: () => sessao,
}));

// O guard precisa ficar DENTRO de <Routes>. Se ele emitir <Navigate> fora de uma
// rota, o componente nunca desmonta e o router entra em loop de navegação em
// cadeia (no App.tsx os guards sempre rotam dentro de <Routes>).
function renderGuard(conteudo: ReactNode) {
  return render(
    <MemoryRouter initialEntries={['/area']}>
      <Routes>
        <Route path="/area" element={<>{conteudo}</>} />
        <Route path="/" element={<p>home</p>} />
        <Route path="/login" element={<p>tela de login</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  sessao.usuario = null;
  sessao.carregando = false;
});

describe('RequireAuth', () => {
  it('redireciona para o login quando não há usuário', () => {
    renderGuard(
      <RequireAuth>
        <p>conteúdo protegido</p>
      </RequireAuth>,
    );
    expect(screen.queryByText('conteúdo protegido')).not.toBeInTheDocument();
    expect(screen.getByText('tela de login')).toBeInTheDocument();
  });
});

describe('RequireRoles', () => {
  it('redireciona para a home quando o perfil não está na lista', () => {
    sessao.usuario = {
      id: 1,
      nome: 'Ana',
      email: 'ana@predial.com',
      role: 'CONDOMINO',
      ativo: true,
    };
    renderGuard(
      <RequireRoles roles={['ADMINISTRADOR']}>
        <p>conteúdo restrito</p>
      </RequireRoles>,
    );
    expect(screen.queryByText('conteúdo restrito')).not.toBeInTheDocument();
    expect(screen.getByText('home')).toBeInTheDocument();
  });
});
