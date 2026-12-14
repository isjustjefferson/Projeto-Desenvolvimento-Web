import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircleIcon,
  ClockIcon,
  TrayIcon,
  WarningIcon,
} from '../components/icones';
import { useChamados, useResumoChamados } from '../hooks/useChamados';
import { useDiretorio } from '../hooks/useUsuarios';
import { useAuth } from '../context/AuthContext';
import { mensagemDeErro } from '../api/client';
import {
  pode,
  statusVisiveisPorRole,
  prestadorSemEspecialidade,
} from '../rbac';
import {
  categoriaLabel,
  formatarData,
  prioridadeLabel,
  roleLabel,
  statusLabel,
  statusColor,
  prioridadeColor,
  tempoRelativo,
} from '../helpers';
import { PrioridadeBadge, StatusBadge } from '../components/Badge';
import { EmptyState } from '../components/EmptyState';
import { Carregando } from '../components/Carregando';
import type { Chamado, Prioridade, Status } from '../types';

const statuses: Status[] = [
  'AGUARDANDO_APROVACAO',
  'REVISADO',
  'AGUARDANDO_ACEITE',
  'RECUSADO_PELO_PRESTADOR',
  'EM_ANDAMENTO',
  'CONCLUIDO',
  'RECUSADO',
];

const prioridades: Prioridade[] = ['BAIXA', 'MEDIA', 'ALTA', 'CRITICA'];

// Lista do que depende de uma ação de quem está logado.
function Pendencias({
  id,
  titulo,
  total,
  legenda,
  verTodos,
  chamados,
  vazio,
}: {
  id: string;
  titulo: string;
  total: number;
  legenda: string;
  verTodos: string;
  chamados: Chamado[];
  vazio: string;
}) {
  return (
    <section aria-labelledby={id} className="card !p-0 overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 id={id} className="card-title">
            {titulo}
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            <span className="font-semibold text-ink-strong">{total}</span> {legenda}
          </p>
        </div>
        {total > 0 && (
          <Link
            to={verTodos}
            className="shrink-0 text-sm font-medium text-brand-600 hover:underline dark:text-brand-400"
          >
            Ver todos
          </Link>
        )}
      </div>
      <ul className="divide-y divide-line">
        {chamados.map((c) => (
          <li key={c.id}>
            <Link
              to={`/chamados/${c.id}`}
              className="flex items-center gap-3 px-5 py-3 text-sm transition hover:bg-surface-muted/70"
            >
              <span className="shrink-0 text-xs tabular-nums text-subtle">#{c.id}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-ink-strong">{c.titulo}</span>
                <span className="block truncate text-xs text-muted">
                  {categoriaLabel[c.categoria]} · {tempoRelativo(c.criadoEm)}
                </span>
              </span>
              <PrioridadeBadge
                prioridade={c.prioridade}
                sugestao={c.classificacao?.prioridadeSugerida}
              />
            </Link>
          </li>
        ))}
        {total === 0 && <li className="px-5 py-4 text-sm text-muted">{vazio}</li>}
      </ul>
    </section>
  );
}

// Linha clicável de uma distribuição: rótulo, quantidade e barra proporcional.
function Barra({
  rotulo,
  valor,
  maximo,
  onClick,
}: {
  rotulo: ReactNode;
  valor: number;
  maximo: number;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="group w-full rounded-lg px-2 py-1.5 text-left transition hover:bg-surface-muted"
    >
      <span className="mb-1.5 flex items-center justify-between gap-3 text-sm">
        <span className="text-ink">{rotulo}</span>
        <span className="font-semibold tabular-nums text-ink-strong">{valor}</span>
      </span>
      <span className="block h-1.5 rounded-full bg-surface-muted group-hover:bg-line">
        <span
          className="block h-1.5 rounded-full bg-brand-500"
          style={{ width: `${(valor / maximo) * 100}%` }}
        />
      </span>
    </button>
  );
}

export function Dashboard() {
  const { usuario } = useAuth();
  const { nomeUsuario } = useDiretorio();
  const navigate = useNavigate();
  const [filtroStatus, setFiltroStatus] = useState('');
  const [filtroPrioridade, setFiltroPrioridade] = useState('');
  const podeVerTriagem = usuario ? pode(usuario.role, 'triar') : false;

  const resumoConsulta = useResumoChamados();
  const tabela = useChamados({
    limite: 8,
    ordem: 'desc',
    status: filtroStatus ? (filtroStatus as Status) : undefined,
    prioridade: filtroPrioridade
      ? (filtroPrioridade as Prioridade)
      : undefined,
  });
  const filaConsulta = useChamados(
    { status: 'AGUARDANDO_APROVACAO', ordem: 'asc', limite: 5 },
    { enabled: podeVerTriagem },
  );

  const indicacoesConsulta = useChamados(
    { status: 'AGUARDANDO_ACEITE', ordem: 'asc', limite: 5 },
    { enabled: usuario?.role === 'PRESTADOR' },
  );

  const dados = resumoConsulta.data ?? {
    total: 0,
    abertos: 0,
    concluidos: 0,
    triagem: 0,
    porStatus: {} as Record<string, number>,
    porCategoria: {} as Record<string, number>,
    porPrioridadeAtiva: {} as Record<Prioridade, number>,
    criticasPendentes: 0,
  };
  const listaChamados = tabela.data?.chamados ?? [];
  const totalFiltrado = tabela.data?.paginacao.total ?? 0;
  const filaTriagem = filaConsulta.data?.chamados ?? [];
  const semEspecialidade = usuario ? prestadorSemEspecialidade(usuario) : false;
  const isPending = resumoConsulta.isPending || tabela.isPending;
  const error = resumoConsulta.error ?? tabela.error;

  if (!usuario) return null;

  if (isPending) {
    return (
      <Carregando texto="Carregando indicadores…" />
    );
  }

  if (error) {
    return (
      <div className="card flex flex-col items-center gap-2 py-12 text-center">
        <p className="text-red-500">
          {mensagemDeErro(error, 'Não foi possível carregar os chamados.')}
        </p>
        <button
          onClick={() => {
            void resumoConsulta.refetch();
            void tabela.refetch();
            if (podeVerTriagem) void filaConsulta.refetch();
          }}
          className="btn-secondary"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  const cards = [
    {
      label: 'Total de Chamados Abertos',
      valor: dados.abertos,
      icon: TrayIcon,
      cor: 'text-brand-600 dark:text-brand-400',
    },
    {
      label: 'Chamados Fechados / Concluídos',
      valor: dados.concluidos,
      icon: CheckCircleIcon,
      cor: 'text-emerald-600 dark:text-emerald-400',
    },
    ...(podeVerTriagem
      ? [
          {
            label: 'Aguardando Triagem / Aprovação',
            valor: dados.triagem,
            icon: ClockIcon,
            cor: 'text-amber-600 dark:text-amber-400',
          },
        ]
      : []),
    {
      label: 'Críticas Pendentes',
      valor: dados.criticasPendentes,
      icon: WarningIcon,
      cor: 'text-red-600 dark:text-red-400',
    },
  ];

  // Só oferece filtro/linha de status que o perfil realmente enxerga
  const statusDoPerfil = statuses.filter((s) =>
    statusVisiveisPorRole[usuario.role].includes(s),
  );

  const comStatus = statusDoPerfil.filter((s) => (dados.porStatus[s] ?? 0) > 0);
  const comPrioridade = prioridades.filter((p) => (dados.porPrioridadeAtiva[p] ?? 0) > 0);
  const categorias = Object.entries(dados.porCategoria).filter(([, total]) => total > 0);
  const maxStatus = Math.max(1, ...comStatus.map((s) => dados.porStatus[s] ?? 0));
  const maxPrioridade = Math.max(1, ...comPrioridade.map((p) => dados.porPrioridadeAtiva[p] ?? 0));
  const maxCategoria = Math.max(1, ...categorias.map(([, total]) => total));
  const indicacoes = indicacoesConsulta.data?.chamados ?? [];

  const escopoLabel = (() => {
    if (usuario.role === 'CONDOMINO') {
      return 'Exibindo apenas os chamados abertos por você.';
    }
    if (usuario.role === 'PRESTADOR') {
      return 'Exibindo os chamados em aberto e os atribuídos a você.';
    }
    return 'Visão geral de todos os chamados.';
  })();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="page-title">Dashboard Geral</h1>
        <p className="mt-1 text-sm text-muted">
          {usuario.nome} ({roleLabel[usuario.role]}) · {escopoLabel}
        </p>
      </div>

      {semEspecialidade && (
        <div className="card border-amber-200 bg-amber-50 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          Sua especialidade não está definida. Você vê todos os chamados em
          aberto, mas sem o atalho por especialidade — fale com o administrador
          para defini-la.
        </div>
      )}

      {podeVerTriagem && (
        <Pendencias
          id="titulo-fila-triagem"
          titulo="Fila de Triagem do Síndico"
          total={dados.triagem}
          legenda="aguardando aprovação · mais antigos primeiro"
          verTodos="/chamados?status=AGUARDANDO_APROVACAO"
          chamados={filaTriagem.slice(0, 5)}
          vazio="Nenhum chamado aguardando aprovação."
        />
      )}
      {usuario.role === 'PRESTADOR' && (
        <Pendencias
          id="titulo-indicacoes"
          titulo="Esperando sua resposta"
          total={indicacoesConsulta.data?.paginacao.total ?? 0}
          legenda="indicação(ões) para aceitar ou recusar"
          verTodos="/chamados?status=AGUARDANDO_ACEITE"
          chamados={indicacoes}
          vazio="Nenhuma indicação pendente. Você está em dia."
        />
      )}

      <div className={`grid grid-cols-2 gap-3 ${cards.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="card !p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-medium leading-snug text-muted">{card.label}</div>
                <Icon weight="duotone" className={`h-5 w-5 shrink-0 ${card.cor}`} aria-hidden="true" />
              </div>
              <div className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-ink-strong">
                {card.valor}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section aria-label="Chamados por status" className="card">
          <h2 className="card-title mb-2">Chamados por status</h2>
          {comStatus.map((s) => (
            <Barra
              key={s}
              rotulo={
                <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${statusColor[s]}`}>
                  {statusLabel[s]}
                </span>
              }
              valor={dados.porStatus[s] ?? 0}
              maximo={maxStatus}
              onClick={() => navigate(`/chamados?status=${encodeURIComponent(s)}`)}
            />
          ))}
          {comStatus.length === 0 && <p className="text-sm text-muted">Nenhum chamado ainda.</p>}
        </section>

        <section aria-label="Chamados por prioridade (ativos)" className="card">
          <h2 className="card-title mb-2">Prioridade (ativos)</h2>
          {comPrioridade.map((p) => (
            <Barra
              key={p}
              rotulo={
                <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${prioridadeColor[p]}`}>
                  {prioridadeLabel[p]}
                </span>
              }
              valor={dados.porPrioridadeAtiva[p] ?? 0}
              maximo={maxPrioridade}
              onClick={() => navigate(`/chamados?prioridade=${encodeURIComponent(p)}`)}
            />
          ))}
          {comPrioridade.length === 0 && <p className="text-sm text-muted">Nada pendente.</p>}
        </section>

        <section aria-label="Por categoria" className="card">
          <h2 className="card-title mb-2">Por categoria</h2>
          {categorias.map(([cat, total]) => (
            <Barra
              key={cat}
              rotulo={categoriaLabel[cat as keyof typeof categoriaLabel]}
              valor={total}
              maximo={maxCategoria}
              onClick={() => navigate(`/chamados?categoria=${encodeURIComponent(cat)}`)}
            />
          ))}
          {categorias.length === 0 && <p className="text-sm text-muted">Nenhum chamado ainda.</p>}
        </section>
      </div>

      {/* Lista e Filtro de Chamados */}
      <div className="card !p-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
          <div>
            <h2 className="card-title">
              Lista e Filtro de Chamados
            </h2>
            <p className="text-xs text-muted">
              {totalFiltrado} de {dados.total} chamados
            </p>
          </div>
          <Link to="/chamados" className="btn-secondary">
            Ver todos
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-2 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-3">
          <select
            className="input"
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value)}
            aria-label="Filtrar por status"
          >
            <option value="">Status: todos</option>
            {statusDoPerfil.map((s) => (
              <option key={s} value={s}>
                {statusLabel[s]}
              </option>
            ))}
          </select>
          <select
            className="input"
            value={filtroPrioridade}
            onChange={(e) => setFiltroPrioridade(e.target.value)}
            aria-label="Filtrar por prioridade"
          >
            <option value="">Prioridade: todas</option>
            {prioridades.map((p) => (
              <option key={p} value={p}>
                {prioridadeLabel[p]}
              </option>
            ))}
          </select>
          {(filtroStatus || filtroPrioridade) && (
            <button
              onClick={() => {
                setFiltroStatus('');
                setFiltroPrioridade('');
              }}
              className="btn-secondary"
            >
              Limpar filtros
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="tabela-responsiva w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-surface-muted/60 text-[11px] uppercase tracking-[0.08em] text-muted">
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Título</th>
                <th className="px-4 py-3">Condômino</th>
                <th className="px-4 py-3">Categoria</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Prioridade</th>
                <th className="px-4 py-3">Data</th>
              </tr>
            </thead>
            <tbody>
              {listaChamados.map((c) => (
                <tr
                  key={c.id}
                  className="border-b border-line transition hover:bg-surface-muted"
                >
                  <td data-label="ID" className="px-4 py-3 font-bold text-muted">
                    #{c.id}
                  </td>
                  <td data-label="Título" className="max-w-[220px] px-4 py-3">
                    <Link
                      to={`/chamados/${c.id}`}
                      className="font-medium text-ink-strong hover:text-brand-600 hover:underline dark:hover:text-brand-400"
                    >
                      {c.titulo}
                    </Link>
                  </td>
                  <td data-label="Condômino" className="px-4 py-3 text-muted">
                    {nomeUsuario(c.criadoPorId)}
                  </td>
                  <td data-label="Categoria" className="px-4 py-3 text-muted">
                    {categoriaLabel[c.categoria]}
                  </td>
                  <td data-label="Status" className="px-4 py-3">
                    <StatusBadge status={c.status} />
                  </td>
                  <td data-label="Prioridade" className="px-4 py-3">
                    <PrioridadeBadge prioridade={c.prioridade} sugestao={c.classificacao?.prioridadeSugerida} />
                  </td>
                  <td data-label="Data" className="whitespace-nowrap px-4 py-3 text-xs text-muted">
                    {formatarData(c.criadoEm)}
                  </td>
                </tr>
              ))}
              {listaChamados.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-4">
                    <EmptyState
                      icon={TrayIcon}
                      titulo="Nenhum chamado por aqui"
                      descricao={
                        filtroStatus || filtroPrioridade
                          ? 'Nenhum chamado corresponde aos filtros aplicados.'
                          : 'Quando houver chamados que você possa acompanhar, eles aparecem aqui.'
                      }
                      acao={
                        filtroStatus || filtroPrioridade ? (
                          <button
                            onClick={() => {
                              setFiltroStatus('');
                              setFiltroPrioridade('');
                            }}
                            className="btn-secondary"
                          >
                            Limpar filtros
                          </button>
                        ) : undefined
                      }
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
