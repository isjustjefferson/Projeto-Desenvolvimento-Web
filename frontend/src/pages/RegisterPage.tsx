import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  EnvelopeIcon,
  EyeIcon,
  EyeSlashIcon,
  HouseIcon,
  KeyIcon,
  UserIcon,
} from '../components/icones';
import { useAuth } from '../context/AuthContext';
import { AuthShell } from '../components/AuthShell';

export function RegisterPage() {
  const { registrar } = useAuth();
  const navigate = useNavigate();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [unidade, setUnidade] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro('');
    if (senha !== confirmar) {
      setErro('As senhas não coincidem.');
      return;
    }
    setEnviando(true);
    const res = await registrar({
      nome,
      email,
      unidade: unidade.trim() || undefined,
      senha,
    });
    setEnviando(false);
    if (!res.ok) {
      setErro(res.erro || 'Não foi possível criar a conta.');
      return;
    }
    toast.success('Conta criada! Agora solicite entrada em um condomínio.');
    navigate('/entrar', { replace: true });
  };

  const inputProps = (value: string, set: (v: string) => void) => ({
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(e.target.value),
  });

  return (
    <AuthShell
      titulo="Criar conta"
      subtitulo="Cadastre-se e depois solicite entrada no seu condomínio"
    >
      <form onSubmit={enviar} className="space-y-4">
        {erro && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            {erro}
          </div>
        )}

        <div>
          <label className="label" htmlFor="reg-nome">
            Nome completo
          </label>
          <div className="relative">
            <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="reg-nome"
              className="input pl-9"
              placeholder="Seu nome completo"
              required
              {...inputProps(nome, setNome)}
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="reg-email">
            E-mail
          </label>
          <div className="relative">
            <EnvelopeIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              className="input pl-9"
              placeholder="voce@email.com"
              required
              {...inputProps(email, setEmail)}
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="reg-unidade">
            Unidade / Bloco (opcional)
          </label>
          <div className="relative">
            <HouseIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="reg-unidade"
              className="input pl-9"
              placeholder="Ex.: Bloco A, Ap 204"
              {...inputProps(unidade, setUnidade)}
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="reg-senha">
            Senha
          </label>
          <div className="relative">
            <KeyIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="reg-senha"
              type={mostrarSenha ? 'text' : 'password'}
              autoComplete="new-password"
              className="input pl-9 pr-10"
              placeholder="Mínimo 6 caracteres"
              required
              minLength={6}
              {...inputProps(senha, setSenha)}
            />
            <button
              type="button"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-ink"
              onClick={() => setMostrarSenha((v) => !v)}
              aria-label="Mostrar senha"
            >
              {mostrarSenha ? (
                <EyeSlashIcon className="h-4 w-4" />
              ) : (
                <EyeIcon className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="reg-confirmar">
            Confirmar senha
          </label>
          <div className="relative">
            <KeyIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="reg-confirmar"
              type={mostrarSenha ? 'text' : 'password'}
              autoComplete="new-password"
              className="input pl-9"
              placeholder="Repita a senha"
              required
              {...inputProps(confirmar, setConfirmar)}
            />
          </div>
        </div>

        <button type="submit" className="btn-primary w-full" disabled={enviando}>
          {enviando ? 'Criando conta…' : 'Criar conta'}
        </button>

        <p className="text-center text-sm text-muted">
          Já tem conta?{' '}
          <Link
            to="/login"
            className="font-semibold text-brand-600 hover:underline"
          >
            Entrar
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
