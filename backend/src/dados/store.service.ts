import { Injectable } from '@nestjs/common';
import type {
  Chamado,
  Condominio,
  Despesa,
  Orcamento,
  SolicitacaoEntrada,
  UsuarioPublico,
} from '../contrato.js';
import { classificarChamado } from '../chamados/criticidade.js';
import { chamadosSeed, condominiosSeed, usuariosSeed } from './seed.js';
import type { UsuarioInterno } from './seed.js';

export interface TokenResetInterno {
  id: number;
  usuarioId: number;
  token: string;
  expiraEm: Date;
  usadoEm: Date | null;
  criadoEm: Date;
}

// Persistência em memória (sem banco). Carrega o seed do mock do front
// e mantém os contadores de ID para os novos registros criados via API.
@Injectable()
export class StoreService {
  private readonly usuarios = new Map<number, UsuarioInterno>(
    usuariosSeed.map((u) => [u.id, u]),
  );
  private readonly chamados = new Map<number, Chamado>(
    chamadosSeed.map((c) => [
      c.id,
      c.classificacao ? c : { ...c, classificacao: classificarChamado(c) },
    ]),
  );
  private readonly despesas = new Map<number, Despesa>();
  private readonly orcamentos = new Map<number, Orcamento>();
  private readonly condominios = new Map<number, Condominio>(
    condominiosSeed.map((c) => [c.id, c]),
  );
  private readonly solicitacoes = new Map<number, SolicitacaoEntrada>();
  private readonly tokensReset = new Map<number, TokenResetInterno>();

  private proximoIdUsuario = Math.max(...this.usuarios.keys()) + 1;
  private proximoIdChamado = Math.max(...this.chamados.keys()) + 1;
  private proximoIdHistorico =
    Math.max(...chamadosSeed.flatMap((c) => c.historico.map((h) => h.id))) + 1;
  private proximoIdDespesa = 1;
  private proximoIdOrcamento = 1;
  private proximoIdAnexoDespesa = 1;
  private proximoIdCondominio = Math.max(...this.condominios.keys()) + 1;
  private proximoIdSolicitacao = 1;
  private proximoIdTokenReset = 1;

  // ---- Usuários ----
  getUsuariosInternos(): UsuarioInterno[] {
    return [...this.usuarios.values()];
  }

  getUsuariosPublicos(): UsuarioPublico[] {
    return this.getUsuariosInternos().map(
      ({ senhaHash: _senha, ...usuario }) => usuario,
    );
  }

  getUsuarioInternoPorId(id: number): UsuarioInterno | undefined {
    return this.usuarios.get(id);
  }

  getUsuarioPorEmail(email: string): UsuarioInterno | undefined {
    const chave = email.trim().toLowerCase();
    return [...this.usuarios.values()].find(
      (u) => u.email.toLowerCase() === chave,
    );
  }

  getUsuarioPublicoPorId(id: number): UsuarioPublico | undefined {
    const u = this.usuarios.get(id);
    if (!u) return undefined;
    const { senhaHash: _senha, ...usuario } = u;
    return usuario;
  }

  salvarUsuario(usuario: UsuarioInterno): void {
    this.usuarios.set(usuario.id, usuario);
  }

  atualizarUsuario(usuario: UsuarioInterno): void {
    this.usuarios.set(usuario.id, usuario);
  }

  excluirUsuario(id: number): void {
    this.usuarios.delete(id);
  }

  getProximoIdUsuario(): number {
    return this.proximoIdUsuario;
  }

  incProximoIdUsuario(): number {
    return this.proximoIdUsuario++;
  }

  // ---- Chamados ----
  getChamados(): Chamado[] {
    return [...this.chamados.values()];
  }

  getChamadoPorId(id: number): Chamado | undefined {
    return this.chamados.get(id);
  }

  salvarChamado(chamado: Chamado): void {
    this.chamados.set(chamado.id, chamado);
  }

  getProximoIdChamado(): number {
    return this.proximoIdChamado;
  }

  incProximoIdChamado(): number {
    return this.proximoIdChamado++;
  }

  getProximoIdHistorico(): number {
    return this.proximoIdHistorico;
  }

  incProximoIdHistorico(): number {
    return this.proximoIdHistorico++;
  }

  // ---- Despesas ----
  getDespesas(): Despesa[] {
    return [...this.despesas.values()];
  }

  getDespesasPorChamado(chamadoId: number): Despesa[] {
    return [...this.despesas.values()]
      .filter((d) => d.chamadoId === chamadoId)
      .sort((a, b) => a.id - b.id);
  }

  getDespesaPorId(id: number): Despesa | undefined {
    return this.despesas.get(id);
  }

  salvarDespesa(despesa: Despesa): void {
    this.despesas.set(despesa.id, despesa);
  }

  removerDespesa(id: number): void {
    this.despesas.delete(id);
  }

  getProximoIdDespesa(): number {
    return this.proximoIdDespesa;
  }

  incProximoIdDespesa(): number {
    return this.proximoIdDespesa++;
  }

  getOrcamentosPorChamado(chamadoId: number): Orcamento[] {
    return [...this.orcamentos.values()]
      .filter((o) => o.chamadoId === chamadoId)
      .sort((a, b) => a.id - b.id);
  }

  getOrcamentoPorId(id: number): Orcamento | undefined {
    return this.orcamentos.get(id);
  }

  salvarOrcamento(orcamento: Orcamento): void {
    this.orcamentos.set(orcamento.id, orcamento);
  }

  getProximoIdOrcamento(): number {
    return this.proximoIdOrcamento;
  }

  incProximoIdOrcamento(): number {
    return this.proximoIdOrcamento++;
  }

  getProximoIdAnexoDespesa(): number {
    return this.proximoIdAnexoDespesa;
  }

  incProximoIdAnexoDespesa(): number {
    return this.proximoIdAnexoDespesa++;
  }

  // ---- Condomínios ----
  getCondominios(): Condominio[] {
    return [...this.condominios.values()];
  }

  getCondominioPorId(id: number): Condominio | undefined {
    return this.condominios.get(id);
  }

  getCondominioPorCodigo(codigo: string): Condominio | undefined {
    const chave = codigo.trim().toUpperCase();
    return [...this.condominios.values()].find(
      (c) => c.codigoConvite.toUpperCase() === chave,
    );
  }

  salvarCondominio(condominio: Condominio): void {
    this.condominios.set(condominio.id, condominio);
  }

  getProximoIdCondominio(): number {
    return this.proximoIdCondominio;
  }

  incProximoIdCondominio(): number {
    return this.proximoIdCondominio++;
  }

  // ---- Solicitações de entrada ----
  getSolicitacoes(): SolicitacaoEntrada[] {
    return [...this.solicitacoes.values()];
  }

  getSolicitacaoPorId(id: number): SolicitacaoEntrada | undefined {
    return this.solicitacoes.get(id);
  }

  getSolicitacoesPorCondominio(condominioId: number): SolicitacaoEntrada[] {
    return [...this.solicitacoes.values()]
      .filter((s) => s.condominioId === condominioId)
      .sort((a, b) => b.id - a.id);
  }

  getSolicitacaoPendenteDoUsuario(usuarioId: number): SolicitacaoEntrada | undefined {
    return [...this.solicitacoes.values()]
      .filter((s) => s.usuarioId === usuarioId && s.status === 'PENDENTE')
      .sort((a, b) => b.id - a.id)[0];
  }

  salvarSolicitacao(solicitacao: SolicitacaoEntrada): void {
    this.solicitacoes.set(solicitacao.id, solicitacao);
  }

  getProximoIdSolicitacao(): number {
    return this.proximoIdSolicitacao;
  }

  incProximoIdSolicitacao(): number {
    return this.proximoIdSolicitacao++;
  }

  // ---- Tokens de recuperação de senha ----
  salvarTokenReset(token: TokenResetInterno): void {
    this.tokensReset.set(token.id, token);
  }

  getTokenResetPorToken(token: string): TokenResetInterno | undefined {
    return [...this.tokensReset.values()].find((t) => t.token === token);
  }

  getProximoIdTokenReset(): number {
    return this.proximoIdTokenReset;
  }

  incProximoIdTokenReset(): number {
    return this.proximoIdTokenReset++;
  }
}
