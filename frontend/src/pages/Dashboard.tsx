import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Inbox,
  Users,
} from 'lucide-react';
import { useChamados, useResumoChamados } from '../hooks/useChamados';
import { useDiretorio } from '../hooks/useUsuarios';
import { useAuth } from '../context/AuthContext';
import { mensagemDeErro } from '../api/client';
import {
  especialidadeParaCategoria,
  pode,
  statusVisiveisPorRole,
  prestadorSemEspecialidade,
} from '../rbac';
import {
  categoriaLabel,
  formatarData,
  prioridadeLabel,
  prioridadeColor,
  roleLabel,
  statusLabel,
  statusColor,
  tempoRelativo,
} from '../helpers';
import { PrioridadeBadge, StatusBadge } from '../components/Badge';
import { EmptyState } from '../components/EmptyState';
import type { Prioridade, Status } from '../types';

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

const prioridadeIconeCor: Record<Prioridade, string> = {
  CRITICA: 'bg-red-500 text-white',
  ALTA: 'bg-orange-500 text-white',
  MEDIA: 'bg-yellow-400 text-gray-900',
  BAIXA: 'bg-emerald-500 text-white',
};

export function Dashboard() {
  const { usuario } = useAuth();
  const { nomeUsuario } = useDiretorio();
  const navigate = useNavigate();
  const [filtroStatus, setFiltroStatus] = useState('');
  const [filtroPrioridade, setFiltroPrioridade] = useState('');
  const podeVerTriagem = usuario ? pode(usuario.role, 'triar') : false;
  const podeVerOperacao = usuario?.role !== 'ADMINISTRADOR';

  const resumoConsulta = useResumoChamados({ enabled: podeVerOperacao });
  const tabela = useChamados({
    limite: 8,
    ordem: 'desc',
    status: filtroStatus ? (filtroStatus as Status) : undefined,
    prioridade: filtroPrioridade
      ? (filtroPrioridade as Prioridade)
      : undefined,
  }, { enabled: podeVerOperacao });
  const filaConsulta = useChamados(
    { status: 'AGUARDANDO_APROVACAO', ordem: 'asc', limite: 5 },
    { enabled: podeVerTriagem },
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

  if (usuario.role === 'ADMINISTRADOR') {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Área administrativa</h1>
          <p className="text-sm text-gray-500">
            Gerencie os acessos técnicos do sistema.
          </p>
        </div>
        <Link to="/usuarios" className="card flex items-center gap-4 transition hover:border-brand-300">
          <span className="rounded-lg bg-brand-600 p-3 text-white"><Users className="h-5 w-5" /></span>
          <span>
            <strong className="block text-gray-900">Usuários e acessos</strong>
            <span className="text-sm text-gray-500">Consulte contas e gerencie cadastros técnicos.</span>
          </span>
        </Link>
      </div>
    );
  }

  if (isPending) {
    return (
      <div className="card py-12 text-center text-gray-500">
        Carregando indicadores…
      </div>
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
      icon: Inbox,
      cor: 'bg-brand-500 text-white',
    },
    {
      label: 'Chamados Fechados / Concluídos',
      valor: dados.concluidos,
      icon: CheckCircle2,
      cor: 'bg-emerald-500 text-white',
    },
    ...(podeVerTriagem
      ? [
          {
            label: 'Aguardando Triagem / Aprovação',
            valor: dados.triagem,
            icon: Clock,
            cor: 'bg-amber-500 text-white',
          },
        ]
      : []),
    {
      label: 'Críticas Pendentes',
      valor: dados.criticasPendentes,
      icon: AlertTriangle,
      cor: 'bg-red-500 text-white',
    },
  ];

  const maxCategoria = Math.max(1, ...Object.values(dados.porCategoria));

  // Só oferece filtro/linha de status que o perfil realmente enxerga
  const statusDoPerfil = statuses.filter((s) =>
    statusVisiveisPorRole[usuario.role].includes(s),
  );

  const escopoLabel = (() => {
    if (usuario.role === 'CONDOMINO') {
      return 'Exibindo apenas os chamados abertos por você.';
    }
    if (usuario.role === 'PRESTADOR') {
      const cat = especialidadeParaCategoria(usuario.especialidade);
      return cat
        ? `Exibindo os chamados de ${categoriaLabel[cat]} e os atribuídos a você.`
        : 'Exibindo apenas os chamados atribuídos a você.';
    }
    return 'Visão geral de todos os chamados.';
  })();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard Geral</h1>
        <p className="text-sm text-gray-500">
          Painel do sistema · {usuario.nome} ({roleLabel[usuario.role]})
        </p>
        <p className="mt-0.5 text-xs text-gray-400">{escopoLabel}</p>
      </div>

      {semEspecialidade && (
        <div className="card border-amber-200 bg-amber-50 text-sm text-amber-800">
          Sua especialidade não está definida. Você está vendo apenas os chamados
          atribuídos a você — fale com o síndico para definir sua especialidade.
        </div>
      )}

      {/* Indicadores rápidos */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="card !p-4">
              <div className={`mb-2 inline-flex rounded-lg p-2 ${card.cor}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="text-3xl font-bold text-gray-900">
                {card.valor}
              </div>
              <div className="mt-1 text-xs leading-snug text-gray-500">
                {card.label}
              </div>
            </div>
          );
        })}
      </div>

      {/* Chamados por prioridade (ativos) */}
      <div>
        <h2 className="mb-2 font-semibold text-gray-800">
          Chamados por prioridade (ativos)
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {prioridades.map((p) => (
            <button
              key={p}
              onClick={() => navigate(`/chamados?prioridade=${encodeURIComponent(p)}`)}
              className="card !p-4 text-left transition hover:border-brand-300 hover:shadow"
            >
              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex rounded-lg p-2 ${prioridadeIconeCor[p]}`}
                >
                  <AlertTriangle className="h-4 w-4" />
                </span>
                <span className="text-2xl font-bold text-gray-900">
                  {dados.porPrioridadeAtiva[p] ?? 0}
                </span>
              </div>
              <div className="mt-2 text-xs text-gray-500">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${prioridadeColor[p]}`}
                >
                  {prioridadeLabel[p]}
                </span>{' '}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-3 font-semibold text-gray-800">
            Chamados por status
          </h2>
          <div className="space-y-2">
            {statusDoPerfil.map((s) => (
              <button
                key={s}
                onClick={() => navigate(`/chamados?status=${encodeURIComponent(s)}`)}
                className="flex w-full items-center justify-between rounded-lg bg-gray-50 px-3 py-2 text-left transition hover:bg-gray-100"
              >
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusColor[s]}`}
                >
                  {statusLabel[s]}
                </span>
                <span className="text-sm font-bold">
                  {dados.porStatus[s] || 0}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="card">
          <h2 className="mb-3 font-semibold text-gray-800">Por categoria</h2>
          <div className="space-y-3">
            {Object.entries(dados.porCategoria).map(([cat, total]) => (
              <button
                key={cat}
                onClick={() => navigate(`/chamados?categoria=${encodeURIComponent(cat)}`)}
                className="group w-full rounded-lg px-2 py-1 text-left transition hover:bg-brand-50/70"
              >
                <div className="mb-1 flex justify-between text-sm">
                  <span className="text-gray-600 transition group-hover:text-brand-700">
                    {categoriaLabel[cat as keyof typeof categoriaLabel]}
                  </span>
                  <span className="font-semibold">{total}</span>
                </div>
                <div className="h-2 rounded-full bg-gray-100">
                  <div
                    className="h-2 rounded-full bg-brand-500 transition group-hover:brightness-110"
                    style={{ width: `${(total / maxCategoria) * 100}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className={`grid grid-cols-1 gap-6 ${podeVerTriagem ? 'lg:grid-cols-2' : ''}`}>
        {podeVerTriagem && (
          <section aria-labelledby="titulo-fila-triagem" className="card">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex rounded-lg bg-brand-500 p-2 text-white">
                  <Users className="h-5 w-5" />
                </span>
                <div>
                  <h2
                    id="titulo-fila-triagem"
                    className="font-semibold text-gray-800"
                  >
                    Fila de Triagem do Síndico
                  </h2>
                  <p className="text-xs text-gray-500">
                    <span className="font-bold text-gray-900">
                      {dados.triagem}
                    </span>{' '}
                    aguardando aprovação · mais antigos primeiro
                  </p>
                </div>
              </div>
              {dados.triagem > 0 && (
                <Link
                  to="/chamados?status=AGUARDANDO_APROVACAO"
                  className="shrink-0 text-sm font-medium text-brand-700 hover:underline"
                >
                  Ver todos
                </Link>
              )}
            </div>
            <ul className="space-y-2">
              {filaTriagem.slice(0, 5).map((c) => (
                <li key={c.id}>
                  <Link
                    to={`/chamados/${c.id}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-gray-100 px-3 py-2 text-sm transition hover:border-brand-300 hover:bg-gray-100"
                  >
                    <span className="min-w-0 truncate font-medium text-gray-700">
                      #{c.id} {c.titulo}
                    </span>
                    <span className="shrink-0 text-xs text-gray-500">
                      {categoriaLabel[c.categoria]} · {tempoRelativo(c.criadoEm)}
                    </span>
                  </Link>
                </li>
              ))}
              {dados.triagem === 0 && (
                <li className="text-sm text-gray-400">
                  Nenhum chamado aguardando aprovação.
                </li>
              )}
            </ul>
          </section>
        )}

        <div className="card">
          <h2 className="mb-3 font-semibold text-gray-800">
            Últimos chamados
          </h2>
          <p className="flex items-center gap-1 text-xs text-gray-500">
            <Activity className="h-4 w-4" /> Resumo dos chamados mais recentes
          </p>
          <ul className="mt-3 space-y-2">
            {listaChamados.slice(0, 4).map((c) => (
              <li key={c.id}>
                <Link
                  to={`/chamados/${c.id}`}
                  className="flex items-center justify-between rounded-lg border border-gray-100 px-3 py-2 text-sm transition hover:border-brand-300 hover:bg-gray-100"
                >
                  <span className="truncate font-medium text-gray-700">
                    #{c.id} {c.titulo}
                  </span>
                  <span
                    className={`ml-2 shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusColor[c.status]}`}
                  >
                    {statusLabel[c.status]}
                  </span>
                </Link>
              </li>
            ))}
            {listaChamados.length === 0 && (
              <li className="text-sm text-gray-400">
                Nenhum chamado registrado.
              </li>
            )}
          </ul>
        </div>
      </div>

      {/* Lista e Filtro de Chamados */}
      <div className="card !p-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 p-4">
          <div>
            <h2 className="font-semibold text-gray-800">
              Lista e Filtro de Chamados
            </h2>
            <p className="text-xs text-gray-500">
              {totalFiltrado} de {dados.total} chamados
            </p>
          </div>
          <Link to="/chamados" className="btn-secondary">
            Ver todos
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-2 border-b border-gray-200 p-4 sm:grid-cols-2 lg:grid-cols-3">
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
              <tr className="border-b border-gray-100 bg-gray-50 text-xs uppercase tracking-wide text-gray-400">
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
                  className="border-b border-gray-50 transition hover:bg-gray-100"
                >
                  <td data-label="ID" className="px-4 py-3 font-bold text-gray-400">
                    #{c.id}
                  </td>
                  <td data-label="Título" className="max-w-[220px] px-4 py-3">
                    <Link
                      to={`/chamados/${c.id}`}
                      className="font-medium text-brand-700 hover:underline"
                    >
                      {c.titulo}
                    </Link>
                  </td>
                  <td data-label="Condômino" className="px-4 py-3 text-gray-600">
                    {nomeUsuario(c.criadoPorId)}
                  </td>
                  <td data-label="Categoria" className="px-4 py-3 text-gray-600">
                    {categoriaLabel[c.categoria]}
                  </td>
                  <td data-label="Status" className="px-4 py-3">
                    <StatusBadge status={c.status} />
                  </td>
                  <td data-label="Prioridade" className="px-4 py-3">
                    <PrioridadeBadge prioridade={c.prioridade} sugestao={c.classificacao?.prioridadeSugerida} />
                  </td>
                  <td data-label="Data" className="whitespace-nowrap px-4 py-3 text-xs text-gray-500">
                    {formatarData(c.criadoEm)}
                  </td>
                </tr>
              ))}
              {listaChamados.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-4">
                    <EmptyState
                      icon={Inbox}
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
