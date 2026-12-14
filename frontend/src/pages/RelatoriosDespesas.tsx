import { Link } from 'react-router-dom';
import {
  ChartBarIcon,
  FileTextIcon,
  ReceiptIcon,
  TrendUpIcon,
  UsersIcon,
} from '../components/icones';
import { useAuth } from '../context/AuthContext';
import { useRelatorioDespesas } from '../hooks/useRelatorios';
import { useDiretorio } from '../hooks/useUsuarios';
import { pode } from '../rbac';
import { categoriaDespesaLabel, dataLocalIso, formatarData, formatarMoeda, statusDespesaLabel } from '../helpers';
import { EmptyState } from '../components/EmptyState';
import { useState } from 'react';

export function RelatoriosDespesas() {
  const { usuario } = useAuth();
  const { usuarios } = useDiretorio();
  const [filtros, setFiltros] = useState({
    de: '',
    ate: '',
    status: '',
    categoria: '',
    registradoPorId: '',
    temDocumento: '',
  });
  const { data, isPending, error, refetch } = useRelatorioDespesas(filtros);
  const hoje = dataLocalIso();

  if (!usuario || !pode(usuario.role, 'relatorios')) {
    return (
      <div className="card py-12 text-center text-muted">
        Apenas o síndico e o administrador podem acessar relatórios.
      </div>
    );
  }

  const resumo = data?.resumo || {
    totalCentavos: 0,
    aprovadoCentavos: 0,
    pendenteCentavos: 0,
    rejeitadoCentavos: 0,
    quantidade: 0,
    aprovadas: 0,
    comDocumento: 0,
    pctComDocumento: 0,
  };
  const despesas = data?.despesas || [];
  const porCategoria = data?.porCategoria || {};
  const porRegistrante = data?.porRegistrante || {};
  const registrantes = [...(usuarios || [])].sort((a, b) => a.nome.localeCompare(b.nome));

  const cards = [
    { label: 'Total', valor: formatarMoeda(resumo.totalCentavos), icon: ReceiptIcon, cor: 'ring-1 ring-inset bg-brand-50 text-brand-600 ring-brand-100 dark:bg-brand-500/10 dark:text-brand-400 dark:ring-brand-500/25' },
    { label: 'Aprovado', valor: formatarMoeda(resumo.aprovadoCentavos), icon: TrendUpIcon, cor: 'ring-1 ring-inset bg-emerald-50 text-emerald-600 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/25' },
    { label: 'Pendente', valor: formatarMoeda(resumo.pendenteCentavos), icon: FileTextIcon, cor: 'ring-1 ring-inset bg-amber-50 text-amber-600 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-500/25' },
    { label: 'Com documento fiscal', valor: `${resumo.comDocumento}/${resumo.aprovadas} (${resumo.pctComDocumento}%)`, icon: ChartBarIcon, cor: 'ring-1 ring-inset bg-blue-50 text-blue-600 ring-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:ring-blue-500/25' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Relatório de Despesas</h1>
        <p className="text-sm text-muted">Consolidado por chamado, registrante, categoria e tipo de documento</p>
      </div>

      <div className="card">
        <h2 className="mb-3 font-semibold text-ink">Filtros</h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {/* Campo de data não exibe placeholder: o rótulo fica visível acima. O "de"
              não passa do "até" (nem de hoje) e o "até" não fica antes do "de". */}
          <label className="text-xs font-semibold text-muted">
            Período: de
            <input type="date" className="input mt-1" value={filtros.de} max={filtros.ate || hoje} onChange={(e) => setFiltros((f) => ({ ...f, de: e.target.value }))} />
          </label>
          <label className="text-xs font-semibold text-muted">
            Período: até
            <input type="date" className="input mt-1" value={filtros.ate} min={filtros.de || undefined} max={hoje} onChange={(e) => setFiltros((f) => ({ ...f, ate: e.target.value }))} />
          </label>
          <select className="input" value={filtros.status} onChange={(e) => setFiltros((f) => ({ ...f, status: e.target.value }))}>
            <option value="">Status: todos</option>
            <option value="PENDENTE">Pendente</option>
            <option value="APROVADA">Aprovada</option>
            <option value="REJEITADA">Rejeitada</option>
          </select>
          <select className="input" value={filtros.categoria} onChange={(e) => setFiltros((f) => ({ ...f, categoria: e.target.value }))}>
            <option value="">Categoria: todas</option>
            <option value="MATERIAL">Material</option>
            <option value="MAO_DE_OBRA">Mão de obra</option>
            <option value="SERVICO_TERCEIRO">Serviço terceiro</option>
            <option value="DESLOCAMENTO">Deslocamento</option>
            <option value="OUTROS">Outros</option>
          </select>
          <select className="input" value={filtros.registradoPorId} onChange={(e) => setFiltros((f) => ({ ...f, registradoPorId: e.target.value }))}>
            <option value="">Registrado por: todos</option>
            {registrantes.map((t) => (
              <option key={t.id} value={t.id}>{t.nome}</option>
            ))}
          </select>
          <select className="input" value={filtros.temDocumento} onChange={(e) => setFiltros((f) => ({ ...f, temDocumento: e.target.value }))}>
            <option value="">Documento fiscal: todos</option>
            <option value="sim">Com documento classificado</option>
            <option value="nao">Sem documento classificado</option>
          </select>
        </div>
        <div className="mt-2 flex gap-2">
          <button onClick={() => refetch()} className="btn-primary !px-2 !py-1 text-xs">Aplicar</button>
          <button onClick={() => setFiltros({ de: '', ate: '', status: '', categoria: '', registradoPorId: '', temDocumento: '' })} className="btn-secondary !px-2 !py-1 text-xs">Limpar</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="card !p-4">
              <div className={`mb-2 inline-flex rounded-lg p-2 ${card.cor}`}>
                <Icon weight="duotone" className="h-5 w-5" />
              </div>
              <div className="text-lg font-bold text-ink-strong">{card.valor}</div>
              <div className="mt-1 text-xs text-muted">{card.label}</div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-3 font-semibold text-ink">Por categoria</h2>
          <div className="space-y-2">
            {Object.entries(porCategoria).length === 0 ? (
              <p className="text-sm text-muted">Sem dados</p>
            ) : (
              Object.entries(porCategoria).map(([cat, val]) => (
                <div key={cat} className="flex items-center justify-between rounded-lg bg-surface-muted px-3 py-2">
                  <span className="text-sm text-muted">{categoriaDespesaLabel[cat as keyof typeof categoriaDespesaLabel] || cat}</span>
                  <span className="text-sm font-semibold">{formatarMoeda(val as number)}</span>
                </div>
              ))
            )}
          </div>
        </div>
        <div className="card">
          <h2 className="mb-3 font-semibold text-ink">Por registrante</h2>
          <div className="space-y-2">
            {Object.entries(porRegistrante).length === 0 ? (
              <p className="text-sm text-muted">Sem dados</p>
            ) : (
              Object.entries(porRegistrante).map(([tid, val]) => {
                const u = usuarios?.find((x) => String(x.id) === tid);
                return (
                  <div key={tid} className="flex items-center justify-between rounded-lg bg-surface-muted px-3 py-2">
                    <span className="flex items-center gap-2 text-sm text-muted"><UsersIcon className="h-4 w-4" /> {u?.nome || `Usuário #${tid}`}</span>
                    <span className="text-sm font-semibold">{formatarMoeda(val as number)}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <div className="card !p-0 overflow-hidden">
        <div className="border-b border-line p-4">
          <h2 className="font-semibold text-ink">Despesas detalhadas</h2>
          <p className="text-xs text-muted">{despesas.length} registro(s)</p>
        </div>
        {isPending ? (
          <div className="p-6 text-center text-muted">Carregando...</div>
        ) : error ? (
          <div className="p-6 text-center text-red-500 dark:text-red-400">Erro ao carregar relatório</div>
        ) : despesas.length === 0 ? (
          <div className="p-6">
            <EmptyState icon={ReceiptIcon} titulo="Nenhuma despesa" descricao="Ajuste os filtros para ver resultados." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabela-responsiva w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-muted text-xs uppercase tracking-wide text-muted">
                  <th className="px-4 py-3">Data</th>
                  <th className="px-4 py-3">Chamado</th>
                  <th className="px-4 py-3">Registrado por</th>
                  <th className="px-4 py-3">Categoria</th>
                  <th className="px-4 py-3">Fornecedor</th>
                  <th className="px-4 py-3">Valor</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Docs</th>
                </tr>
              </thead>
              <tbody>
                {despesas.map((d) => {
                  const u = usuarios?.find((x) => x.id === d.registradoPorId);
                  const docs = d.anexos?.filter((a) => a.tipoDocumentoFiscal).map((a) => a.tipoDocumentoFiscal).join(', ');
                  return (
                    <tr key={d.id} className="border-b border-line hover:bg-surface-muted">
                      <td data-label="Data" className="px-4 py-3 text-xs text-muted">{formatarData(d.criadoEm)}</td>
                      <td data-label="Chamado" className="px-4 py-3">
                        <Link to={`/chamados/${d.chamadoId}`} className="text-brand-700 hover:underline dark:text-brand-300">
                          #{d.chamadoNumero} {d.chamadoTitulo?.substring(0, 40)}
                        </Link>
                      </td>
                      <td data-label="Registrado por" className="px-4 py-3 text-muted">{u?.nome || '-'}</td>
                      <td data-label="Categoria" className="px-4 py-3 text-muted">{categoriaDespesaLabel[d.categoria] || d.categoria}</td>
                      <td data-label="Fornecedor" className="px-4 py-3 text-muted">{d.fornecedor || '-'}</td>
                      <td data-label="Valor" className="px-4 py-3 font-semibold">{formatarMoeda(d.valorCentavos)}</td>
                      <td data-label="Status" className="px-4 py-3 text-xs">{statusDespesaLabel[d.status]}</td>
                      <td data-label="Docs" className="px-4 py-3 text-xs text-muted">{docs || (d.anexos?.length ? 'Anexo(s)' : 'Sem classif.')}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
