// Espelha os tipos do frontend (frontend/src/types.ts) para manter o mesmo
// contrato. A diferença: usuário público NUNCA expõe a senha.

export type Role = 'CONDOMINO' | 'PRESTADOR' | 'SINDICO' | 'ADMINISTRADOR';

export type Status =
  | 'AGUARDANDO_APROVACAO'
  | 'REVISADO'
  | 'AGUARDANDO_ACEITE'
  | 'RECUSADO_PELO_PRESTADOR'
  | 'EM_ANDAMENTO'
  | 'CONCLUIDO'
  | 'RECUSADO';

export type Prioridade = 'BAIXA' | 'MEDIA' | 'ALTA' | 'CRITICA';

export type Categoria =
  | 'ELETRICA'
  | 'HIDRAULICA'
  | 'CLIMATIZACAO'
  | 'MOBILIARIO'
  | 'ESTRUTURAL'
  | 'OUTROS';

export interface Local {
  predio: string;
  andar?: string;
  sala?: string;
}

export interface UsuarioPublico {
  id: number;
  nome: string;
  email: string;
  role: Role;
  condominioId?: number | null;
  localizacao?: string;
  unidade?: string;
  especialidade?: string;
  setor?: string;
  ativo: boolean;
  foto?: string;
  criadoEm?: string;
}

export type StatusSolicitacao = 'PENDENTE' | 'APROVADA' | 'RECUSADA';

export interface Condominio {
  id: number;
  nome: string;
  codigoConvite: string;
  ativo: boolean;
  criadoEm: string;
}

export interface SolicitacaoEntrada {
  id: number;
  usuarioId: number;
  condominioId: number;
  status: StatusSolicitacao;
  papelSolicitado?: Role | null;
  papelAtribuido?: Role | null;
  respondidoPorId?: number | null;
  criadoEm: string;
  respondidoEm?: string | null;
  usuario?: { id: number; nome: string; email: string };
  condominio?: { id: number; nome: string };
}

export type TipoEntrada = 'CONDOMINO' | 'PRESTADOR';

export interface EntrarCondominioInput {
  tipo: TipoEntrada;
  codigoConvite?: string;
  condominioId?: number;
}

export interface NovoCondominioInput {
  nome: string;
  codigoConvite?: string;
}

// Resumo exposto a qualquer usuário autenticado: suficiente para exibir nomes
// e montar a lista de prestadores, sem dados sensíveis (e-mail, setor, etc.).
export interface UsuarioResumo {
  id: number;
  nome: string;
  role: Role;
  especialidade?: string;
  condominioId?: number | null;
}

export interface Solucao {
  descricao: string;
  materiais: string;
}

export interface Historico {
  id: number;
  usuarioId: number;
  de?: Status | null;
  para: Status;
  dataHora: string;
  observacao?: string;
}

export interface CandidaturaChamado {
  prestadorId: number;
  criadoEm: string;
}

export interface Classificacao {
  prioridadeSugerida: Prioridade;
  pontuacao: number;
  motivos: string[];
  origem?: 'REGRAS' | 'IA';
  confianca?: number;
  modelo?: string;
  justificativa?: string;
  fallback?: boolean;
  classificacaoRegras?: {
    prioridadeSugerida: Prioridade;
    pontuacao: number;
    motivos: string[];
  };
}

export type CategoriaDespesa =
  | 'MATERIAL'
  | 'MAO_DE_OBRA'
  | 'SERVICO_TERCEIRO'
  | 'DESLOCAMENTO'
  | 'OUTROS';

export type StatusDespesa = 'PENDENTE' | 'APROVADA' | 'REJEITADA';

export type StatusOrcamento = 'PENDENTE' | 'APROVADO' | 'REJEITADO';

export interface Orcamento {
  id: number;
  chamadoId: number;
  prestadorId: number;
  descricao: string;
  valorCentavos: number;
  status: StatusOrcamento;
  motivoRejeicao?: string;
  aprovadoPorId?: number;
  aprovadoEm?: string;
  criadoEm: string;
  atualizadoEm: string;
}

export type FormaPagamento = 'DINHEIRO' | 'PIX' | 'CARTAO' | 'FATURADO';

export type PagoPor = 'TECNICO' | 'EMPRESA';

export type TipoAnexo = 'NOTA_FISCAL' | 'RECIBO' | 'COMPROVANTE_PAGAMENTO' | 'OUTRO';

export type TipoDocumentoFiscal =
  | 'NFE'
  | 'NFSE'
  | 'NFCE'
  | 'CUPOM_FISCAL'
  | 'RECIBO'
  | 'BOLETO_COMPROVANTE'
  | 'OUTRO';

export interface AnexoDespesa {
  id: number;
  despesaId: number;
  tipo: TipoAnexo;
  tipoDocumentoFiscal?: TipoDocumentoFiscal;
  chaveNFe?: string;
  numero?: string;
  serie?: string;
  valorTotalCentavos?: number;
  textoOcr?: string;
  ocrExtraidoEm?: string;
  nomeArquivo: string;
  mimeType: string;
  tamanhoBytes: number;
  hashSha256?: string;
  conteudo?: string;
  enviadoPorId: number;
  criadoEm: string;
}

export interface Despesa {
  id: number;
  chamadoId: number;
  registradoPorId: number;
  categoria: CategoriaDespesa;
  descricao: string;
  fornecedor?: string;
  cnpj?: string;
  numeroNota?: string;
  serie?: string;
  dataEmissao?: string;
  valorCentavos: number;
  formaPagamento?: FormaPagamento;
  pagoPor?: PagoPor;
  status: StatusDespesa;
  motivoRejeicao?: string;
  aprovadoPorId?: number;
  aprovadoEm?: string;
  criadoEm: string;
  atualizadoEm: string;
  anexos: AnexoDespesa[];
}

export interface ResumoFinanceiro {
  totalCentavos: number;
  aprovadoCentavos: number;
  pendenteCentavos: number;
  rejeitadoCentavos: number;
}

export interface Chamado {
  id: number;
  condominioId?: number | null;
  titulo: string;
  descricao: string;
  categoria: Categoria;
  local: Local;
  status: Status;
  prioridade: Prioridade | null;
  classificacao?: Classificacao | null;
  foto?: string | null;
  criadoPorId: number;
  prestadorId?: number | null;
  criadoEm: string;
  atualizadoEm: string;
  historico: Historico[];
  solucao?: Solucao | null;
  despesas?: Despesa[];
  resumoFinanceiro?: ResumoFinanceiro;
}

export interface PaginacaoChamados {
  pagina: number;
  limite: number;
  total: number;
  totalPaginas: number;
}

export interface ResumoChamados {
  total: number;
  abertos: number;
  concluidos: number;
  triagem: number;
  porStatus: Partial<Record<Status, number>>;
  porCategoria: Partial<Record<Categoria, number>>;
  porPrioridadeAtiva: Record<Prioridade, number>;
  criticasPendentes: number;
}

export interface NovoChamadoInput {
  titulo: string;
  descricao: string;
  categoria: Categoria;
  local: Local;
  foto?: string;
}

export interface SolucaoInput {
  descricao: string;
  materiais: string;
}