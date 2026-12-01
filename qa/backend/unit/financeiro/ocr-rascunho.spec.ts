import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChamadosService } from '../../../../backend/src/chamados/chamados.service.js';
import type { UsuarioInterno } from '../../../../backend/src/dados/seed.js';
import { OcrTrabalhosService } from '../../../../backend/src/financeiro/ocr-trabalhos.service.js';

const usuario = { id: 23, role: 'SINDICO' } as UsuarioInterno;
const jpegBase64 = '/9j/4AAQSkZJRg==';

function criarServico() {
  const validarLancamentoDespesa = vi.fn().mockResolvedValue(undefined);
  const query = vi.fn().mockResolvedValue([]);
  const transaction = vi.fn(async (operacao: (conexao: { query: typeof query }) => unknown) => (
    operacao({ query })
  ));
  const service = new OcrTrabalhosService(
    { query, transaction } as unknown as DataSource,
    { validarLancamentoDespesa } as unknown as ChamadosService,
  );
  return { service, validarLancamentoDespesa, query, transaction };
}

describe('PaddleOCR antes de salvar a despesa', () => {
  beforeEach(() => vi.stubEnv('OCR_WORKER_TOKEN', 'token-de-teste'));
  afterEach(() => vi.unstubAllEnvs());

  it('impede a submissão para quem não pode lançar despesa no chamado', async () => {
    const { service, validarLancamentoDespesa, transaction } = criarServico();
    validarLancamentoDespesa.mockRejectedValue(new ForbiddenException());
    await expect(service.solicitarRascunho(17, usuario, 'image/jpeg', jpegBase64))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(transaction).not.toHaveBeenCalled();
  });

  it.each([
    ['application/pdf', 'JVBERi0xLjQ='],
    ['image/jpeg', 'data:image/png;base64,/9j/4AAQSkZJRg=='],
    ['image/png', jpegBase64],
    ['image/jpeg', jpegBase64 + '!'],
  ])('rejeita conteúdo inválido declarado como %s', async (mime, conteudo) => {
    const { service, transaction } = criarServico();
    await expect(service.solicitarRascunho(17, usuario, mime, conteudo))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(transaction).not.toHaveBeenCalled();
  });

  it('reutiliza o trabalho pendente de uma foto já enviada', async () => {
    const { service, query } = criarServico();
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 7, estado: 'PENDENTE', resultado: null, tentativas: 0 }]);
    const resposta = await service.solicitarRascunho(17, usuario, 'image/jpeg', jpegBase64);
    expect(resposta).toEqual({ habilitado: true, trabalho: { id: 7, estado: 'PENDENTE', resultado: null } });
    expect(query).toHaveBeenCalledTimes(3);
  });

  it('consulta o trabalho pelo id, chamado e dono da análise', async () => {
    const { service, query } = criarServico();
    await expect(service.consultarRascunho(17, 7, usuario)).rejects.toBeInstanceOf(NotFoundException);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('rascunho_usuario_id = $3'), [7, 17, usuario.id]);
  });
});
