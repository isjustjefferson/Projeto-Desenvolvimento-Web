import type { Request, Response } from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { encaminharFinanceiro } from '../../../../backend/src/financeiro/financeiro-http.js';

function requisicao(path: string, method = 'GET', headers: Record<string, string> = {}, body?: unknown) {
  return {
    path: path.split('?')[0],
    originalUrl: path,
    method,
    body,
    get: (nome: string) => headers[nome],
  } as Request;
}

function resposta(requisicaoId?: string) {
  const mock = {
    getHeader: vi.fn().mockReturnValue(requisicaoId),
    locals: {},
    status: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
    send: vi.fn(),
    json: vi.fn(),
  };
  return { mock, res: mock as unknown as Response };
}

afterEach(() => vi.unstubAllGlobals());

describe('encaminhamento para o Financeiro', () => {
  const sessao = 'a'.repeat(43);
  const cookie = `predial_sessao=${sessao}`;
  const encaminhar = encaminharFinanceiro(
    'http://financeiro:3000',
    'credencial-de-teste',
    async (valor) => valor === sessao,
  );

  it('preserva o contrato e aplica a credencial interna do servidor', async () => {
    const upstream = vi.fn().mockResolvedValue(new globalThis.Response('{"ok":true}', {
      status: 201,
      headers: { 'content-type': 'application/json' },
    }));
    vi.stubGlobal('fetch', upstream);
    const requisicaoId = '11111111-1111-1111-1111-111111111111';
    const { mock, res } = resposta(requisicaoId);
    const next = vi.fn();
    await encaminhar(requisicao(
      '/api/chamados/25/despesas?exemplo=1', 'POST',
      { cookie: `debug=ignorar; ${cookie}`, 'x-usuario-id': '7', 'x-financeiro-token': 'ignorar', 'x-ocr-worker-token': 'ignorar', 'x-request-id': 'ignorar' },
      { descricao: 'Fictício' },
    ), res, next);

    expect(upstream.mock.calls[0][0]).toBe('http://financeiro:3000/api/chamados/25/despesas?exemplo=1');
    const config = upstream.mock.calls[0][1];
    expect(config.headers.get('x-financeiro-token')).toBe('credencial-de-teste');
    expect(config.headers.get('x-request-id')).toBe(requisicaoId);
    expect(config.headers.get('cookie')).toBe(cookie);
    expect(config.headers.has('x-usuario-id')).toBe(false);
    expect(config.headers.has('x-ocr-worker-token')).toBe(false);
    expect(JSON.parse(config.body)).toEqual({ descricao: 'Fictício' });
    expect(mock.status).toHaveBeenCalledWith(201);
    expect(mock.send.mock.calls[0][0].toString()).toBe('{"ok":true}');
    expect(next).not.toHaveBeenCalled();
  });

  it('mantém a leitura dos chamados quando o Financeiro cai e bloqueia a transição', async () => {
    const upstream = vi.fn().mockRejectedValue(new Error('conexão interrompida'));
    vi.stubGlobal('fetch', upstream);
    const { mock, res } = resposta();
    const next = vi.fn();
    await encaminhar(requisicao('/api/chamados/25'), res, next);
    expect(upstream).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledOnce();

    await encaminhar(requisicao('/api/chamados/25/concluir', 'POST', { cookie }), res, next);
    expect(mock.status).toHaveBeenCalledWith(503);
    expect(next).toHaveBeenCalledOnce();
  });
});
