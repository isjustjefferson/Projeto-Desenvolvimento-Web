import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowLeftIcon,
  BriefcaseIcon,
  CheckCircleIcon,
  CircleNotchIcon,
  FileTextIcon,
  HammerIcon,
  LockIcon,
  PlayIcon,
  PlusIcon,
  ReceiptIcon,
  SparkleIcon,
  TrashIcon,
} from '../components/icones';
import { useAuth } from '../context/AuthContext';
import {
  useAprovarChamado,
  useAprovarCandidatura,
  useCandidatarChamado,
  useCandidaturas,
  useAprovarDespesa,
  useChamado,
  useConcluirChamado,
  useCorrigirValorOcr,
  useCriarDespesa,
  useDespesas,
  useIniciarChamado,
  useRecusarChamado,
  useResponderAtribuicao,
  useRejeitarDespesa,
  useRemoverDespesa,
} from '../hooks/useChamados';
import {
  useAprovarOrcamento,
  useCriarOrcamento,
  useOrcamentos,
  useRejeitarOrcamento,
} from '../hooks/useOrcamentos';
import { useDiretorio } from '../hooks/useUsuarios';
import { ApiError, mensagemDeErro } from '../api/client';
import { obterConteudoAnexo, type CriarDespesaInput } from '../api/despesas';
import {
  categoriaDespesaLabel,
  categoriaLabel,
  formatarData,
  formatarMoeda,
  prepararSugestaoClassificacao,
  prioridadeLabel,
  statusDespesaColor,
  statusDespesaLabel,
  statusLabel,
  statusOrcamentoColor,
  statusOrcamentoLabel,
  tipoAnexoLabel,
  tipoDocumentoFiscalLabel,
} from '../helpers';
import { PrioridadeBadge, StatusBadge } from '../components/Badge';
import { Carregando } from '../components/Carregando';
import { EtapaFluxo } from '../components/EtapaFluxo';
import { ehGestao } from '../rbac';
import { AnaliseOcrAnexo } from '../components/AnaliseOcrAnexo';
import { CampoMoeda } from '../components/CampoMoeda';
import { FormularioDespesa } from '../components/FormularioDespesa';
import { Modal } from '../components/Modal';
import type { Prioridade } from '../types';

const prioridades: Prioridade[] = ['BAIXA', 'MEDIA', 'ALTA', 'CRITICA'];

interface AnexoArquivo {
  nomeArquivo: string;
  mimeType: string;
  conteudo?: string;
}

interface CorrecaoOcrAlvo {
  despesaId: number;
  anexoId: number;
  nomeArquivo: string;
  valorLido?: number;
  valorAtual: number;
}

function criarUrlAnexo(anexo: AnexoArquivo): string | null {
  if (!anexo.conteudo) return null;
  const virgula = anexo.conteudo.indexOf(',');
  const base64 =
    virgula >= 0 ? anexo.conteudo.slice(virgula + 1) : anexo.conteudo;
  const meta = virgula >= 0 ? anexo.conteudo.slice(0, virgula) : '';
  const mimeInformado = meta.match(/^data:([^;,]+)/)?.[1] ?? anexo.mimeType;
  const mime = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg'].includes(mimeInformado)
    ? mimeInformado
    : 'application/octet-stream';

  try {
    const binario = atob(base64);
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i += 1) {
      bytes[i] = binario.charCodeAt(i);
    }
    return URL.createObjectURL(new Blob([bytes], { type: mime }));
  } catch {
    return null;
  }
}

async function abrirAnexo(chamadoId: number, despesaId: number, anexoId: number) {
  const janela = window.open('about:blank', '_blank');
  if (!janela) {
    toast.error('Permita janelas pop-up ou baixe o anexo.');
    return;
  }
  janela.opener = null;
  try {
    const url = criarUrlAnexo(await obterConteudoAnexo(chamadoId, despesaId, anexoId));
    if (!url) throw new Error('Anexo inválido.');
    janela.location.replace(url);
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (erro) {
    janela.close();
    toast.error(mensagemDeErro(erro, 'Não foi possível abrir o anexo.'));
  }
}

async function baixarAnexo(chamadoId: number, despesaId: number, anexoId: number) {
  try {
    const anexo = await obterConteudoAnexo(chamadoId, despesaId, anexoId);
    const url = criarUrlAnexo(anexo);
    if (!url) throw new Error('Anexo inválido.');
    const link = document.createElement('a');
    link.href = url;
    link.download = anexo.nomeArquivo;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (erro) {
    toast.error(mensagemDeErro(erro, 'Não foi possível baixar o anexo.'));
  }
}

function ChamadoNaoEncontrado() {
  return (
    <div className="card py-12 text-center text-muted">
      Chamado não encontrado.{' '}
      <Link to="/chamados" className="text-brand-600">
        Voltar
      </Link>
    </div>
  );
}

export function ChamadoDetalhe() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { usuario } = useAuth();
  const chamadoQuery = useChamado(id ? Number(id) : undefined);
  const candidaturasQuery = useCandidaturas(
    id && Number.isFinite(Number(id)) ? Number(id) : 0,
    ehGestao(usuario?.role) || usuario?.role === 'PRESTADOR',
  );
  const aprovarChamado = useAprovarChamado();
  const aprovarCandidatura = useAprovarCandidatura();
  const candidatarChamado = useCandidatarChamado();
  const recusarChamado = useRecusarChamado();
  const responderAtribuicao = useResponderAtribuicao();
  const iniciarChamado = useIniciarChamado();
  const concluirChamado = useConcluirChamado();
  const criarDespesa = useCriarDespesa();
  const corrigirValorOcr = useCorrigirValorOcr();
  // const anexarDespesa = useAnexarDespesa();
  // const removerAnexoDespesa = useRemoverAnexoDespesa();
  const removerDespesa = useRemoverDespesa();
  const aprovarDespesa = useAprovarDespesa();
  const rejeitarDespesa = useRejeitarDespesa();
  const criarOrcamento = useCriarOrcamento();
  const aprovarOrcamento = useAprovarOrcamento();
  const rejeitarOrcamento = useRejeitarOrcamento();
  const { prestadores, nomeUsuario } = useDiretorio();
  const orcamentosQuery = useOrcamentos(id ? Number(id) : undefined, {
    enabled:
      usuario !== null &&
      usuario.role !== 'CONDOMINO' &&
      (usuario.role !== 'PRESTADOR' ||
        chamadoQuery.data?.prestadorId === usuario.id),
  });
  const despesasQuery = useDespesas(id ? Number(id) : undefined, {
    enabled:
      usuario !== null &&
      usuario.role !== 'CONDOMINO' &&
      (usuario.role !== 'PRESTADOR' ||
        chamadoQuery.data?.prestadorId === usuario.id),
  });

  const [modalAprovar, setModalAprovar] = useState(false);
  const [modalConcluir, setModalConcluir] = useState(false);
  const [modalRecusar, setModalRecusar] = useState(false);
  const [modalDespesa, setModalDespesa] = useState(false);
  const [modalRejeitar, setModalRejeitar] = useState(false);
  const [modalOrcamento, setModalOrcamento] = useState(false);
  const [modalRejeitarOrcamento, setModalRejeitarOrcamento] = useState(false);
  const [modalIniciarSemOrcamento, setModalIniciarSemOrcamento] = useState(false);
  const [modalCorrigirOcr, setModalCorrigirOcr] = useState(false);
  const [correcaoOcr, setCorrecaoOcr] = useState<CorrecaoOcrAlvo | null>(null);
  const [valorCorrecaoOcr, setValorCorrecaoOcr] = useState(0);
  const [prioridadeSel, setPrioridadeSel] = useState<Prioridade>('MEDIA');
  const [prestadorSel, setPrestadorSel] = useState('');
  const [solDesc, setSolDesc] = useState('');
  const [solMat, setSolMat] = useState('');
  const [erroAcao, setErroAcao] = useState('');
  const [despesaRejeitarId, setDespesaRejeitarId] = useState<number | null>(null);
  const [motivoRejeicao, setMotivoRejeicao] = useState('');
  const [orcamentoDescricao, setOrcamentoDescricao] = useState('');
  const [orcamentoValor, setOrcamentoValor] = useState(0);
  const [orcamentoRejeitarId, setOrcamentoRejeitarId] = useState<number | null>(null);
  const [motivoRejeicaoOrcamento, setMotivoRejeicaoOrcamento] = useState('');
  const [motivoRecusa, setMotivoRecusa] = useState('');

  // id não numérico não vira requisição: já cai direto em "não encontrado"
  const alvoId = id ? Number(id) : undefined;
  const chamado = chamadoQuery.data;
  const naoEncontrado =
    chamadoQuery.isError &&
    chamadoQuery.error instanceof ApiError &&
    chamadoQuery.error.status === 404;

  if (alvoId === undefined) return <ChamadoNaoEncontrado />;

  if (chamadoQuery.isPending) {
    return (
      <Carregando texto="Carregando chamado…" />
    );
  }

  if (naoEncontrado) return <ChamadoNaoEncontrado />;

  if (chamadoQuery.isError) {
    return (
      <div className="card flex flex-col items-center gap-2 py-12 text-center">
        <p className="text-red-500">
          {mensagemDeErro(
            chamadoQuery.error,
            'Não foi possível carregar o chamado. Verifique sua conexão.',
          )}
        </p>
        <div className="flex gap-2">
          <button onClick={() => void chamadoQuery.refetch()} className="btn-secondary">
            Tentar novamente
          </button>
          <Link to="/chamados" className="btn-secondary">
            Voltar
          </Link>
        </div>
      </div>
    );
  }

  if (!usuario || !chamado) return <ChamadoNaoEncontrado />;

  const c = chamado;
  const sugestao = c.classificacao
    ? prepararSugestaoClassificacao(c.classificacao)
    : undefined;

  const podeVer =
    ehGestao(usuario.role) ||
    (usuario.role === 'CONDOMINO' && chamado.criadoPorId === usuario.id) ||
    (usuario.role === 'PRESTADOR' &&
      (chamado.prestadorId === usuario.id ||
        (chamado.status === 'REVISADO' && !chamado.prestadorId)));

  const podeAprovar =
    ehGestao(usuario.role) &&
    chamado.status === 'AGUARDANDO_APROVACAO';
  const podeRecusar =
    ehGestao(usuario.role) &&
    chamado.status === 'AGUARDANDO_APROVACAO';
  const podeCandidatar =
    usuario.role === 'PRESTADOR' &&
    chamado.status === 'REVISADO' &&
    !chamado.prestadorId;
  const podeResponderIndicacao =
    usuario.role === 'PRESTADOR' &&
    chamado.prestadorId === usuario.id &&
    chamado.status === 'AGUARDANDO_ACEITE';
  const podeIniciar =
    (ehGestao(usuario.role) || usuario.role === 'PRESTADOR') &&
    chamado.status === 'REVISADO' &&
    Boolean(chamado.prestadorId) &&
    (ehGestao(usuario.role) || chamado.prestadorId === usuario.id);
  const podeConcluir =
    usuario.role === 'PRESTADOR' &&
    chamado.status === 'EM_ANDAMENTO' &&
    chamado.prestadorId === usuario.id;

  const podeGerenciarDespesas =
    ehGestao(usuario.role) ||
    (usuario.role === 'PRESTADOR' && chamado.prestadorId === usuario.id);

  const podeAprovarDespesas = ehGestao(usuario.role);

  const podeEnviarOrcamento =
    usuario.role === 'PRESTADOR' && chamado.prestadorId === usuario.id;
  const podeGerenciarOrcamentos =
    ehGestao(usuario.role) ||
    podeEnviarOrcamento;
  const podeDecidirOrcamentos = ehGestao(usuario.role);
  const orcamentos = orcamentosQuery.data?.orcamentos ?? [];
  const orcamentosPendentes = orcamentos.filter((o) => o.status === 'PENDENTE').length;

  const despesas = despesasQuery.data?.despesas ?? [];
  const resumo = despesasQuery.data?.resumoFinanceiro ?? {
    totalCentavos: 0,
    aprovadoCentavos: 0,
    pendenteCentavos: 0,
    rejeitadoCentavos: 0,
  };

  function abrirAprovacao() {
    setPrioridadeSel(c.classificacao?.prioridadeSugerida ?? 'MEDIA');
    setModalAprovar(true);
  }

  async function candidatar() {
    if (candidatarChamado.isPending) return;
    try {
      await candidatarChamado.mutateAsync(c.id);
      toast.success('Sua candidatura foi enviada ao síndico.');
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível enviar sua candidatura.'));
    }
  }

  async function selecionarCandidato(prestadorId: number) {
    if (aprovarCandidatura.isPending) return;
    try {
      await aprovarCandidatura.mutateAsync({ chamadoId: c.id, prestadorId });
      toast.success('Prestador selecionado para o chamado.');
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível selecionar o prestador.'));
    }
  }

  async function responderIndicacao(aceitar: boolean) {
    if (responderAtribuicao.isPending) return;
    if (!aceitar && !window.confirm('Recusar a indicação para este chamado?')) return;
    try {
      await responderAtribuicao.mutateAsync({ chamadoId: c.id, aceitar });
      toast.success(aceitar ? 'Indicação aceita.' : 'Indicação recusada.');
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível responder à indicação.'));
    }
  }

  // Ações disparadas de um modal reportam o erro via toast: o banner `erroAcao`
  // fica renderizado fora do modal e estaria escondido atrás do overlay.
  async function aprovar() {
    if (!prestadorSel || aprovarChamado.isPending) return;
    setErroAcao('');
    try {
      await aprovarChamado.mutateAsync({
        id: c.id,
        prioridade: prioridadeSel,
        prestadorId: Number(prestadorSel),
      });
      setModalAprovar(false);
      toast.success('Chamado aprovado e liberado para atendimento.');
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível aprovar.'));
    }
  }

  async function recusar() {
    if (!motivoRecusa.trim() || recusarChamado.isPending) return;
    setErroAcao('');
    try {
      await recusarChamado.mutateAsync({ id: c.id, motivo: motivoRecusa.trim() });
      setModalRecusar(false);
      setMotivoRecusa('');
      toast.success('Chamado recusado.');
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível recusar.'));
    }
  }

  async function iniciar(confirmado = false) {
    if (iniciarChamado.isPending) return;
    setErroAcao('');
    if (!confirmado && !orcamentosQuery.isPending && orcamentos.length === 0) {
      setModalIniciarSemOrcamento(true);
      return;
    }
    try {
      await iniciarChamado.mutateAsync(c.id);
      setModalIniciarSemOrcamento(false);
      toast.success('Chamado em andamento.');
    } catch (err) {
      // O banner fica na própria página, então aqui o erro inline continua visível.
      setErroAcao(mensagemDeErro(err, 'Não foi possível iniciar.'));
    }
  }

  async function concluir() {
    if (!solDesc.trim() || !solMat.trim() || concluirChamado.isPending) return;
    setErroAcao('');
    try {
      await concluirChamado.mutateAsync({
        id: c.id,
        solucao: { descricao: solDesc.trim(), materiais: solMat.trim() },
      });
      setModalConcluir(false);
      setSolDesc('');
      setSolMat('');
      toast.success('Chamado concluído.');
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível concluir.'));
    }
  }

  // O formulário é desmontado ao fechar o modal, então sempre abre em branco
  function abrirNovaDespesa() {
    setErroAcao('');
    setModalDespesa(true);
  }

  async function salvarDespesa(input: CriarDespesaInput) {
    if (criarDespesa.isPending) return;
    setErroAcao('');
    try {
      await criarDespesa.mutateAsync({ chamadoId: c.id, input });
      setModalDespesa(false);
      toast.success('Despesa lançada.');
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível lançar a despesa.'));
    }
  }

  async function aprovarDespesaAcao(despesaId: number) {
    const d = despesas.find((x) => x.id === despesaId);
    if (d && d.anexos.length === 0) {
      const ok = window.confirm(
        'Esta despesa não possui comprovante/anexo. Tem certeza que deseja aprová-la mesmo assim?',
      );
      if (!ok) return;
    } else if (d && d.anexos.length > 0 && d.categoria === 'SERVICO_TERCEIRO') {
      const temFiscal = d.anexos.some((a) => a.tipoDocumentoFiscal === 'NFE' || a.tipoDocumentoFiscal === 'NFSE');
      if (!temFiscal) {
        const ok = window.confirm(
          'Para despesa de SERVIÇO TERCEIRO, recomenda-se anexar NFe ou NFS-e. Tem certeza que deseja aprová-la mesmo assim?',
        );
        if (!ok) return;
      }
    }
    try {
      await aprovarDespesa.mutateAsync({ chamadoId: c.id, despesaId });
      toast.success('Despesa aprovada.');
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível aprovar.'));
    }
  }

  function abrirRejeitar(despesaId: number) {
    setDespesaRejeitarId(despesaId);
    setMotivoRejeicao('');
    setModalRejeitar(true);
  }

  async function rejeitarDespesaAcao() {
    if (!despesaRejeitarId || !motivoRejeicao.trim() || rejeitarDespesa.isPending) return;
    try {
      await rejeitarDespesa.mutateAsync({
        chamadoId: c.id,
        despesaId: despesaRejeitarId,
        motivo: motivoRejeicao.trim(),
      });
      setModalRejeitar(false);
      toast.success('Despesa rejeitada.');
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível rejeitar.'));
    }
  }

  function abrirCorrigirOcr(
    despesaId: number,
    anexo: { id: number; nomeArquivo: string; valorTotalCentavos?: number | null },
    valorAtual: number,
  ) {
    const valorLido = anexo.valorTotalCentavos ?? undefined;
    setCorrecaoOcr({
      despesaId,
      anexoId: anexo.id,
      nomeArquivo: anexo.nomeArquivo,
      valorLido,
      valorAtual,
    });
    setValorCorrecaoOcr(valorLido ?? valorAtual);
    setModalCorrigirOcr(true);
  }

  async function salvarCorrecaoOcr() {
    if (!correcaoOcr || !valorCorrecaoOcr || corrigirValorOcr.isPending) return;
    try {
      await corrigirValorOcr.mutateAsync({
        chamadoId: c.id,
        despesaId: correcaoOcr.despesaId,
        anexoId: correcaoOcr.anexoId,
        input: { valorCentavos: valorCorrecaoOcr },
      });
      setModalCorrigirOcr(false);
      setCorrecaoOcr(null);
      toast.success('Valor da nota corrigido.');
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível corrigir o valor.'));
    }
  }

  function abrirNovoOrcamento() {
    setErroAcao('');
    setOrcamentoDescricao('');
    setOrcamentoValor(0);
    setModalOrcamento(true);
  }

  async function salvarOrcamento() {
    if (!orcamentoDescricao.trim() || criarOrcamento.isPending) return;
    setErroAcao('');
    try {
      await criarOrcamento.mutateAsync({
        chamadoId: c.id,
        input: {
          descricao: orcamentoDescricao.trim(),
          valorCentavos: orcamentoValor,
        },
      });
      setModalOrcamento(false);
      setOrcamentoDescricao('');
      setOrcamentoValor(0);
      toast.success('Orçamento enviado.');
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível enviar o orçamento.'));
    }
  }

  async function aprovarOrcamentoAcao(orcamentoId: number) {
    try {
      await aprovarOrcamento.mutateAsync({ chamadoId: c.id, orcamentoId });
      toast.success('Orçamento aprovado.');
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível aprovar o orçamento.'));
    }
  }

  function abrirRejeitarOrcamento(orcamentoId: number) {
    setOrcamentoRejeitarId(orcamentoId);
    setMotivoRejeicaoOrcamento('');
    setModalRejeitarOrcamento(true);
  }

  async function rejeitarOrcamentoAcao() {
    if (
      !orcamentoRejeitarId ||
      !motivoRejeicaoOrcamento.trim() ||
      rejeitarOrcamento.isPending
    ) {
      return;
    }
    try {
      await rejeitarOrcamento.mutateAsync({
        chamadoId: c.id,
        orcamentoId: orcamentoRejeitarId,
        motivo: motivoRejeicaoOrcamento.trim(),
      });
      setModalRejeitarOrcamento(false);
      toast.success('Orçamento rejeitado.');
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível rejeitar o orçamento.'));
    }
  }

  async function removerDespesaAcao(despesaId: number) {
    if (!confirm('Remover esta despesa?')) return;
    try {
      await removerDespesa.mutateAsync({ chamadoId: c.id, despesaId });
      toast.success('Despesa removida.');
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível remover.'));
    }
  }

  if (!podeVer) {
    return (
      <div className="card flex flex-col items-center gap-2 py-12 text-center">
        <LockIcon className="h-8 w-8 text-muted" />
        <p className="text-muted">
          Você não tem permissão para visualizar este chamado.
        </p>
        <Link to="/chamados" className="btn-secondary">
          Voltar
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <button
        onClick={() => navigate('/chamados')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-ink-strong"
      >
        <ArrowLeftIcon className="h-4 w-4" /> Voltar
      </button>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium tabular-nums text-subtle">#{chamado.id}</span>
        <h1 className="page-title mr-1">{chamado.titulo}</h1>
        <StatusBadge status={chamado.status} />
        <PrioridadeBadge
          prioridade={chamado.prioridade}
          sugestao={chamado.classificacao?.prioridadeSugerida}
        />
      </div>

      {/* No celular o painel (etapa e ações) vem antes do conteúdo. */}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <aside className="space-y-4 lg:sticky lg:top-20 lg:order-2">
          <div className="card">
            <h2 className="card-title mb-3">Andamento</h2>
            <EtapaFluxo status={chamado.status} />

            {erroAcao && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                {erroAcao}
              </div>
            )}

            {chamado.status !== 'CONCLUIDO' && chamado.status !== 'RECUSADO' && chamado.status !== 'RECUSADO_PELO_PRESTADOR' && (
              <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4 empty:hidden">
                {podeCandidatar && (
                  <button
                    onClick={() => void candidatar()}
                    className="btn-primary"
                    disabled={candidatarChamado.isPending || candidaturasQuery.data?.some((x) => x.prestadorId === usuario.id)}
                  >
                    <BriefcaseIcon className="h-4 w-4" />
                    {candidaturasQuery.data?.some((x) => x.prestadorId === usuario.id)
                      ? 'Candidatura enviada'
                      : candidatarChamado.isPending
                        ? 'Enviando candidatura…'
                        : 'Quero atender este chamado'}
                  </button>
                )}
                {podeResponderIndicacao && (
                  <>
                    <button
                      onClick={() => void responderIndicacao(true)}
                      className="btn-primary"
                      disabled={responderAtribuicao.isPending}
                    >
                      <CheckCircleIcon className="h-4 w-4" /> Aceitar indicação
                    </button>
                    <button
                      onClick={() => void responderIndicacao(false)}
                      className="btn-danger"
                      disabled={responderAtribuicao.isPending}
                    >
                      Recusar indicação
                    </button>
                  </>
                )}
                {podeAprovar && (
                  <button onClick={abrirAprovacao} className="btn-primary">
                    <BriefcaseIcon className="h-4 w-4" /> Aprovar e Liberar Chamado
                  </button>
                )}
                {podeRecusar && (
                  <button
                    onClick={() => {
                      setMotivoRecusa('');
                      setModalRecusar(true);
                    }}
                    className="btn-danger"
                  >
                    Recusar chamado
                  </button>
                )}
                {podeIniciar && (
                  <>
                    <button
                      onClick={() => void iniciar()}
                      className="btn-primary"
                      disabled={iniciarChamado.isPending || orcamentosPendentes > 0}
                      title={
                        orcamentosPendentes > 0
                          ? podeDecidirOrcamentos
                            ? 'Aprove ou rejeite os orçamentos pendentes antes de iniciar.'
                            : 'Aguardando aprovação do síndico.'
                          : undefined
                      }
                    >
                      <PlayIcon className="h-4 w-4" />{' '}
                      {iniciarChamado.isPending ? 'Iniciando…' : 'Iniciar atendimento'}
                    </button>
                    {orcamentos.length === 0 && (
                      <span className="text-center text-xs text-amber-700 dark:text-amber-300">
                        Sem orçamento enviado
                      </span>
                    )}
                  </>
                )}
                {podeConcluir && (
                  <button onClick={() => setModalConcluir(true)} className="btn-secondary">
                    <HammerIcon className="h-4 w-4" /> Concluir chamado
                  </button>
                )}
              </div>
            )}
          </div>

          <dl className="card space-y-3 text-sm">
            {[
              ['Categoria', categoriaLabel[chamado.categoria]],
              [
                'Local',
                [chamado.local.predio, chamado.local.andar, chamado.local.sala]
                  .filter(Boolean)
                  .join(' · '),
              ],
              ['Condômino', nomeUsuario(chamado.criadoPorId)],
              [
                'Prestador',
                chamado.prestadorId ? nomeUsuario(chamado.prestadorId) : 'Não atribuído',
              ],
              ['Aberto', formatarData(chamado.criadoEm)],
              ['Atualizado', formatarData(chamado.atualizadoEm)],
            ].map(([rotulo, valor]) => (
              <div key={rotulo} className="flex justify-between gap-4">
                <dt className="shrink-0 text-muted">{rotulo}</dt>
                <dd className="text-right font-medium text-ink-strong">{valor}</dd>
              </div>
            ))}
          </dl>
        </aside>

        <div className="min-w-0 space-y-4">
          <div className="card">
            <h2 className="card-title">Descrição</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm text-ink">
              {chamado.descricao}
            </p>

            {chamado.foto && (
              <div className="mt-4">
                <img
                  src={chamado.foto.startsWith('data:') ? chamado.foto : `data:image/jpeg;base64,${chamado.foto}`}
                  alt="Foto do chamado"
                  className="max-h-72 w-full rounded-lg border border-line object-cover"
                />
              </div>
            )}
            {chamado.classificacao && sugestao && (
              <div className="mt-4 rounded-lg border border-brand-100 bg-brand-50 p-3 dark:border-brand-500/30 dark:bg-brand-500/10">
                <div className="flex flex-wrap items-center gap-2">
                  <SparkleIcon className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                  <span className="text-sm font-semibold text-brand-700 dark:text-brand-300">
                    {chamado.classificacao.origem === 'IA'
                      ? 'Gerado por IA'
                      : chamado.classificacao.origem === 'REGRAS'
                        ? 'Sugestão por regras'
                        : 'Sugestão automática'}
                  </span>
                  <PrioridadeBadge
                    prioridade={chamado.classificacao.prioridadeSugerida}
                  />
                  <span className="text-xs text-muted">
                    {chamado.classificacao.pontuacao}/100
                  </span>
                  {typeof chamado.classificacao.confianca === 'number' && (
                    <span className="text-xs text-muted">
                      confiança {Math.round(chamado.classificacao.confianca * 100)}%
                    </span>
                  )}
                </div>
                {sugestao.motivos.length > 0 && (
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {sugestao.motivos.map((motivo) => (
                      <li
                        key={motivo}
                        className="rounded bg-surface px-2 py-0.5 text-[11px] text-muted ring-1 ring-line"
                      >
                        {motivo}
                      </li>
                    ))}
                  </ul>
                )}
                {sugestao.justificativa && (
                  <p className="mt-2 text-xs text-muted">
                    {sugestao.justificativa}
                  </p>
                )}
                <p className="mt-2 text-[11px] text-muted">
                  Sugestão do sistema. A prioridade final é definida pelo síndico na
                  aprovação.
                </p>
              </div>
            )}

            {!chamado.classificacao && (
              <div
                className="mt-4 rounded-lg border border-brand-100 bg-brand-50 p-3 dark:border-brand-500/30 dark:bg-brand-500/10"
                aria-live="polite"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <SparkleIcon className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                  <span className="text-sm font-semibold text-brand-700 dark:text-brand-300">
                    Calculando criticidade…
                  </span>
                  <CircleNotchIcon className="h-4 w-4 animate-spin text-brand-600 dark:text-brand-400" />
                </div>
                <p className="mt-2 text-xs text-muted">
                  O chamado já foi criado. A sugestão aparece automaticamente em
                  instantes.
                </p>
              </div>
            )}
            {chamado.solucao && (
              <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
                <h2 className="flex items-center gap-1 text-sm font-semibold">
                  <CheckCircleIcon className="h-4 w-4" /> Solução aplicada
                </h2>
                <p className="mt-1 text-sm">{chamado.solucao.descricao}</p>
                <p className="mt-2 text-xs font-medium">
                  Materiais: {chamado.solucao.materiais}
                </p>
              </div>
            )}
            {ehGestao(usuario.role) &&
              chamado.status === 'REVISADO' &&
              !chamado.prestadorId && (
                <section className="mt-4 rounded-xl border border-brand-100 bg-brand-50/60 p-4 dark:border-brand-500/30 dark:bg-brand-500/10">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-semibold text-ink-strong">Prestadores interessados</h2>
                      <p className="text-sm text-muted">
                        Selecione quem ficará responsável pelo atendimento.
                      </p>
                    </div>
                    <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-brand-700 dark:text-brand-300">
                      {candidaturasQuery.data?.length ?? 0} candidatura(s)
                    </span>
                  </div>
                  {candidaturasQuery.isPending ? (
                    <p className="mt-3 text-sm text-muted">Carregando candidaturas…</p>
                  ) : candidaturasQuery.isError ? (
                    <p className="mt-3 text-sm text-red-600 dark:text-red-400">
                      {mensagemDeErro(candidaturasQuery.error, 'Não foi possível carregar as candidaturas.')}
                    </p>
                  ) : candidaturasQuery.data?.length ? (
                    <ul className="mt-3 space-y-2">
                      {candidaturasQuery.data.map((candidatura) => (
                        <li key={candidatura.prestadorId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface p-3">
                          <div>
                            <div className="font-medium text-ink">
                              {nomeUsuario(candidatura.prestadorId)}
                            </div>
                            <div className="text-xs text-muted">
                              Candidatou-se em {formatarData(candidatura.criadoEm)}
                            </div>
                          </div>
                          <button
                            className="btn-primary"
                            onClick={() => void selecionarCandidato(candidatura.prestadorId)}
                            disabled={aprovarCandidatura.isPending}
                          >
                            <CheckCircleIcon className="h-4 w-4" /> Selecionar prestador
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 text-sm text-muted">Ainda não há prestadores interessados.</p>
                  )}
                </section>
              )}

            {usuario.role === 'PRESTADOR' && chamado.status === 'AGUARDANDO_ACEITE' && (
              <div className="mt-4 rounded-lg border border-violet-100 bg-violet-50 p-3 text-sm text-violet-900 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300">
                O síndico indicou você para este chamado. Aceite ou recuse a indicação.
              </div>
            )}
          </div>

          {podeGerenciarOrcamentos && (
            <div className="card">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="card-title flex items-center gap-2">
                  <BriefcaseIcon className="h-4 w-4" /> Orçamentos
                </h2>
                {podeEnviarOrcamento && c.status === 'REVISADO' && (
                  <button onClick={abrirNovoOrcamento} className="btn-secondary !px-2 !py-1 text-xs">
                    <PlusIcon className="h-3 w-3" /> Enviar orçamento
                  </button>
                )}
              </div>
              {podeDecidirOrcamentos && orcamentosPendentes > 0 && (
                <div className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                  {orcamentosPendentes} orçamento(s) pendente(s). Aprove ou rejeite antes de iniciar o atendimento.
                </div>
              )}
              {orcamentosQuery.isPending ? (
                <p className="text-sm text-muted">Carregando orçamentos…</p>
              ) : orcamentos.length === 0 ? (
                <p className="text-sm text-muted">Nenhum orçamento enviado.</p>
              ) : (
                <div className="space-y-2">
                  {orcamentos.map((o) => (
                    <div key={o.id} className="rounded-lg border border-line p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-ink">{o.descricao}</span>
                            <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${statusOrcamentoColor[o.status]}`}>
                              {statusOrcamentoLabel[o.status]}
                            </span>
                          </div>
                          <div className="text-xs text-muted">
                            {nomeUsuario(o.prestadorId)} · {formatarData(o.criadoEm)}
                            {o.aprovadoPorId ? ` · Decidido por ${nomeUsuario(o.aprovadoPorId)}` : ''}
                          </div>
                        </div>
                        <div className="font-semibold">{formatarMoeda(o.valorCentavos)}</div>
                      </div>
                      {o.motivoRejeicao && (
                        <div className="mt-2 rounded bg-red-50 px-2 py-1 text-xs text-red-700 dark:bg-red-500/10 dark:text-red-300">
                          Motivo: {o.motivoRejeicao}
                        </div>
                      )}
                      {podeDecidirOrcamentos && o.status === 'PENDENTE' && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button onClick={() => void aprovarOrcamentoAcao(o.id)} className="btn-primary !px-2 !py-1 text-xs" disabled={aprovarOrcamento.isPending}>
                            Aprovar
                          </button>
                          <button onClick={() => abrirRejeitarOrcamento(o.id)} className="btn-secondary !px-2 !py-1 text-xs">
                            Rejeitar
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="card">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="card-title flex items-center gap-2">
                <ReceiptIcon className="h-4 w-4" /> Custos e notas fiscais
              </h2>
              {podeGerenciarDespesas && chamado.status === 'EM_ANDAMENTO' && (
                <button onClick={abrirNovaDespesa} className="btn-secondary !px-2 !py-1 text-xs">
                  <PlusIcon className="h-3 w-3" /> Adicionar despesa
                </button>
              )}
            </div>
            <div className="mb-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
              <div className="rounded-lg bg-surface-muted p-2">
                <div className="text-xs text-muted">Total</div>
                <div className="font-semibold">{formatarMoeda(resumo.totalCentavos)}</div>
              </div>
              <div className="rounded-lg bg-emerald-50 p-2 dark:bg-emerald-500/10">
                <div className="text-xs text-muted">Aprovado</div>
                <div className="font-semibold text-emerald-700 dark:text-emerald-300">{formatarMoeda(resumo.aprovadoCentavos)}</div>
              </div>
              <div className="rounded-lg bg-amber-50 p-2 dark:bg-amber-500/10">
                <div className="text-xs text-muted">Pendente</div>
                <div className="font-semibold text-amber-700 dark:text-amber-300">{formatarMoeda(resumo.pendenteCentavos)}</div>
              </div>
              <div className="rounded-lg bg-red-50 p-2 dark:bg-red-500/10">
                <div className="text-xs text-muted">Rejeitado</div>
                <div className="font-semibold text-red-700 dark:text-red-300">{formatarMoeda(resumo.rejeitadoCentavos)}</div>
              </div>
            </div>
            {usuario.role === 'CONDOMINO' ? (
              <p className="text-xs text-muted">Apenas o total aprovado é exibido.</p>
            ) : despesas.length === 0 ? (
              <p className="text-sm text-muted">Nenhuma despesa lançada.</p>
            ) : (
              <div className="space-y-2">
                {despesas.map((d) => (
                  <div key={d.id} className="rounded-lg border border-line p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-ink">{d.descricao}</span>
                          <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${statusDespesaColor[d.status]}`}>
                            {statusDespesaLabel[d.status]}
                          </span>
                        </div>
                        <div className="text-xs text-muted">
                          {categoriaDespesaLabel[d.categoria]}
                          {d.fornecedor ? ` · ${d.fornecedor}` : ''}
                          {d.numeroNota ? ` · NF ${d.numeroNota}` : ''}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold">{formatarMoeda(d.valorCentavos)}</div>
                        <div className="text-xs text-muted">{d.anexos.length} anexo(s)</div>
                      </div>
                    </div>
                    {d.motivoRejeicao && (
                      <div className="mt-2 rounded bg-red-50 px-2 py-1 text-xs text-red-700 dark:bg-red-500/10 dark:text-red-300">
                        Motivo: {d.motivoRejeicao}
                      </div>
                    )}
                    {d.anexos.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {d.anexos.map((a) => (
                          <div key={a.id} className="flex flex-wrap items-center gap-2 rounded bg-surface-muted px-2 py-1 text-xs text-muted">
                            <FileTextIcon className="h-3 w-3 shrink-0" />
                            <span className="min-w-0 flex-1 truncate">
                              {a.tipoDocumentoFiscal ? tipoDocumentoFiscalLabel[a.tipoDocumentoFiscal as keyof typeof tipoDocumentoFiscalLabel] : tipoAnexoLabel[a.tipo]} · {a.nomeArquivo}
                            </span>
                            {a.valorTotalCentavos != null && (
                              <span
                                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                  a.valorTotalCentavos === d.valorCentavos
                                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300'
                                    : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300'
                                }`}
                              >
                                OCR {formatarMoeda(a.valorTotalCentavos)}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => void abrirAnexo(c.id, d.id, a.id)}
                              className="font-medium text-brand-700 hover:underline"
                            >
                              Visualizar
                            </button>
                            <button
                              type="button"
                              onClick={() => void baixarAnexo(c.id, d.id, a.id)}
                              className="font-medium text-brand-700 hover:underline"
                            >
                              Baixar
                            </button>
                            {podeGerenciarDespesas && d.status === 'PENDENTE' && (
                              <button
                                type="button"
                                onClick={() => abrirCorrigirOcr(d.id, a, d.valorCentavos)}
                                className="font-medium text-brand-700 hover:underline"
                              >
                                Corrigir valor
                              </button>
                            )}
                            {podeGerenciarDespesas && ['image/jpeg', 'image/jpg', 'image/png'].includes(a.mimeType) && (
                              <AnaliseOcrAnexo chamadoId={c.id} despesaId={d.id} anexoId={a.id} />
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="mt-2 flex flex-wrap gap-2">
                      {podeAprovarDespesas && d.status === 'PENDENTE' && (
                        <>
                          <button onClick={() => void aprovarDespesaAcao(d.id)} className="btn-primary !px-2 !py-1 text-xs" disabled={aprovarDespesa.isPending}>
                            Aprovar
                          </button>
                          <button onClick={() => abrirRejeitar(d.id)} className="btn-secondary !px-2 !py-1 text-xs">
                            Rejeitar
                          </button>
                        </>
                      )}
                      {podeGerenciarDespesas && d.status === 'PENDENTE' && (
                        <button onClick={() => void removerDespesaAcao(d.id)} className="btn-secondary !px-2 !py-1 text-xs text-red-600 dark:text-red-400" disabled={removerDespesa.isPending}>
                          <TrashIcon className="h-3 w-3" /> Remover
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <h2 className="card-title mb-3">Histórico</h2>
            <div className="space-y-3">
              {chamado.historico.map((h) => (
                <div key={h.id} className="flex items-start gap-3">
                  <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-500" />
                  <div className="text-sm">
                    <span className="font-medium text-ink">
                      {nomeUsuario(h.usuarioId)}
                    </span>
                    <span className="text-muted">
                      {h.de
                        ? ` alterou de ${statusLabel[h.de]} para ${statusLabel[h.para]}`
                        : ' abriu o chamado'}
                    </span>
                    {h.observacao && (
                      <div className="mt-0.5 text-xs italic text-muted">
                        {h.observacao}
                      </div>
                    )}
                    <div className="text-xs text-muted">
                      {formatarData(h.dataHora)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <Modal open={modalAprovar} onClose={() => setModalAprovar(false)} title="Aprovar chamado">
        <div className="space-y-4">
          <div>
            <label className="label">Prioridade</label>
            <div className="grid grid-cols-4 gap-2">
              {prioridades.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPrioridadeSel(p)}
                  className={`rounded-lg border px-2 py-2 text-xs font-semibold transition ${
                    prioridadeSel === p
                      ? 'border-brand-500 bg-brand-500 text-white'
                      : 'border-line text-muted hover:bg-surface-muted'
                  }`}
                >
                  {prioridadeLabel[p]}
                </button>
              ))}
            </div>
            {c.classificacao && (
              <p className="mt-2 text-xs text-muted">
                Sugestão automática:{' '}
                {prioridadeLabel[c.classificacao.prioridadeSugerida]} (
                {c.classificacao.pontuacao}/100).
              </p>
            )}
          </div>
          <div>
            <label className="label">Atribuir ao prestador</label>
            <select
              className="input"
              value={prestadorSel}
              onChange={(e) => setPrestadorSel(e.target.value)}
            >
              <option value="">Selecione o prestador</option>
              {prestadores.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                  {t.especialidade ? ` (${t.especialidade})` : ''}
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={() => void aprovar()}
            className="btn-primary w-full"
            disabled={!prestadorSel || aprovarChamado.isPending}
          >
            {aprovarChamado.isPending ? 'Aprovando…' : 'Aprovar e atribuir'}
          </button>
        </div>
      </Modal>

      <Modal open={modalConcluir} onClose={() => setModalConcluir(false)} title="Concluir chamado">
        <div className="space-y-4">
          <div>
            <label className="label">Solução aplicada</label>
            <textarea
              className="input min-h-[90px]"
              value={solDesc}
              onChange={(e) => setSolDesc(e.target.value)}
              maxLength={2000}
              placeholder="Descreva como o problema foi resolvido"
              required
            />
          </div>
          <div>
            <label className="label">Materiais utilizados</label>
            <input
              className="input"
              value={solMat}
              onChange={(e) => setSolMat(e.target.value)}
              placeholder="Ex: 1 tomada, fita isolante"
              required
            />
          </div>
          <button
            onClick={() => void concluir()}
            className="btn-primary w-full"
            disabled={
              !solDesc.trim() || !solMat.trim() || concluirChamado.isPending
            }
          >
            {concluirChamado.isPending ? 'Concluindo…' : 'Concluir'}
          </button>
        </div>
      </Modal>

      <Modal open={modalRecusar} onClose={() => setModalRecusar(false)} title="Recusar chamado">
        <div className="space-y-3">
          <div>
            <label className="label">Motivo da recusa</label>
            <textarea
              className="input min-h-[80px]"
              value={motivoRecusa}
              onChange={(e) => setMotivoRecusa(e.target.value)}
              maxLength={500}
              placeholder="Informe o motivo da recusa"
            />
          </div>
          <button
            onClick={() => void recusar()}
            className="btn w-full bg-red-600 text-white hover:bg-red-700"
            disabled={!motivoRecusa.trim() || recusarChamado.isPending}
          >
            {recusarChamado.isPending ? 'Recusando…' : 'Recusar'}
          </button>
        </div>
      </Modal>

      <Modal open={modalDespesa} onClose={() => setModalDespesa(false)} title="Adicionar despesa">
        <FormularioDespesa
          key={c.id}
          chamadoId={c.id}
          salvando={criarDespesa.isPending}
          onSalvar={salvarDespesa}
        />
      </Modal>

      <Modal open={modalCorrigirOcr} onClose={() => setModalCorrigirOcr(false)} title="Corrigir valor da nota">
        <div className="space-y-4">
          {correcaoOcr && (
            <p className="text-xs text-muted">
              {correcaoOcr.nomeArquivo}
              {correcaoOcr.valorLido !== undefined && <> · Valor lido: {formatarMoeda(correcaoOcr.valorLido)}</>}
            </p>
          )}
          <div>
            <label className="label">Valor da nota</label>
            <CampoMoeda className="input" value={valorCorrecaoOcr} onChange={setValorCorrecaoOcr} />
          </div>
          <button
            onClick={() => void salvarCorrecaoOcr()}
            className="btn-primary w-full"
            disabled={!valorCorrecaoOcr || corrigirValorOcr.isPending}
          >
            {corrigirValorOcr.isPending ? 'Salvando…' : 'Salvar correção'}
          </button>
        </div>
      </Modal>

      <Modal open={modalOrcamento} onClose={() => setModalOrcamento(false)} title="Enviar orçamento">
        <div className="space-y-4">
          <div>
            <label className="label">Descrição</label>
            <textarea
              className="input min-h-[80px]"
              value={orcamentoDescricao}
              onChange={(e) => setOrcamentoDescricao(e.target.value)}
              maxLength={500}
              placeholder="Ex.: Troca de tomada e mão de obra"
            />
          </div>
          <div>
            <label className="label">Valor</label>
            <CampoMoeda className="input" value={orcamentoValor} onChange={setOrcamentoValor} />
          </div>
          <button
            onClick={() => void salvarOrcamento()}
            className="btn-primary w-full"
            disabled={!orcamentoDescricao.trim() || criarOrcamento.isPending}
          >
            {criarOrcamento.isPending ? 'Enviando…' : 'Enviar orçamento'}
          </button>
        </div>
      </Modal>

      <Modal open={modalIniciarSemOrcamento} onClose={() => setModalIniciarSemOrcamento(false)} title="Iniciar sem orçamento?">
        <div className="space-y-4">
          <p className="text-sm text-muted">
            O prestador ainda não enviou um orçamento para este chamado. Iniciar
            agora pode gerar cobrança sem aprovação prévia.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setModalIniciarSemOrcamento(false)}
              className="btn-secondary flex-1"
            >
              Voltar
            </button>
            <button
              onClick={() => void iniciar(true)}
              className="btn-primary flex-1"
              disabled={iniciarChamado.isPending}
            >
              {iniciarChamado.isPending ? 'Iniciando…' : 'Iniciar mesmo assim'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={modalRejeitarOrcamento} onClose={() => setModalRejeitarOrcamento(false)} title="Rejeitar orçamento">
        <div className="space-y-3">
          <div>
            <label className="label">Motivo</label>
            <textarea
              className="input min-h-[80px]"
              value={motivoRejeicaoOrcamento}
              onChange={(e) => setMotivoRejeicaoOrcamento(e.target.value)}
              maxLength={500}
              placeholder="Informe o motivo da rejeição"
            />
          </div>
          <button
            onClick={() => void rejeitarOrcamentoAcao()}
            className="btn-primary w-full"
            disabled={!motivoRejeicaoOrcamento.trim() || rejeitarOrcamento.isPending}
          >
            {rejeitarOrcamento.isPending ? 'Rejeitando…' : 'Rejeitar'}
          </button>
        </div>
      </Modal>

      <Modal open={modalRejeitar} onClose={() => setModalRejeitar(false)} title="Rejeitar despesa">
        <div className="space-y-3">
          <div>
            <label className="label">Motivo</label>
            <textarea className="input min-h-[80px]" value={motivoRejeicao} onChange={(e) => setMotivoRejeicao(e.target.value)} maxLength={500} placeholder="Informe o motivo da rejeição" />
          </div>
          <button onClick={() => void rejeitarDespesaAcao()} className="btn-primary w-full" disabled={!motivoRejeicao.trim() || rejeitarDespesa.isPending}>
            {rejeitarDespesa.isPending ? 'Rejeitando…' : 'Rejeitar'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
