import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  BuildingsIcon,
  CheckCircleIcon,
  ClockIcon,
  HouseIcon,
  WrenchIcon,
} from '../components/icones';
import { useAuth } from '../context/AuthContext';
import { mensagemDeErro } from '../api/client';
import {
  useCondominiosPublicos,
  useEntrarCondominio,
  useMinhaSolicitacao,
} from '../hooks/useCondominios';

type TipoEntrada = 'CONDOMINO' | 'PRESTADOR';

export function EntrarPage() {
  const { usuario, recarregar } = useAuth();
  const [tipo, setTipo] = useState<TipoEntrada>('CONDOMINO');
  const [codigo, setCodigo] = useState('');
  const [condominioId, setCondominioId] = useState<number | undefined>();
  const [erro, setErro] = useState('');

  const semVinculo =
    !!usuario && usuario.role !== 'ADMINISTRADOR' && !usuario.condominioId;
  const publicos = useCondominiosPublicos(tipo === 'PRESTADOR');
  const minha = useMinhaSolicitacao(semVinculo);
  const entrar = useEntrarCondominio();

  if (!usuario) return null;

  if (usuario.role === 'ADMINISTRADOR') {
    return (
      <div className="card space-y-2 text-center">
        <BuildingsIcon className="mx-auto h-8 w-8 text-brand-600" />
        <h1 className="text-lg font-semibold text-ink">
          Administração global
        </h1>
        <p className="text-sm text-muted">
          Administradores não participam de um condomínio. Gerencie os
          condomínios e os gestores na página correspondente.
        </p>
        <Link to="/condominios" className="btn-primary mx-auto">
          Gerenciar condomínios
        </Link>
      </div>
    );
  }

  if (usuario.condominioId) {
    return (
      <div className="card space-y-3 text-center">
        <CheckCircleIcon className="mx-auto h-8 w-8 text-emerald-500" />
        <h1 className="text-lg font-semibold text-ink">
          Você já participa de um condomínio
        </h1>
        <p className="text-sm text-muted">
          Seu vínculo está ativo. Se o cargo foi alterado pelo gestor, atualize
          a sessão para ver as novas permissões.
        </p>
        <button
          className="btn-secondary mx-auto"
          onClick={() => void recarregar()}
        >
          Atualizar sessão
        </button>
      </div>
    );
  }

  const solicitacao = minha.data;

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro('');
    try {
      await entrar.mutateAsync({
        tipo,
        codigoConvite: tipo === 'CONDOMINO' ? codigo.trim() : undefined,
        condominioId: tipo === 'PRESTADOR' ? condominioId : undefined,
      });
      toast.success('Solicitação enviada! Aguarde a aprovação do gestor.');
      setCodigo('');
    } catch (err) {
      setErro(mensagemDeErro(err, 'Não foi possível enviar a solicitação.'));
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div>
        <h1 className="flex items-center gap-2 page-title">
          <BuildingsIcon className="h-6 w-6 text-brand-600" /> Entrar em um
          condomínio
        </h1>
        <p className="text-sm text-muted">
          Escolha como você quer participar. O gestor do condomínio aprova a
          solicitação e define seu cargo.
        </p>
      </div>

      {solicitacao?.status === 'PENDENTE' && (
        <div className="card flex items-start gap-3 border border-amber-200 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/10">
          <ClockIcon className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="text-sm text-amber-800 dark:text-amber-300">
            Sua solicitação para <strong>{solicitacao.condominio?.nome ?? 'o condomínio'}</strong>{' '}
            está pendente de aprovação.
            <button
              className="ml-1 font-semibold underline disabled:opacity-50"
              disabled={minha.isRefetching}
              onClick={async () => {
                const res = await minha.refetch();
                if (res.data?.status === 'APROVADA') {
                  await recarregar();
                  toast.success('Solicitação aprovada!');
                } else if (res.data?.status === 'RECUSADA') {
                  toast.info('Sua solicitação foi recusada.');
                } else {
                  toast.info('Solicitação ainda pendente de aprovação.');
                }
              }}
            >
              {minha.isRefetching ? 'Verificando…' : 'Verificar status'}
            </button>
          </div>
        </div>
      )}

      {solicitacao?.status === 'RECUSADA' && (
        <div className="card border border-red-200 bg-red-50 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          Sua última solicitação foi recusada. Você pode enviar uma nova.
        </div>
      )}

      <form onSubmit={enviar} className="card space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setTipo('CONDOMINO')}
            className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition ${
              tipo === 'CONDOMINO'
                ? 'border-brand-500 bg-brand-500 text-white'
                : 'border-line text-muted hover:bg-surface-muted'
            }`}
          >
            <HouseIcon className="h-4 w-4" /> Condômino
          </button>
          <button
            type="button"
            onClick={() => setTipo('PRESTADOR')}
            className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition ${
              tipo === 'PRESTADOR'
                ? 'border-brand-500 bg-brand-500 text-white'
                : 'border-line text-muted hover:bg-surface-muted'
            }`}
          >
            <WrenchIcon className="h-4 w-4" /> Prestador
          </button>
        </div>

        {tipo === 'CONDOMINO' ? (
          <div>
            <label className="label" htmlFor="entrar-codigo">
              Código de convite
            </label>
            <input
              id="entrar-codigo"
              className="input uppercase"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              placeholder="Ex.: JARDIM2026"
              required
            />
            <p className="mt-1 text-xs text-muted">
              Peça o código ao síndico ou à administração.
            </p>
          </div>
        ) : (
          <div>
            <label className="label" htmlFor="entrar-condominio">
              Condomínio
            </label>
            <select
              id="entrar-condominio"
              className="input"
              value={condominioId ?? ''}
              onChange={(e) =>
                setCondominioId(e.target.value ? Number(e.target.value) : undefined)
              }
              required
            >
              <option value="">Selecione…</option>
              {(publicos.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-muted">
              Prestadores se candidatam à lista do condomínio e aguardam
              aprovação.
            </p>
          </div>
        )}

        {erro && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            {erro}
          </div>
        )}

        <button
          type="submit"
          className="btn-primary w-full"
          disabled={entrar.isPending}
        >
          {entrar.isPending ? 'Enviando…' : 'Solicitar entrada'}
        </button>
      </form>

      <Link
        to="/"
        className="block text-center text-sm text-muted hover:text-brand-600 dark:hover:text-brand-300"
      >
        Voltar ao início
      </Link>
    </div>
  );
}
