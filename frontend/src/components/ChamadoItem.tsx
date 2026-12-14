import { Link } from 'react-router-dom';
import { categoriaLabel, tempoRelativo } from '../helpers';
import type { Chamado } from '../types';
import { PrioridadeBadge, StatusBadge } from './Badge';

interface Props {
  chamado: Chamado;
  nomeUsuario: (id: number) => string;
}

function textoLocal({ predio, andar, sala }: Chamado['local']): string {
  return [predio, andar, sala].filter(Boolean).join(' · ');
}

// Visão em cartões: um por chamado, com descrição e envolvidos.
export function ChamadoCard({ chamado: c, nomeUsuario }: Props) {
  return (
    <Link
      to={`/chamados/${c.id}`}
      className="card flex flex-col !p-4 transition duration-150 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-pop"
    >
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium tabular-nums text-subtle">#{c.id}</span>
        <span className="ml-auto text-xs text-muted">{tempoRelativo(c.criadoEm)}</span>
      </div>
      <h3 className="mt-1 truncate font-semibold text-ink-strong">{c.titulo}</h3>
      <p className="mt-1 line-clamp-2 text-sm text-muted">{c.descricao}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <StatusBadge status={c.status} />
        <PrioridadeBadge
          prioridade={c.prioridade}
          sugestao={c.classificacao?.prioridadeSugerida}
        />
      </div>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 border-t border-line pt-3 text-xs text-muted">
        <span>{categoriaLabel[c.categoria]}</span>
        <span>{textoLocal(c.local)}</span>
        <span>Condômino: {nomeUsuario(c.criadoPorId)}</span>
        {c.prestadorId && <span>Prestador: {nomeUsuario(c.prestadorId)}</span>}
      </div>
    </Link>
  );
}

const COLUNAS =
  'sm:grid sm:grid-cols-[3rem_minmax(0,1fr)_13rem_7rem] sm:items-center sm:gap-3 xl:grid-cols-[3rem_minmax(0,1fr)_7rem_13rem_7rem_6rem]';

export function ChamadoCabecalho() {
  return (
    <div
      aria-hidden="true"
      className={`hidden border-b border-line bg-surface-muted/60 px-4 py-2 text-[11px] font-medium uppercase tracking-[0.08em] text-muted ${COLUNAS}`}
    >
      <span>ID</span>
      <span>Título</span>
      <span className="hidden xl:block">Categoria</span>
      <span>Status</span>
      <span>Prioridade</span>
      <span className="hidden xl:block">Aberto</span>
    </div>
  );
}

// Visão em lista: uma linha de tabela por chamado. No celular o título ocupa a
// linha inteira e os selos descem.
export function ChamadoLinha({ chamado: c }: Pick<Props, 'chamado'>) {
  return (
    <Link
      to={`/chamados/${c.id}`}
      className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 text-sm transition hover:bg-surface-muted/70 ${COLUNAS}`}
    >
      <span className="text-xs font-medium tabular-nums text-subtle">#{c.id}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-ink-strong">{c.titulo}</span>
        <span className="block truncate text-xs text-muted">{textoLocal(c.local)}</span>
      </span>
      <span className="hidden truncate text-xs text-muted xl:block">
        {categoriaLabel[c.categoria]}
      </span>
      <span className="flex min-w-0">
        <StatusBadge status={c.status} />
      </span>
      <span className="flex">
        <PrioridadeBadge
          prioridade={c.prioridade}
          sugestao={c.classificacao?.prioridadeSugerida}
        />
      </span>
      <span className="hidden text-xs text-muted xl:block">
        {tempoRelativo(c.criadoEm)}
      </span>
    </Link>
  );
}
