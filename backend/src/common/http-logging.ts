import { Catch, HttpException, IntrinsicException, Logger } from '@nestjs/common';
import type { ArgumentsHost, HttpServer } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import type { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';

export const CABECALHO_REQUISICAO = 'x-request-id';
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

export function registrarRequisicoes(servico: string) {
  const logger = new Logger('HTTP');

  return (req: Request, res: Response, next: NextFunction): void => {
    const inicio = performance.now();
    res.setHeader(CABECALHO_REQUISICAO, randomUUID());

    res.once('close', () => {
      const abortada = !res.writableFinished;
      const rota: unknown = req.route?.path;
      const registro = {
        evento: 'requisicao_http',
        servico,
        requisicaoId: res.getHeader(CABECALHO_REQUISICAO),
        metodo: req.method,
        rota: typeof rota === 'string' && rota.startsWith('/') ? rota : null,
        destino: res.locals.destinoLog === 'financeiro' ? 'financeiro' : undefined,
        status: res.headersSent ? res.statusCode : null,
        duracaoMs: Math.round(performance.now() - inicio),
        abortada,
      };

      if (res.headersSent && res.statusCode >= 500) logger.error(registro);
      else if (abortada || res.statusCode >= 400) logger.warn(registro);
      else logger.log(registro);
    });

    next();
  };
}

// Só usar após autenticar a chamada interna.
export function correlacionarRequisicaoInterna(req: Request, res: Response): void {
  const id = req.get(CABECALHO_REQUISICAO);
  if (id && uuid.test(id)) res.setHeader(CABECALHO_REQUISICAO, id);
}

@Catch()
export class FiltroErroHttp extends BaseExceptionFilter<unknown> {
  override handleUnknownError(erro: unknown, host: ArgumentsHost, adapter: HttpServer): void {
    // Mantém o contrato HTTP do Nest e registra a falha só pelo middleware,
    // sem enviar a exceção original (que pode conter payload ou dados do banco) ao logger.
    if (this.isHttpError(erro)) {
      super.catch(new HttpException({ statusCode: erro.statusCode, message: erro.message }, erro.statusCode), host);
      return;
    }
    super.handleUnknownError(new IntrinsicException(), host, adapter);
  }
}
