import type { z } from 'zod';
import type {
  categoriaDespesaSchema,
  categoriaSchema,
  chamadoSchema,
  formaPagamentoSchema,
  pagoPorSchema,
  prioridadeSchema,
  resumoFinanceiroSchema,
  roleSchema,
  statusDespesaSchema,
  statusOrcamentoSchema,
  statusSchema,
  tipoAnexoSchema,
  tipoDocumentoFiscalSchema,
  usuarioResumoSchema,
  usuarioSchema,
  despesaSchema,
  orcamentoSchema,
  paginacaoSchema,
  resumoChamadosSchema,
  condominioSchema,
  condominioPublicoSchema,
  solicitacaoEntradaSchema,
  solicitacaoStatusSchema,
} from './api/schemas';

// Os tipos de payload vêm dos schemas Zod (fonte única da verdade e validação
// de runtime — ver api/schemas.ts). AuthState/NovoCadastro/AuthResult seguem
// como interfaces porque não são payloads de resposta da API.
export type Role = z.infer<typeof roleSchema>;

export type Status = z.infer<typeof statusSchema>;

export type Prioridade = z.infer<typeof prioridadeSchema>;

export type Categoria = z.infer<typeof categoriaSchema>;

export type CategoriaDespesa = z.infer<typeof categoriaDespesaSchema>;

export type StatusDespesa = z.infer<typeof statusDespesaSchema>;

export type StatusOrcamento = z.infer<typeof statusOrcamentoSchema>;

export type FormaPagamento = z.infer<typeof formaPagamentoSchema>;

export type PagoPor = z.infer<typeof pagoPorSchema>;

export type TipoAnexo = z.infer<typeof tipoAnexoSchema>;

export type TipoDocumentoFiscal = z.infer<typeof tipoDocumentoFiscalSchema>;

export type Usuario = z.infer<typeof usuarioSchema>;

export type UsuarioResumo = z.infer<typeof usuarioResumoSchema>;

export type Chamado = z.infer<typeof chamadoSchema>;

export type Despesa = z.infer<typeof despesaSchema>;

export type Orcamento = z.infer<typeof orcamentoSchema>;

export type ResumoFinanceiro = z.infer<typeof resumoFinanceiroSchema>;

export type Paginacao = z.infer<typeof paginacaoSchema>;

export type ResumoChamados = z.infer<typeof resumoChamadosSchema>;

export type StatusSolicitacao = z.infer<typeof solicitacaoStatusSchema>;

export type Condominio = z.infer<typeof condominioSchema>;

export type CondominioPublico = z.infer<typeof condominioPublicoSchema>;

export type SolicitacaoEntrada = z.infer<typeof solicitacaoEntradaSchema>;

export interface PaginaChamados {
  chamados: Chamado[];
  paginacao: Paginacao;
}

export interface AuthState {
  usuario: Usuario | null;
  carregando: boolean;
  login: (email: string, senha: string) => Promise<AuthResult>;
  registrar: (dados: NovoCadastro) => Promise<AuthResult>;
  recarregar: () => Promise<void>;
  atualizarConta: (dados: { nome?: string; foto?: string }) => Promise<AuthResult>;
  excluirConta: () => Promise<AuthResult>;
  sair: () => Promise<AuthResult>;
}

export interface NovoCadastro {
  nome: string;
  email: string;
  unidade?: string;
  senha: string;
}

export interface AuthResult {
  ok: boolean;
  erro?: string;
}
