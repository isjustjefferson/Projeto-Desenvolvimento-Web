import { Controller, Get, Logger, Post } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import supertest from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configurarApp } from '../../../backend/src/app.config.js';
import { autenticarChamados } from '../../../backend/src/financeiro/financeiro-http.js';

const dadoPrivado = 'conteudo-que-nao-deve-ir-para-o-log';
const idForjado = '11111111-1111-1111-1111-111111111111';

@Controller('exemplo')
class ExemploController {
  @Get(':id')
  consultar() {
    return { ok: true };
  }

  @Post('falha')
  falhar() {
    throw new Error(dadoPrivado);
  }
}

describe('Logs HTTP', () => {
  let app: NestExpressApplication;

  beforeEach(async () => {
    const modulo = await Test.createTestingModule({ controllers: [ExemploController] }).compile();
    app = modulo.createNestApplication<NestExpressApplication>({ bodyParser: false });
    configurarApp(app, 'financeiro', autenticarChamados('token-interno-de-teste'));
    await app.init();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  it('registra o modelo de rota e aceita correlação só após autenticação interna', async () => {
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const http = supertest(app.getHttpServer());
    const recusada = await http.get('/api/exemplo/42').set('x-request-id', idForjado).expect(401);
    expect(recusada.headers['x-request-id']).not.toBe(idForjado);
    expect(warn).toHaveBeenCalledWith(expect.objectContaining({
      evento: 'requisicao_http', status: 401, rota: null, requisicaoId: recusada.headers['x-request-id'],
    }));

    const sucesso = await http.get(`/api/exemplo/${dadoPrivado}?token=${dadoPrivado}`)
      .set('x-financeiro-token', 'token-interno-de-teste').set('x-request-id', idForjado).expect(200);
    expect(sucesso.headers['x-request-id']).toBe(idForjado);
    expect(log).toHaveBeenCalledWith(expect.objectContaining({
      evento: 'requisicao_http', servico: 'financeiro', metodo: 'GET', rota: '/api/exemplo/:id',
      status: 200, duracaoMs: expect.any(Number), requisicaoId: idForjado, abortada: false,
    }));
    expect(JSON.stringify(log.mock.calls)).not.toContain(dadoPrivado);
  });

  it('registra erro HTTP 500 uma única vez sem expor exceção, corpo ou credenciais', async () => {
    const logger = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const resposta = await supertest(app.getHttpServer()).post('/api/exemplo/falha')
      .set('x-financeiro-token', 'token-interno-de-teste')
      .set('authorization', dadoPrivado).send({ notaFiscal: dadoPrivado }).expect(500);
    expect(resposta.body).toEqual({ statusCode: 500, message: 'Internal server error' });
    expect(logger).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      evento: 'requisicao_http', status: 500, rota: '/api/exemplo/falha',
      requisicaoId: resposta.headers['x-request-id'],
    }));
    expect(JSON.stringify(logger.mock.calls)).not.toMatch(/conteudo-que-nao-deve|token-interno|notaFiscal/);
  });

  it('registra falhas antes de resolver a rota sem capturar a URL ou o corpo', async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const http = supertest(app.getHttpServer());
    await http.get(`/api/rota-inexistente/${dadoPrivado}`)
      .set('x-financeiro-token', 'token-interno-de-teste').expect(404);
    await http.post('/api/exemplo/falha').set('x-financeiro-token', 'token-interno-de-teste')
      .type('json').send(`{"nota":"${dadoPrivado}"`).expect(400);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenNthCalledWith(1, expect.objectContaining({ status: 404, rota: null }));
    expect(warn).toHaveBeenNthCalledWith(2, expect.objectContaining({ status: 400, rota: null }));
    expect(JSON.stringify(warn.mock.calls)).not.toContain(dadoPrivado);
  });
});
