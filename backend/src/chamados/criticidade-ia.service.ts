import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Classificacao } from '../contrato.js';
import { classificarChamado, type EntradaCriticidade } from './criticidade.js';
import {
  PROVEDOR_CRITICIDADE_IA,
  ErroProvedorIa,
  type ClassificacaoIa,
  type ProvedorCriticidadeIa,
} from './api-criticidade.provider.js';

const TENTATIVAS_PADRAO = 2;
const ESPERA_ENTRE_TENTATIVAS_MS = 250;

@Injectable()
export class CriticidadeService {
  private readonly logger = new Logger(CriticidadeService.name);
  private ultimoAviso: string | undefined;

  constructor(
    @Inject(PROVEDOR_CRITICIDADE_IA)
    private readonly provedor: ProvedorCriticidadeIa,
  ) {}

  async classificar(entrada: EntradaCriticidade): Promise<Classificacao> {
    const regras = classificarChamado(entrada);
    if (!this.iaHabilitada()) return regras;

    const tentativas = this.tentativas();
    let ultimoErro: unknown;

    for (let tentativa = 1; tentativa <= tentativas; tentativa++) {
      try {
        const ia = await this.provedor.classificar(entrada);
        this.ultimoAviso = undefined;
        return this.combinar(regras, ia);
      } catch (erro) {
        ultimoErro = erro;
        const tentavel = erro instanceof ErroProvedorIa ? erro.tentavel : true;
        if (!tentavel || tentativa >= tentativas) break;
        await this.esperar();
      }
    }

    this.avisarFalha(ultimoErro);
    return {
      ...regras,
      origem: 'REGRAS',
      fallback: true,
      classificacaoRegras: regras,
    };
  }

  private iaHabilitada(): boolean {
    if (process.env.NODE_ENV === 'test' || !!process.env.VITEST) return false;
    const valor = (process.env.CRITICIDADE_IA_HABILITADA ?? '')
      .trim()
      .toLowerCase();
    return ['1', 'true', 'yes', 'sim'].includes(valor);
  }

  private tentativas(): number {
    const valor = Number(process.env.CRITICIDADE_IA_TENTATIVAS);
    if (!Number.isFinite(valor)) return TENTATIVAS_PADRAO;
    return Math.min(3, Math.max(1, Math.trunc(valor)));
  }

  private esperar(): Promise<void> {
    return new Promise((resolver) =>
      setTimeout(resolver, ESPERA_ENTRE_TENTATIVAS_MS),
    );
  }

  private avisarFalha(erro: unknown): void {
    const motivo = erro instanceof ErroProvedorIa && !erro.tentavel
      ? 'falha_nao_recuperavel'
      : 'falha_de_execucao';
    if (motivo === this.ultimoAviso) return;
    this.ultimoAviso = motivo;
    this.logger.warn({ evento: 'classificacao_ia_indisponivel', fallback: 'regras', motivo });
  }

  private combinar(regras: Classificacao, ia: ClassificacaoIa): Classificacao {
    const criticoPelasRegras = regras.prioridadeSugerida === 'CRITICA';
    const motivos = [...ia.motivos];
    let prioridadeSugerida = ia.prioridadeSugerida;
    let pontuacao = ia.pontuacao;
    if (criticoPelasRegras) {
      prioridadeSugerida = 'CRITICA';
      pontuacao = Math.max(regras.pontuacao, ia.pontuacao);
      if (ia.prioridadeSugerida !== 'CRITICA') {
        motivos.unshift('Regras indicam risco crítico; prioridade mantida.');
      }
    }

    return {
      prioridadeSugerida,
      pontuacao,
      motivos: motivos.slice(0, 4),
      origem: 'IA',
      confianca: ia.confianca,
      modelo: ia.modelo,
      justificativa: ia.justificativa,
      fallback: false,
      classificacaoRegras: regras,
    };
  }
}
