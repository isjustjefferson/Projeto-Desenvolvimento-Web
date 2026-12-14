import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  CheckIcon,
  CopyIcon,
  KeyIcon,
  ShieldCheckIcon,
  UserCheckIcon,
  XIcon,
} from '../components/icones';
import { useAuth } from '../context/AuthContext';
import {
  useAprovarSolicitacao,
  useCondominioDoSindico,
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
  // O cargo é o que a pessoa já tem (definido pelo admin): o síndico só aprova.
  const papel = (solicitacao.papelSolicitado as PapelEntrada) ?? 'CONDOMINO';
  const [especialidade, setEspecialidade] = useState('');
  const [setor, setSetor] = useState('');

  const confirmar = async () => {
    try {
      await aprovar.mutateAsync({
        id: solicitacao.id,
        papel,
        especialidade:
          papel === 'PRESTADOR' ? especialidade.trim() || undefined : undefined,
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

      <div className="flex flex-wrap gap-2">
        <button
          onClick={confirmar}
          disabled={aprovar.isPending}
          className="btn-primary !px-3 !py-1.5"
        >
          <CheckIcon className="h-4 w-4" /> Aprovar
        </button>
        <button
          onClick={negar}
          disabled={recusar.isPending}
          className="btn-danger !px-3 !py-1.5"
        >
          <XIcon className="h-4 w-4" /> Recusar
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
  const condominio = useCondominioDoSindico(
    usuario?.role === 'SINDICO' && Boolean(usuario.condominioId),
  ).data;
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

  const copiarCodigo = async (codigo: string) => {
    try {
      await navigator.clipboard.writeText(codigo);
      toast.success('Código copiado.');
    } catch {
      toast.error('Não foi possível copiar automaticamente.');
    }
  };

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
        <h1 className="flex items-center gap-2 page-title">
          <ShieldCheckIcon className="h-6 w-6 text-brand-600" /> Solicitações de
          entrada
        </h1>
        <p className="text-sm text-muted">
          Aprove ou recuse a entrada de moradores e prestadores.
        </p>
      </div>

      {condominio && (
        <div className="card flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="label">Código do condomínio {condominio.nome}</p>
            <code className="text-lg font-semibold tracking-widest text-ink-strong">
              {condominio.codigoConvite}
            </code>
            <p className="text-xs text-muted">
              Envie aos moradores para que peçam a entrada.
            </p>
          </div>
          <button
            onClick={() => void copiarCodigo(condominio.codigoConvite)}
            className="btn-secondary"
          >
            <CopyIcon className="h-4 w-4" /> Copiar código
          </button>
        </div>
      )}

      {pendentes.isError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          {mensagemDeErro(pendentes.error, 'Não foi possível carregar.')}
        </div>
      )}

      {pendentes.isPending ? (
        <div className="card text-center text-muted">Carregando…</div>
      ) : lista.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 py-10 text-center text-muted">
          <UserCheckIcon className="h-8 w-8" />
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
          <KeyIcon className="h-4 w-4" /> Recuperação de senha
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
              <CopyIcon className="h-4 w-4" /> Copiar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
