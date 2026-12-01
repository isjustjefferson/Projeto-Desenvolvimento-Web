import { z } from 'zod';
import { get, post } from './client';

const resultadoOcrSchema = z.object({
  itens: z.array(z.object({
    descricao: z.string(),
    quantidade: z.string().nullish(),
    unitario: z.string().nullish(),
    valor: z.string().nullish(),
  })),
  texto: z.string(),
});

const trabalhoOcrSchema = z.object({
  id: z.number(),
  estado: z.enum(['PENDENTE', 'PROCESSANDO', 'CONCLUIDO', 'FALHOU']),
  resultado: resultadoOcrSchema.nullable(),
});

export const respostaOcrSchema = z.object({
  habilitado: z.boolean(),
  trabalho: trabalhoOcrSchema.nullable(),
});

export type ResultadoOcr = z.infer<typeof resultadoOcrSchema>;
export type TrabalhoOcr = z.infer<typeof trabalhoOcrSchema>;

export function solicitarOcrRascunho(
  chamadoId: number,
  foto: { mimeType: string; conteudo: string },
  signal: AbortSignal,
) {
  return post(`/chamados/${chamadoId}/despesas/ocr`, foto, respostaOcrSchema, signal);
}

export function consultarOcrRascunho(chamadoId: number, trabalhoId: number, signal: AbortSignal) {
  return get(`/chamados/${chamadoId}/despesas/ocr/${trabalhoId}`, respostaOcrSchema, signal);
}

export function ocrEmAndamento(trabalho?: TrabalhoOcr | null) {
  return trabalho?.estado === 'PENDENTE' || trabalho?.estado === 'PROCESSANDO';
}
