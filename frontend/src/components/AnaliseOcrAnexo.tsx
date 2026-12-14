import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { get, mensagemDeErro, post } from '../api/client';
import { ocrEmAndamento, respostaOcrSchema } from '../api/ocr';
import { ResultadoAnaliseOcr } from './ResultadoAnaliseOcr';

interface Props {
  chamadoId: number;
  despesaId: number;
  anexoId: number;
}

export function AnaliseOcrAnexo({ chamadoId, despesaId, anexoId }: Props) {
  const [aberto, setAberto] = useState(false);
  const client = useQueryClient();
  const caminho = `/chamados/${chamadoId}/despesas/${despesaId}/anexos/${anexoId}/ocr`;
  const queryKey = ['ocr-anexo', chamadoId, despesaId, anexoId];
  const consulta = useQuery({
    queryKey,
    enabled: aberto,
    queryFn: () => get(caminho, respostaOcrSchema),
    refetchInterval: (query) => ocrEmAndamento(query.state.data?.trabalho) ? 5000 : false,
  });
  const solicitar = useMutation({
    mutationFn: () => post(caminho, undefined, respostaOcrSchema),
    onSuccess: (resposta) => client.setQueryData(queryKey, resposta),
  });
  const trabalho = consulta.data?.trabalho;

  return (
    <div className="basis-full">
      <button
        type="button"
        className="font-medium text-brand-700 hover:underline dark:text-brand-400"
        aria-expanded={aberto}
        onClick={() => setAberto((valor) => !valor)}
      >
        OCR no computador
      </button>
      {aberto && (
        <div className="mt-1 space-y-1">
          {consulta.isPending && <p role="status">Consultando análise…</p>}
          {consulta.isError && <p role="alert">{mensagemDeErro(consulta.error, 'Não foi possível consultar a análise.')}</p>}
          {consulta.data?.habilitado === false && <p>O worker de OCR ainda está desativado na API.</p>}
          {consulta.data?.habilitado && (!trabalho || trabalho.estado === 'FALHOU') && (
            <button
              type="button"
              className="font-medium text-brand-700 hover:underline dark:text-brand-400"
              disabled={solicitar.isPending}
              onClick={() => solicitar.mutate()}
            >
              {trabalho ? 'Tentar OCR novamente' : 'Enviar imagem para análise'}
            </button>
          )}
          {solicitar.isError && <p role="alert">{mensagemDeErro(solicitar.error, 'Não foi possível solicitar o OCR.')}</p>}
          {trabalho?.estado === 'PENDENTE' && <p role="status">Aguardando o worker.</p>}
          {trabalho?.estado === 'PROCESSANDO' && <p role="status">Imagem em análise.</p>}
          {trabalho?.estado === 'FALHOU' && <p role="status">A análise falhou. Você pode tentar novamente ou continuar manualmente.</p>}
          {trabalho?.estado === 'CONCLUIDO' && <ResultadoAnaliseOcr resultado={trabalho.resultado} />}
        </div>
      )}
    </div>
  );
}
