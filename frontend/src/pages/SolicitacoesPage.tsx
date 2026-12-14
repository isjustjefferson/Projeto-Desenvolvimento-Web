import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Check,
  Copy,
  KeyRound,
  ShieldCheck,
  UserRoundCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  useAprovarSolicitacao,
  useRecusarSolicitacao,
  useSolicitacoesPendentes,
} from '../hooks/useCondominios';
import { useDiretorio } from '../hooks/useUsuarios';
import { mensagemDeErro } from '../api/client';
import { gerarTokenReset } from '../api/usuarios';
import type { Role, SolicitacaoEntrada } from '../types';

type PapelEntrada = Extract<Role, 'CONDOMINO' | 'PRESTADOR'>;

function LinhaSolicitacao({ solicitacao }: { solicitacao: SolicitacaoEntrada }) {
  const aprovar = useAprovarSolicitacao();
  const recusar = useRecusarSolicitacao();
  const [papel, setPapel] = useState<PapelEntrada>(
    (solicitacao.papelSolicitado as PapelEntrada) ?? 'CONDOMINO',
  );
  const [especialidade, setEspecialidade] = useState('');
  const [setor, setSetor] = useState('');

  const confirmar = async () => {
    try {
      await aprovar.mutateAsync({
        id: solicitacao.id,
        papel,
        especialidade: papel === 'PRESTADOR' ? especialidade : undefined,
        setor: setor || undefined,
      });
      toast.success(`Entrada aprovada como ${papel === 'PRESTADOR' ? 'Prestador' : 'Condômino'}.`);
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível aprovar.'));
    }
  };

  const negar = async () => {
    try {
      await recusar.mutateAsync({ id: solicitacao.id });
      toast.success('Solicitação recusada.');
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível recusar.'));
    }
  };

  return (
    <div className="card space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="font-semibold text-ink">
            {solicitacao.usuario?.nome ?? `Usuário #${solicitacao.usuarioId}`}
          </div>
          <div className="text-xs text-muted">
            {solicitacao.usuario?.email ?? '—'} · pediu para entrar como{' '}
            {solicitacao.papelSolicitado === 'PRESTADOR'
              ? 'Prestador'
              : 'Condômino'}
          </div>
        </div>
        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
          Pendente
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Atribuir cargo</label>
          <select
            className="input"
            value={papel}
            onChange={(e) => setPapel(e.target.value as PapelEntrada)}
          >
            <option value="CONDOMINO">Condômino</option>
            <option value="PRESTADOR">Prestador</option>
          </select>
        </div>
        {papel === 'PRESTADOR' ? (
          <div>
            <label className="label">Especialidade</label>
            <input
              className="input"
              value={especialidade}
              onChange={(e) => setEspecialidade(e.target.value)}
              placeholder="Ex.: Elétrica"
            />
          </div>
        ) : (
          <div>
            <label className="label">Setor / unidade (opcional)</label>
            <input
              className="input"
              value={setor}
              onChange={(e) => setSetor(e.target.value)}
              placeholder="Ex.: Bloco A, Ap 204"
            />
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={confirmar}
          disabled={aprovar.isPending}
          className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
        >
          <Check className="h-4 w-4" /> Aprovar
        </button>
        <button
          onClick={negar}
          disabled={recusar.isPending}
          className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-sm font-semibold text-red-600 dark:border-red-500/30 dark:text-red-400 transition hover:bg-red-500 hover:text-white disabled:opacity-50"
        >
          <X className="h-4 w-4" /> Recusar
        </button>
      </div>
    </div>
  );
}

export function SolicitacoesPage() {
  const { usuario } = useAuth();
  const pendentes = useSolicitacoesPendentes(usuario?.role === 'SINDICO');
  const { usuarios } = useDiretorio();
  const [usuarioId, setUsuarioId] = useState<number | undefined>();
  const [token, setToken] = useState<string | null>(null);
  const [gerando, setGerando] = useState(false);

  if (!usuario || usuario.role !== 'SINDICO') {
    return (
      <div className="card text-center text-muted">
        Acesso restrito ao gestor do condomínio.
      </div>
    );
  }

  if (!usuario.condominioId) {
    return (
      <div className="card space-y-2 text-center">
        <p className="text-muted">
          Você ainda não está vinculado a um condomínio.
        </p>
        <Link to="/entrar" className="btn-primary mx-auto">
          Entrar em um condomínio
        </Link>
      </div>
    );
  }

  const lista = pendentes.data ?? [];

  const gerarToken = async () => {
    if (!usuarioId) {
      toast.error('Selecione um usuário.');
      return;
    }
    setGerando(true);
    try {
      const res = await gerarTokenReset(usuarioId);
      setToken(res.token);
      toast.success('Token gerado. Entregue ao usuário com segurança.');
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível gerar o token.'));
    } finally {
      setGerando(false);
    }
  };

  const copiar = async () => {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      toast.success('Token copiado.');
    } catch {
      toast.error('Não foi possível copiar automaticamente.');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-ink-strong">
          <ShieldCheck className="h-6 w-6 text-brand-600" /> Solicitações de
          entrada
        </h1>
        <p className="text-sm text-muted">
          Aprove moradores e prestadores e defina o cargo de cada um.
        </p>
      </div>

      {pendentes.isError && (
        <div className="rounded-lg bg-red-500 px-3 py-2 text-sm text-white">
          {mensagemDeErro(pendentes.error, 'Não foi possível carregar.')}
        </div>
      )}

      {pendentes.isPending ? (
        <div className="card text-center text-muted">Carregando…</div>
      ) : lista.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 py-10 text-center text-muted">
          <UserRoundCheck className="h-8 w-8" />
          Nenhuma solicitação pendente.
        </div>
      ) : (
        <div className="space-y-3">
          {lista.map((s) => (
            <LinhaSolicitacao key={s.id} solicitacao={s} />
          ))}
        </div>
      )}

      <div className="card space-y-3">
        <h2 className="flex items-center gap-2 font-semibold text-ink">
          <KeyRound className="h-4 w-4" /> Recuperação de senha
        </h2>
        <p className="text-sm text-muted">
          Gere um token de uso único (válido por 1 hora) e entregue ao usuário.
          Ele redefine a senha em “Esqueci minha senha”.
        </p>
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[240px] flex-1">
            <label className="label">Usuário</label>
            <select
              className="input"
              value={usuarioId ?? ''}
              onChange={(e) =>
                setUsuarioId(e.target.value ? Number(e.target.value) : undefined)
              }
            >
              <option value="">Selecione…</option>
              {usuarios
                .filter((u) => u.role !== 'ADMINISTRADOR')
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nome}
                  </option>
                ))}
            </select>
          </div>
          <button
            onClick={() => void gerarToken()}
            disabled={gerando}
            className="btn-primary"
          >
            {gerando ? 'Gerando…' : 'Gerar token'}
          </button>
        </div>
        {token && (
          <div className="flex items-center gap-2 rounded-lg bg-surface-muted p-3">
            <code className="flex-1 break-all text-xs text-ink">{token}</code>
            <button onClick={() => void copiar()} className="btn-secondary">
              <Copy className="h-4 w-4" /> Copiar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
