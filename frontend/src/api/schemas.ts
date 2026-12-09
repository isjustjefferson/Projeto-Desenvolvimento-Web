// Schemas Zod dos payloads da API: fonte única da verdade dos tipos de
// resposta. Espelham backend/src/contrato.ts e foram conferidos contra payloads
// reais capturados da API rodando (src/api/__fixtures__/*.json).
//
// Por quê: o backend é mantido por outra equipe e ainda muda. Sem validação,
// client.ts fazia `res.json() as T` e um campo renomeado quebrava a UI em
// silêncio. Agora resposta fora do contrato lança ApiError(500) e loga os
// issues no console.
//
// Campos opcionais do contrato usam `nullish()` (ausente OU null): o backend em
// memória serializa alguns como null (ex.: prestadorId de chamado recém-criado).
// Campos extras são descartados (padrão do z.object), porque adicionar campo é
// mudança compatível; o que derruba é campo faltando ou com tipo errado.
import { z } from 'zod';

export const ROLE_VALUES = [
  'CONDOMINO',
  'PRESTADOR',
  'SINDICO',
  'ADMINISTRADOR',
] as const;

export const STATUS_VALUES = [
  'AGUARDANDO_APROVACAO',
  'REVISADO',
  'AGUARDANDO_ACEITE',
  'RECUSADO_PELO_PRESTADOR',
  'EM_ANDAMENTO',
  'CONCLUIDO',
  'RECUSADO',
] as const;

export const PRIORIDADE_VALUES = ['BAIXA', 'MEDIA', 'ALTA', 'CRITICA'] as const;

export const CATEGORIA_VALUES = [
  'ELETRICA',
  'HIDRAULICA',
  'CLIMATIZACAO',
  'MOBILIARIO',
  'ESTRUTURAL',
  'OUTROS',
] as const;

export const CATEGORIA_DESPESA_VALUES = [
  'MATERIAL',
  'MAO_DE_OBRA',
  'SERVICO_TERCEIRO',
  'DESLOCAMENTO',
  'OUTROS',
] as const;

export const STATUS_DESPESA_VALUES = ['PENDENTE', 'APROVADA', 'REJEITADA'] as const;

export const STATUS_ORCAMENTO_VALUES = ['PENDENTE', 'APROVADO', 'REJEITADO'] as const;

export const SOLICITACAO_STATUS_VALUES = ['PENDENTE', 'APROVADA', 'RECUSADA'] as const;

export const FORMA_PAGAMENTO_VALUES = ['DINHEIRO', 'PIX', 'CARTAO', 'FATURADO'] as const;

export const PAGO_POR_VALUES = ['TECNICO', 'EMPRESA'] as const;

export const TIPO_ANEXO_VALUES = [
  'NOTA_FISCAL',
  'RECIBO',
  'COMPROVANTE_PAGAMENTO',
  'OUTRO',
] as const;

export const TIPO_DOCUMENTO_FISCAL_VALUES = [
  'NFE',
  'NFSE',
  'NFCE',
  'CUPOM_FISCAL',
  'RECIBO',
  'BOLETO_COMPROVANTE',
  'OUTRO',
] as const;

export const roleSchema = z.enum(ROLE_VALUES);
export const statusSchema = z.enum(STATUS_VALUES);
export const prioridadeSchema = z.enum(PRIORIDADE_VALUES);
export const categoriaSchema = z.enum(CATEGORIA_VALUES);
export const categoriaDespesaSchema = z.enum(CATEGORIA_DESPESA_VALUES);
export const statusDespesaSchema = z.enum(STATUS_DESPESA_VALUES);
export const statusOrcamentoSchema = z.enum(STATUS_ORCAMENTO_VALUES);
export const solicitacaoStatusSchema = z.enum(SOLICITACAO_STATUS_VALUES);
export const formaPagamentoSchema = z.enum(FORMA_PAGAMENTO_VALUES);
export const pagoPorSchema = z.enum(PAGO_POR_VALUES);
export const tipoAnexoSchema = z.enum(TIPO_ANEXO_VALUES);
export const tipoDocumentoFiscalSchema = z.enum(TIPO_DOCUMENTO_FISCAL_VALUES);

const localSchema = z.object({
  predio: z.string(),
  andar: z.string().nullish(),
  sala: z.string().nullish(),
});

const historicoSchema = z.object({
  id: z.number(),
  usuarioId: z.number(),
  de: statusSchema.nullish(),
  para: statusSchema,
  dataHora: z.string(),
  observacao: z.string().nullish(),
});

const solucaoSchema = z.object({
  descricao: z.string(),
  materiais: z.string(),
});

const classificacaoRegrasSchema = z.object({
  prioridadeSugerida: prioridadeSchema,
  pontuacao: z.number(),
  motivos: z.array(z.string()),
});

const classificacaoSchema = z.object({
  prioridadeSugerida: prioridadeSchema,
  pontuacao: z.number(),
  motivos: z.array(z.string()),
  origem: z.enum(['REGRAS', 'IA']).nullish(),
  confianca: z.number().nullish(),
  modelo: z.string().nullish(),
  justificativa: z.string().nullish(),
  fallback: z.boolean().nullish(),
  classificacaoRegras: classificacaoRegrasSchema.nullish(),
});

export const anexoDespesaSchema = z.object({
  id: z.number(),
  despesaId: z.number(),
  tipo: tipoAnexoSchema,
  tipoDocumentoFiscal: tipoDocumentoFiscalSchema.nullish(),
  chaveNFe: z.string().nullish(),
  numero: z.string().nullish(),
  serie: z.string().nullish(),
  valorTotalCentavos: z.number().nullish(),
  textoOcr: z.string().nullish(),
  ocrExtraidoEm: z.string().nullish(),
  nomeArquivo: z.string(),
  mimeType: z.string(),
  tamanhoBytes: z.number(),
  hashSha256: z.string().nullish(),
  conteudo: z.string().optional(),
  enviadoPorId: z.number(),
  criadoEm: z.string(),
});

export const despesaSchema = z.object({
  id: z.number(),
  chamadoId: z.number(),
  registradoPorId: z.number(),
  categoria: categoriaDespesaSchema,
  descricao: z.string(),
  fornecedor: z.string().nullish(),
  cnpj: z.string().nullish(),
  numeroNota: z.string().nullish(),
  serie: z.string().nullish(),
  dataEmissao: z.string().nullish(),
  valorCentavos: z.number(),
  formaPagamento: formaPagamentoSchema.nullish(),
  pagoPor: pagoPorSchema.nullish(),
  status: statusDespesaSchema,
  motivoRejeicao: z.string().nullish(),
  aprovadoPorId: z.number().nullish(),
  aprovadoEm: z.string().nullish(),
  criadoEm: z.string(),
  atualizadoEm: z.string(),
  anexos: z.array(anexoDespesaSchema),
});

export const orcamentoSchema = z.object({
  id: z.number(),
  chamadoId: z.number(),
  prestadorId: z.number(),
  descricao: z.string(),
  valorCentavos: z.number(),
  status: statusOrcamentoSchema,
  motivoRejeicao: z.string().nullish(),
  aprovadoPorId: z.number().nullish(),
  aprovadoEm: z.string().nullish(),
  criadoEm: z.string(),
  atualizadoEm: z.string(),
});

export const resumoFinanceiroSchema = z.object({
  totalCentavos: z.number(),
  aprovadoCentavos: z.number(),
  pendenteCentavos: z.number(),
  rejeitadoCentavos: z.number(),
});

export const chamadoSchema = z.object({
  id: z.number(),
  condominioId: z.number().nullish(),
  titulo: z.string(),
  descricao: z.string(),
  categoria: categoriaSchema,
  local: localSchema,
  status: statusSchema,
  prioridade: prioridadeSchema.nullable(),
  classificacao: classificacaoSchema.nullish(),
  foto: z.string().nullish(),
  criadoPorId: z.number(),
  prestadorId: z.number().nullish(),
  criadoEm: z.string(),
  atualizadoEm: z.string(),
  historico: z.array(historicoSchema),
  solucao: solucaoSchema.nullish(),
  despesas: z.array(despesaSchema).nullish(),
  resumoFinanceiro: resumoFinanceiroSchema.nullish(),
});

export const usuarioSchema = z.object({
  id: z.number(),
  nome: z.string(),
  email: z.string(),
  role: roleSchema,
  condominioId: z.number().nullish(),
  unidade: z.string().nullish(),
  especialidade: z.string().nullish(),
  setor: z.string().nullish(),
  ativo: z.boolean(),
  foto: z.string().nullish(),
  criadoEm: z.string().nullish(),
});

export const usuarioResumoSchema = z.object({
  id: z.number(),
  nome: z.string(),
  role: roleSchema,
  especialidade: z.string().nullish(),
  condominioId: z.number().nullish(),
});

const okLiteral = z.literal(true);

export const respostaOkSchema = z.object({ ok: okLiteral });

export const respostaUsuarioSchema = z.object({
  ok: okLiteral,
  usuario: usuarioSchema,
});

export const respostaUsuariosSchema = z.object({
  ok: okLiteral,
  usuarios: z.array(usuarioSchema),
});

export const respostaResumoSchema = z.object({
  ok: okLiteral,
  usuarios: z.array(usuarioResumoSchema),
});

export const respostaChamadoSchema = z.object({
  ok: okLiteral,
  chamado: chamadoSchema,
});

export const candidaturaSchema = z.object({
  prestadorId: z.number(),
  criadoEm: z.string(),
});

export const respostaCandidaturasSchema = z.object({
  ok: okLiteral,
  candidaturas: z.array(candidaturaSchema),
});

export const paginacaoSchema = z.object({
  pagina: z.number(),
  limite: z.number(),
  total: z.number(),
  totalPaginas: z.number(),
});

export const resumoChamadosSchema = z.object({
  total: z.number(),
  abertos: z.number(),
  concluidos: z.number(),
  triagem: z.number(),
  porStatus: z.record(z.string(), z.number()),
  porCategoria: z.record(z.string(), z.number()),
  porPrioridadeAtiva: z.record(z.string(), z.number()),
  criticasPendentes: z.number(),
});

export const respostaChamadosSchema = z.object({
  ok: okLiteral,
  chamados: z.array(chamadoSchema),
  paginacao: paginacaoSchema,
});

export const respostaResumoChamadosSchema = z.object({
  ok: okLiteral,
  resumo: resumoChamadosSchema,
});

export const respostaDespesaSchema = z.object({
  ok: okLiteral,
  despesa: despesaSchema,
});

export const respostaDespesasSchema = z.object({
  ok: okLiteral,
  despesas: z.array(despesaSchema),
  resumoFinanceiro: resumoFinanceiroSchema,
});

export const respostaOrcamentoSchema = z.object({
  ok: okLiteral,
  orcamento: orcamentoSchema,
});

export const respostaOrcamentosSchema = z.object({
  ok: okLiteral,
  orcamentos: z.array(orcamentoSchema),
});

export const condominioPublicoSchema = z.object({
  id: z.number(),
  nome: z.string(),
});

export const condominioSchema = z.object({
  id: z.number(),
  nome: z.string(),
  codigoConvite: z.string(),
  ativo: z.boolean(),
  criadoEm: z.string(),
});

export const solicitacaoEntradaSchema = z.object({
  id: z.number(),
  usuarioId: z.number(),
  condominioId: z.number(),
  status: solicitacaoStatusSchema,
  papelSolicitado: roleSchema.nullish(),
  papelAtribuido: roleSchema.nullish(),
  respondidoPorId: z.number().nullish(),
  criadoEm: z.string(),
  respondidoEm: z.string().nullish(),
  usuario: z
    .object({ id: z.number(), nome: z.string(), email: z.string() })
    .nullish(),
  condominio: condominioPublicoSchema.nullish(),
});

export const respostaCondominiosPublicosSchema = z.object({
  ok: okLiteral,
  condominios: z.array(condominioPublicoSchema),
});

export const respostaCondominiosSchema = z.object({
  ok: okLiteral,
  condominios: z.array(condominioSchema),
});

export const respostaCondominioSchema = z.object({
  ok: okLiteral,
  condominio: condominioSchema,
});

export const respostaSolicitacaoSchema = z.object({
  ok: okLiteral,
  solicitacao: solicitacaoEntradaSchema,
});

export const respostaSolicitacaoOpcionalSchema = z.object({
  ok: okLiteral,
  solicitacao: solicitacaoEntradaSchema.nullable(),
});

export const respostaSolicitacoesSchema = z.object({
  ok: okLiteral,
  solicitacoes: z.array(solicitacaoEntradaSchema),
});

export const respostaAprovarSolicitacaoSchema = z.object({
  ok: okLiteral,
  solicitacao: solicitacaoEntradaSchema,
  usuario: usuarioSchema,
});

export const respostaTokenResetSchema = z.object({
  ok: okLiteral,
  token: z.string(),
  expiraEm: z.string(),
});


export const impactoChamadoSchema = z.object({
  id: z.number(),
  titulo: z.string(),
  status: z.string(),
});

export const respostaImpactoDesvinculacaoSchema = z.object({
  ok: okLiteral,
  usuario: usuarioSchema,
  chamadosAtivos: z.number(),
  chamados: z.array(impactoChamadoSchema),
});

export const respostaDesvinculacaoSchema = z.object({
  ok: okLiteral,
  usuario: usuarioSchema,
  chamadosReabertos: z.number(),
  chamados: z.array(impactoChamadoSchema),
});
