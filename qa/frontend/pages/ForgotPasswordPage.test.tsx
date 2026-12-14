import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ForgotPasswordPage } from '../../../frontend/src/pages/ForgotPasswordPage';
import { ThemeProvider } from '../../../frontend/src/context/ThemeContext';

function abrirFormulario() {
  const usuario = userEvent.setup();
  render(
    <ThemeProvider>
      <MemoryRouter>
        <ForgotPasswordPage />
      </MemoryRouter>
    </ThemeProvider>,
  );
  return usuario;
}

describe('Redefinição de senha', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('mantém o formulário quando a confirmação não coincide, sem enviar a solicitação', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const usuario = abrirFormulario();
    await usuario.type(screen.getByLabelText('Token de recuperação'), 'token-ficticio');
    await usuario.type(screen.getByLabelText('Nova senha', { exact: true }), 'senha-teste-a');
    await usuario.type(screen.getByLabelText('Confirmar nova senha'), 'senha-teste-b');
    await usuario.click(screen.getByRole('button', { name: 'Redefinir senha' }));

    expect(screen.getByText('As senhas não coincidem.')).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('apresenta a mensagem da API para token expirado e permite nova tentativa', async () => {
    const fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'Token inválido ou expirado.' }), {
        status: 400, headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetch);
    const usuario = abrirFormulario();
    await usuario.type(screen.getByLabelText('Token de recuperação'), '  token-ficticio  ');
    await usuario.type(screen.getByLabelText('Nova senha', { exact: true }), 'senha-teste-a');
    await usuario.type(screen.getByLabelText('Confirmar nova senha'), 'senha-teste-a');
    await usuario.click(screen.getByRole('button', { name: 'Redefinir senha' }));

    expect(await screen.findByText('Token inválido ou expirado.')).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledWith('/api/auth/redefinir-senha', expect.objectContaining({
      method: 'POST', body: JSON.stringify({ token: 'token-ficticio', novaSenha: 'senha-teste-a' }),
    }));
    expect(screen.getByRole('button', { name: 'Redefinir senha' })).toBeEnabled();
  });
});
