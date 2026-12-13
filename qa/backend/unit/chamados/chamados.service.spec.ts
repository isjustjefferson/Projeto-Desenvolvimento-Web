import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Repository } from 'typeorm';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { StoreService } from '../../../../backend/src/dados/store.service.js';
import type { UsuarioInterno } from '../../../../backend/src/dados/seed.js';
import { ChamadosService } from '../../../../backend/src/chamados/chamados.service.js';
import { ChamadoEntity } from '../../../../backend/src/database/entities/chamado.entity.js';
import { HistoricoEntity } from '../../../../backend/src/database/entities/historico.entity.js';
import {
  repositoriosParaRespostaDaIndicacao,
  responderComRepositorios,
} from '../../fixtures/resposta-atribuicao.js';

describe('ChamadosService', () => {
  let store: StoreService;
  let service: ChamadosService;
  let ana: UsuarioInterno;
  let joao: UsuarioInterno;
  let marta: UsuarioInterno;
  let ricardo: UsuarioInterno;

  beforeEach(() => {
    store = new StoreService();
    const repo = { find: async () => [], findOne: async () => null, save: async (x: any) => x, create: (x: any) => x } as any;
    const { chamados, historicos } = repositoriosParaRespostaDaIndicacao(store);
    const dataSource = {
      transaction: async (fn: any) => fn({
        getRepository: (entidade: typeof ChamadoEntity | typeof HistoricoEntity) => {
          if (entidade === ChamadoEntity) return chamados;
          if (entidade === HistoricoEntity) return historicos;
          return repo;
        },
      }),
    } as any;
    service = new ChamadosService(
      store,
      chamados as unknown as Repository<ChamadoEntity>,
      historicos as unknown as Repository<HistoricoEntity>,
      repo, repo, repo, repo, repo, repo,
      dataSource,
    );
    ana = store.getUsuarioInternoPorId(1)!;
    joao = store.getUsuarioInternoPorId(3)!;
    marta = store.getUsuarioInternoPorId(4)!;
    ricardo = store.getUsuarioInternoPorId(5)!;
  });

  afterEach(() => vi.unstubAllEnvs());

  function aceitarIndicacao(chamadoId: number) {
    return responderComRepositorios(() =>
      service.responderAtribuicao(chamadoId, joao, { aceitar: true }),
    );
  }

  it('classifica o chamado em segundo plano após criar', async () => {
    const repo = { find: async () => [], findOne: async () => null, save: async (x: any) => x, create: (x: any) => x } as any;
    const dataSource = { transaction: async (fn: any) => fn({ getRepository: () => repo }) } as any;
    const criticidade = {
      classificar: vi.fn().mockResolvedValue({
        prioridadeSugerida: 'ALTA',
        pontuacao: 80,
        motivos: ['Teste'],
        origem: 'IA',
      }),
    };
    const comIa = new ChamadosService(
      store, repo, repo, repo, repo, repo, repo, repo, repo, dataSource, criticidade as any,
    );

    const res = await comIa.criar(ana, {
      titulo: 'Torneira pingando',
      descricao: 'Cozinha do ap 204',
      categoria: 'HIDRAULICA',
      local: { predio: 'Bloco A', andar: '2º andar', sala: '204' },
    });

    expect(res.chamado.classificacao).toBeNull();
    await vi.waitFor(() => {
      expect(store.getChamadoPorId(res.chamado.id)?.classificacao).toMatchObject({
        prioridadeSugerida: 'ALTA',
        origem: 'IA',
      });
    });
    expect(criticidade.classificar).toHaveBeenCalledOnce();
  });

  it('recupera o conteúdo apenas com anexo, despesa, chamado e perfil correspondentes', async () => {
    const agora = new Date().toISOString();
    store.salvarDespesa({
      id: 95,
      chamadoId: 1,
      registradoPorId: joao.id,
      categoria: 'MATERIAL',
      descricao: 'Comprovante fictício',
      valorCentavos: 100,
      status: 'APROVADA',
      criadoEm: agora,
      atualizadoEm: agora,
      anexos: [{
        id: 42,
        despesaId: 95,
        tipo: 'RECIBO',
        nomeArquivo: 'teste.pdf',
        mimeType: 'application/pdf',
        tamanhoBytes: 4,
        conteudo: 'dGVzdA==',
        enviadoPorId: joao.id,
        criadoEm: agora,
      }],
    });
    await expect(service.obterConteudoAnexoDespesa(1, 95, 42, ricardo)).resolves.toEqual({
      ok: true,
      anexo: { nomeArquivo: 'teste.pdf', mimeType: 'application/pdf', conteudo: 'dGVzdA==' },
    });
    await expect(service.obterConteudoAnexoDespesa(1, 95, 42, ana)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.obterConteudoAnexoDespesa(2, 95, 42, ricardo)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('bloqueia conclusão com despesa pendente de aprovação', async () => {
    store.salvarDespesa({
      id: 1,
      chamadoId: 2,
      registradoPorId: 4,
      categoria: 'MATERIAL',
      descricao: 'Torneira nova',
      valorCentavos: 5000,
      status: 'PENDENTE',
      criadoEm: new Date().toISOString(),
      atualizadoEm: new Date().toISOString(),
      anexos: [],
    });

    await expect(
      service.concluir(2, marta, { descricao: 'Feito', materiais: 'Torneira' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('bloqueia envio de orçamento por prestador não atribuído ou em status inválido', async () => {
    await service.aprovar(3, ricardo, {
      prioridade: 'MEDIA',
      prestadorId: joao.id,
    });
    await aceitarIndicacao(3);

    await expect(
      service.criarOrcamento(3, marta, {
        descricao: 'Outro prestador',
        valorCentavos: 1000,
      }),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.criarOrcamento(2, marta, {
        descricao: 'Já em andamento',
        valorCentavos: 1000,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('síndico rejeita orçamento pendente com motivo', async () => {
    await service.aprovar(3, ricardo, {
      prioridade: 'ALTA',
      prestadorId: joao.id,
    });
    await aceitarIndicacao(3);
    const criado = await service.criarOrcamento(3, joao, {
      descricao: 'Orçamento caro',
      valorCentavos: 99000,
    });

    const rejeitado = await service.rejeitarOrcamento(
      3,
      criado.orcamento.id,
      ricardo,
      { motivo: 'Valor acima do mercado' },
    );

    expect(rejeitado.orcamento).toMatchObject({
      status: 'REJEITADO',
      motivoRejeicao: 'Valor acima do mercado',
      aprovadoPorId: ricardo.id,
    });
    expect(store.getChamadoPorId(3)?.historico[0]).toMatchObject({
      usuarioId: ricardo.id,
      de: 'REVISADO',
      para: 'REVISADO',
      observacao: 'Orçamento rejeitado: Valor acima do mercado.',
    });
    expect((await service.iniciar(3, joao)).chamado.status).toBe('EM_ANDAMENTO');
  });
});
