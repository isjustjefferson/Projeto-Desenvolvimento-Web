import { useEffect, useRef, useState } from 'react';
import { skipToken, useMutation, useQuery } from '@tanstack/react-query';
import { ApiError, mensagemDeErro } from '../api/client';
import {
  consultarOcrRascunho,
  ocrEmAndamento,
  solicitarOcrRascunho,
  type ResultadoOcr,
  type TrabalhoOcr,
} from '../api/ocr';
import { ResultadoAnaliseOcr } from './ResultadoAnaliseOcr';

interface Props {
  chamadoId: number;
  anexoId: number;
  foto: { mimeType: string; conteudo: string };
  onResultado: (anexoId: number, resultado: ResultadoOcr) => void;
}

export function AnaliseOcrRascunho({ chamadoId, anexoId, foto, onResultado }: Props) {
  const [inicial, setInicial] = useState<TrabalhoOcr | null>(null);
  const envioAtual = useRef<AbortController | null>(null);
  useEffect(() => () => envioAtual.current?.abort(), []);

  const solicitar = useMutation({
    gcTime: 0,
    mutationFn: async () => {
      const controller = new AbortController();
      envioAtual.current = controller;
      try {
        const resposta = await solicitarOcrRascunho(
          chamadoId,
          { mimeType: foto.mimeType, conteudo: foto.conteudo },
          controller.signal,
        );
        if (!resposta.habilitado || !resposta.trabalho) {
          throw new Error('A API não iniciou a análise da foto.');
        }
        return resposta.trabalho;
      } finally {
        envioAtual.current = null;
      }
    },
    onSuccess: setInicial,
  });
  const consulta = useQuery({
    queryKey: ['ocr-rascunho', chamadoId, inicial?.id],
    queryFn: inicial && ocrEmAndamento(inicial) ? async ({ signal }) => {
      const resposta = await consultarOcrRascunho(chamadoId, inicial.id, signal);
      if (!resposta.habilitado || resposta.trabalho?.id !== inicial.id) {
        throw new ApiError('A análise da foto ficou indisponível.', 410);
      }
      return resposta;
    } : skipToken,
    refetchInterval: (query) =>
      query.state.status !== 'error' && ocrEmAndamento(query.state.data?.trabalho) ? 3000 : false,
    refetchOnWindowFocus: false,
    retry: 1,
    gcTime: 0,
  });
  const trabalho = consulta.data?.trabalho ?? inicial;
  const resultado = trabalho?.estado === 'CONCLUIDO' ? trabalho.resultado : null;
  const erro = solicitar.error ?? consulta.error;
  const aguardando = !erro && ocrEmAndamento(trabalho);
  const expirado = consulta.error instanceof ApiError && [404, 410].includes(consulta.error.status);

  useEffect(() => {
    if (resultado) onResultado(anexoId, resultado);
  }, [anexoId, onResultado, resultado]);

  return (
    <div className="space-y-1">
      {trabalho?.estado !== 'CONCLUIDO' && (
        <button
          type="button"
          className="font-medium text-brand-700 hover:underline disabled:opacity-50 dark:text-brand-400"
          disabled={solicitar.isPending || consulta.isFetching || aguardando}
          onClick={() => {
            if (consulta.isError && !expirado && ocrEmAndamento(trabalho)) {
              void consulta.refetch();
              return;
            }
            setInicial(null);
            solicitar.mutate();
          }}
        >
          {erro || trabalho?.estado === 'FALHOU' ? 'Tentar PaddleOCR novamente' : 'Ler com PaddleOCR'}
        </button>
      )}
      {solicitar.isPending && <p role="status">Enviando foto para análise…</p>}
      {aguardando && trabalho?.estado === 'PENDENTE' && <p role="status">Aguardando o PaddleOCR.</p>}
      {aguardando && trabalho?.estado === 'PROCESSANDO' && <p role="status">Foto em análise.</p>}
      {erro && (
        <p role="alert">
          {mensagemDeErro(erro, 'Não foi possível ler a foto com PaddleOCR.')} Você pode preencher o valor manualmente.
        </p>
      )}
      {!erro && trabalho?.estado === 'FALHOU' && (
        <p role="alert">A leitura falhou. Tente novamente ou preencha o valor manualmente.</p>
      )}
      {trabalho?.estado === 'CONCLUIDO' && <ResultadoAnaliseOcr resultado={resultado} />}
    </div>
  );
}
