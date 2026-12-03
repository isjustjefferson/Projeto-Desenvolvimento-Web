import { Inject, Injectable } from '@nestjs/common';
import type { Classificacao } from '../contrato.js';
import { classificarChamado, type EntradaCriticidade } from './criticidade.js';
import {
  PROVEDOR_CRITICIDADE_IA,
  type ClassificacaoIa,
  type ProvedorCriticidadeIa,
} from './ollama-criticidade.provider.js';

@Injectable()
export class CriticidadeService {
  constructor(
    @Inject(PROVEDOR_CRITICIDADE_IA)
    private readonly provedor: ProvedorCriticidadeIa,
  ) {}

  async classificar(entrada: EntradaCriticidade): Promise<Classificacao> {
    const regras = classificarChamado(entrada);
    if (!this.iaHabilitada()) return regras;

    try {
      const ia = await this.provedor.classificar(entrada);
      return this.combinar(regras, ia);
    } catch {
      return {
        ...regras,
        origem: 'REGRAS',
        fallback: true,
        classificacaoRegras: regras,
      };
    }
  }

  private iaHabilitada(): boolean {
    if (process.env.NODE_ENV === 'test' || !!process.env.VITEST) return false;
    const valor = (process.env.CRITICIDADE_IA_HABILITADA ?? '')
      .trim()
      .toLowerCase();
    return ['1', 'true', 'yes', 'sim'].includes(valor);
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
      modelo: this.provedor.modelo,
      justificativa: ia.justificativa,
      fallback: false,
      classificacaoRegras: regras,
    };
  }
}
