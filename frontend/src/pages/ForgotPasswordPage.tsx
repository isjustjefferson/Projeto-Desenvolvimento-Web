import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowLeftIcon,
  KeyIcon,
} from '../components/icones';
import { AuthShell } from '../components/AuthShell';
import { redefinirSenha } from '../api/auth';
import { mensagemDeErro } from '../api/client';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [token, setToken] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro('');
    if (novaSenha !== confirmar) {
      setErro('As senhas não coincidem.');
      return;
    }
    setEnviando(true);
    try {
      await redefinirSenha(token.trim(), novaSenha);
      toast.success('Senha redefinida! Faça login com a nova senha.');
      navigate('/login', { replace: true });
    } catch (err) {
      setErro(mensagemDeErro(err, 'Não foi possível redefinir a senha.'));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <AuthShell
      titulo="Redefinir senha"
      subtitulo="Use o token gerado pela administração"
    >
      <p className="mb-4 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
        Solicite ao administrador ou ao gestor do condomínio um token de
        recuperação. Ele é válido por 1 hora.
      </p>
      <form onSubmit={enviar} className="space-y-4">
        {erro && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            {erro}
          </div>
        )}
        <div>
          <label className="label" htmlFor="reset-token">
            Token de recuperação
          </label>
          <input
            id="reset-token"
            className="input"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Cole o token recebido"
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="reset-senha">
            Nova senha
          </label>
          <div className="relative">
            <KeyIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="reset-senha"
              type="password"
              autoComplete="new-password"
              className="input pl-9"
              placeholder="Mínimo 6 caracteres"
              minLength={6}
              required
              value={novaSenha}
              onChange={(e) => setNovaSenha(e.target.value)}
            />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="reset-confirmar">
            Confirmar nova senha
          </label>
          <input
            id="reset-confirmar"
            type="password"
            autoComplete="new-password"
            className="input"
            placeholder="Repita a nova senha"
            required
            value={confirmar}
            onChange={(e) => setConfirmar(e.target.value)}
          />
        </div>
        <button type="submit" className="btn-primary w-full" disabled={enviando}>
          {enviando ? 'Redefinindo…' : 'Redefinir senha'}
        </button>
      </form>
      <Link
        to="/login"
        className="mt-4 flex items-center justify-center gap-1 text-sm text-muted hover:text-brand-600 dark:hover:text-brand-300"
      >
        <ArrowLeftIcon className="h-4 w-4" /> Voltar ao login
      </Link>
    </AuthShell>
  );
}
