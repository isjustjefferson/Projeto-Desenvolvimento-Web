import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Inbox, LayoutGrid, List, Plus, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useChamados } from '../hooks/useChamados';
import { useDiretorio } from '../hooks/useUsuarios';
import { useVisualizacao, type Visualizacao } from '../hooks/useVisualizacao';
import { mensagemDeErro } from '../api/client';
import type { FiltrosChamados } from '../api/chamados';
import {
  ehGestao,
  especialidadeParaCategoria,
  pode,
  statusVisiveisPorRole,
  prestadorSemEspecialidade,
} from '../rbac';
import { categoriaLabel, prioridadeLabel, statusLabel } from '../helpers';
import { ChamadoCard, ChamadoLinha } from '../components/ChamadoItem';
import { EmptyState } from '../components/EmptyState';
import { Paginacao } from '../components/Paginacao';
import type { Categoria, Prioridade, Status } from '../types';

const LIMITES_POR_PAGINA = [6, 12, 24] as const;
type LimitePorPagina = (typeof LIMITES_POR_PAGINA)[number];
const POR_PAGINA: LimitePorPagina = 6;

const opcoesVisualizacao: { valor: Visualizacao; rotulo: string; icone: typeof List }[] = [
  { valor: 'cards', rotulo: 'Visualização em cards', icone: LayoutGrid },
  { valor: 'lista', rotulo: 'Visualização em lista', icone: List },
];

export function ChamadosLista() {
  const { usuario } = useAuth();
  const { usuarios = [], nomeUsuario } = useDiretorio();
  const [params, setParams] = useSearchParams();
  const [busca, setBusca] = useState('');
  const [aba, setAba] = useState<'disponiveis' | 'meus'>('disponiveis');
  const [filtroCondomino, setFiltroCondomino] = useState('');
  const [porPagina, setPorPagina] = useState<LimitePorPagina>(POR_PAGINA);
  const [visualizacao, setVisualizacao] = useVisualizacao();

  const statusDoPerfil = usuario
    ? (Object.keys(statusLabel) as Status[]).filter((s) =>
        statusVisiveisPorRole[usuario.role].includes(s),
      )
    : [];

  // Status, prioridade e categoria vivem na URL (?status=&prioridade=&categoria=),
  // para que links do dashboard abram a lista já filtrada. Valor que não existe
  // (ou status fora do perfil) é ignorado.
  const filtroDaUrl = (chave: string, validos: readonly string[]) => {
    const valor = params.get(chave) ?? '';
    return validos.includes(valor) ? valor : '';
  };
  const filtroStatus = filtroDaUrl('status', statusDoPerfil);
  const filtroPrioridade = filtroDaUrl('prioridade', Object.keys(prioridadeLabel));
  const filtroCategoria = filtroDaUrl('categoria', Object.keys(categoriaLabel));
  const definirFiltroUrl = (chave: string) => (valor: string) =>
    setParams(
      (atuais) => {
        const novos = new URLSearchParams(atuais);
        if (valor) novos.set(chave, valor);
        else novos.delete(chave);
        return novos;
      },
      { replace: true },
    );
  const setFiltroStatus = definirFiltroUrl('status');
  const setFiltroPrioridade = definirFiltroUrl('prioridade');
  const setFiltroCategoria = definirFiltroUrl('categoria');

  // Mudou a busca, um filtro ou a aba: a página guardada é de outro recorte,
  // então volta para a primeira (sem efeito colateral de re-render).
  const chaveRecorte = [
    aba,
    filtroStatus,
    filtroPrioridade,
    filtroCategoria,
    filtroCondomino,
    busca,
    porPagina,
  ].join('|');
  const [paginacao, setPaginacao] = useState({ chave: chaveRecorte, pagina: 1 });
  const paginaAtual =
    paginacao.chave === chaveRecorte ? paginacao.pagina : 1;
  const filtros: FiltrosChamados = {
    aba:
      usuario?.role === 'PRESTADOR' || ehGestao(usuario?.role)
        ? aba
        : undefined,
    status: filtroStatus ? (filtroStatus as Status) : undefined,
    prioridade: filtroPrioridade
      ? (filtroPrioridade as Prioridade)
      : undefined,
    categoria: filtroCategoria
      ? (filtroCategoria as Categoria)
      : undefined,
    criadoPorId: filtroCondomino ? Number(filtroCondomino) : undefined,
    q: busca.trim() || undefined,
    pagina: paginaAtual,
    limite: porPagina,
    ordem: 'desc',
  };
  const { data, isPending, error } = useChamados(filtros);
  const chamados = data?.chamados ?? [];
  const meta = data?.paginacao;
  const irParaPagina = (n: number) => {
    setPaginacao({ chave: chaveRecorte, pagina: n });
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };

  const podeCriar = usuario ? pode(usuario.role, 'criar') : false;
  const semEspecialidade = usuario ? prestadorSemEspecialidade(usuario) : false;
  // Atalho opcional: o prestador vê todos os chamados em aberto e pode recortar
  // pela própria especialidade com um clique (o mesmo filtro de categoria).
  const minhaCategoria =
    usuario?.role === 'PRESTADOR'
      ? especialidadeParaCategoria(usuario.especialidade)
      : null;
  const soMinhaEspecialidade =
    minhaCategoria !== null && filtroCategoria === minhaCategoria;
  const filtrosAtivos = Boolean(
    busca || filtroStatus || filtroPrioridade || filtroCategoria || filtroCondomino,
  );

  const condominos = useMemo(
    () =>
      usuarios
        .filter((u) => u.role !== 'PRESTADOR')
        .map((u) => ({ id: u.id, nome: u.nome }))
        .sort((a, b) => a.nome.localeCompare(b.nome)),
    [usuarios],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/"
            className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-brand-700"
          >
            <ArrowLeft className="h-4 w-4" /> Voltar ao Dashboard
          </Link>
          <h1 className="text-2xl font-bold text-ink-strong">Chamados</h1>
          <p className="text-sm text-muted">
            {usuario?.role === 'CONDOMINO' && 'Seus chamados de manutenção'}
            {ehGestao(usuario?.role) && 'Seus chamados e chamados da edificação'}
            {usuario?.role === 'PRESTADOR' && 'Chamados em aberto e atribuídos a você'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-muted">
            <span className="hidden sm:inline">Por página</span>
            <select
              aria-label="Itens por página"
              className="input !w-auto !px-2 !py-1.5"
              value={porPagina}
              onChange={(e) =>
                setPorPagina(Number(e.target.value) as LimitePorPagina)
              }
            >
              {LIMITES_POR_PAGINA.map((limite) => (
                <option key={limite} value={limite}>
                  {limite}
                </option>
              ))}
            </select>
          </label>
          <div
            role="group"
            aria-label="Modo de visualização"
            className="flex gap-1 rounded-lg border border-line bg-surface p-1"
          >
            {opcoesVisualizacao.map(({ valor, rotulo, icone: Icone }) => (
              <button
                key={valor}
                onClick={() => setVisualizacao(valor)}
                aria-label={rotulo}
                aria-pressed={visualizacao === valor}
                title={rotulo}
                className={`rounded-md p-1.5 transition ${
                  visualizacao === valor
                    ? 'bg-brand-600 text-white'
                    : 'text-muted hover:bg-surface-muted'
                }`}
              >
                <Icone className="h-4 w-4" />
              </button>
            ))}
          </div>
          {podeCriar && (
            <Link to="/chamados/novo" className="btn-primary">
              <Plus className="h-4 w-4" /> Novo Chamado
            </Link>
          )}
        </div>
      </div>

      {usuario?.role === 'PRESTADOR' && (
        <div className="flex gap-1 rounded-xl border border-line bg-surface p-1">
          <button
            onClick={() => setAba('disponiveis')}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${
              aba === 'disponiveis'
                ? 'bg-brand-600 text-white'
                : 'text-muted hover:bg-surface-muted'
            }`}
          >
            Disponíveis
          </button>
          <button
            onClick={() => setAba('meus')}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${
              aba === 'meus'
                ? 'bg-brand-600 text-white'
                : 'text-muted hover:bg-surface-muted'
            }`}
          >
            Meus Chamados Atribuídos
          </button>
        </div>
      )}

      {ehGestao(usuario?.role) && (
        <div className="flex gap-1 rounded-xl border border-line bg-surface p-1">
          <button
            onClick={() => setAba('disponiveis')}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${
              aba === 'disponiveis'
                ? 'bg-brand-600 text-white'
                : 'text-muted hover:bg-surface-muted'
            }`}
          >
            Todos os chamados
          </button>
          <button
            onClick={() => setAba('meus')}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${
              aba === 'meus'
                ? 'bg-brand-600 text-white'
                : 'text-muted hover:bg-surface-muted'
            }`}
          >
            Meus chamados
          </button>
        </div>
      )}

      {minhaCategoria && aba === 'disponiveis' && (
        <label className="flex w-fit cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink">
          <input
            type="checkbox"
            className="h-4 w-4 accent-brand-600"
            checked={soMinhaEspecialidade}
            onChange={(e) =>
              setFiltroCategoria(e.target.checked ? minhaCategoria : '')
            }
          />
          Só da minha especialidade ({categoriaLabel[minhaCategoria]})
        </label>
      )}

      {semEspecialidade && (
        <div className="card border-amber-200 bg-amber-50 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          Sua especialidade não está definida. Você vê todos os chamados em
          aberto, mas sem o atalho por especialidade — fale com o administrador
          para defini-la.
        </div>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
        <div className="relative sm:col-span-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            className="input pl-9"
            placeholder="Buscar por título ou local"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>
        <select
          className="input"
          value={filtroStatus}
          onChange={(e) => setFiltroStatus(e.target.value)}
        >
          <option value="">Status: todos</option>
          {statusDoPerfil.map((s) => (
            <option key={s} value={s}>{statusLabel[s]}</option>
          ))}
        </select>
        <select
          className="input"
          value={filtroPrioridade}
          onChange={(e) => setFiltroPrioridade(e.target.value)}
        >
          <option value="">Prioridade: todas</option>
          {Object.entries(prioridadeLabel).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <select
          className="input"
          value={filtroCategoria}
          onChange={(e) => setFiltroCategoria(e.target.value)}
        >
          <option value="">Categoria: todas</option>
          {Object.entries(categoriaLabel).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        {ehGestao(usuario?.role) && (
          <select
            className="input"
            value={filtroCondomino}
            onChange={(e) => setFiltroCondomino(e.target.value)}
          >
            <option value="">Condômino: todos</option>
            {condominos.map((s) => (
              <option key={s.id} value={s.id}>{s.nome}</option>
            ))}
          </select>
        )}
      </div>

      {isPending ? (
        <div className="card py-12 text-center text-muted">
          Carregando chamados…
        </div>
      ) : error ? (
        <div className="card py-12 text-center text-red-500">
          {mensagemDeErro(error, 'Não foi possível carregar os chamados.')}
        </div>
      ) : chamados.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Inbox}
            titulo={
              usuario?.role === 'PRESTADOR' && aba === 'disponiveis'
                ? 'Nenhum chamado disponível'
                : 'Nenhum chamado por aqui'
            }
            descricao={
              filtrosAtivos
                ? 'Nenhum chamado corresponde à sua busca ou aos filtros aplicados.'
                : usuario?.role === 'PRESTADOR' && aba === 'disponiveis'
                  ? 'Não há chamados em aberto aguardando atendimento no momento.'
                  : ehGestao(usuario?.role) && aba === 'meus'
                    ? 'Você ainda não abriu nenhum chamado.'
                    : 'Quando houver chamados que você possa acompanhar, eles aparecem aqui.'
            }
            acao={
              filtrosAtivos ? (
                <button
                  onClick={() => {
                    setBusca('');
                    setFiltroStatus('');
                    setFiltroPrioridade('');
                    setFiltroCategoria('');
                    setFiltroCondomino('');
                  }}
                  className="btn-secondary"
                >
                  Limpar filtros
                </button>
              ) : ehGestao(usuario?.role) && aba === 'meus' ? undefined : podeCriar ? (
                <Link to="/chamados/novo" className="btn-primary">
                  <Plus className="h-4 w-4" /> Abrir chamado
                </Link>
              ) : undefined
            }
          />
        </div>
      ) : (
        <>
          {visualizacao === 'cards' ? (
            <div className="space-y-3">
              {chamados.map((c) => (
                <ChamadoCard key={c.id} chamado={c} nomeUsuario={nomeUsuario} />
              ))}
            </div>
          ) : (
            <div className="card !p-0 divide-y divide-line overflow-hidden">
              {chamados.map((c) => (
                <ChamadoLinha key={c.id} chamado={c} />
              ))}
            </div>
          )}
          <Paginacao
            pagina={meta?.pagina ?? paginaAtual}
            totalPaginas={meta?.totalPaginas ?? 1}
            total={meta?.total ?? chamados.length}
            onMudar={irParaPagina}
          />
        </>
      )}
    </div>
  );
}
