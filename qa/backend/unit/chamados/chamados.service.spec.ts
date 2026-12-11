import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IsNull, type Repository } from 'typeorm';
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

function despesaEntidade(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    chamadoId: 2,
    registradoPorId: 4,
    categoria: 'MATERIAL',
    descricao: 'Torneira nova',
    fornecedor: null,
    cnpj: null,
    numeroNota: null,
    serie: null,
    dataEmissao: null,
    valorCentavos: 5000,
    formaPagamento: null,
    pagoPor: null,
    status: 'PENDENTE',
    motivoRejeicao: null,
    aprovadoPorId: null,
    aprovadoEm: null,
    criadoEm: new Date(),
    atualizadoEm: new Date(),
    anexos: [],
    ...overrides,
  };
}

function repoComDespesa(despesa: Record<string, unknown>) {
  return {
    find: async () => [],
    findOne: async () => despesa,
    save: async (e: Record<string, unknown>) => e,
    create: async (e: Record<string, unknown>) => e,
    delete: async () => ({ affected: 1 }),
  } as any;
}

describe('ChamadosService', () => {
  let store: StoreService;
  let service: ChamadosService;
  let ana: UsuarioInterno;
  let joao: UsuarioInterno;
  let marta: UsuarioInterno;
  let ricardo: UsuarioInterno;
  let tiago: UsuarioInterno;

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
    tiago = store.getUsuarioInternoPorId(6)!;
  });

  afterEach(() => vi.unstubAllEnvs());

  function aceitarIndicacao(chamadoId: number, usuario = joao) {
    return responderComRepositorios(() =>
      service.responderAtribuicao(chamadoId, usuario, { aceitar: true }),
    );
  }

  it('cria chamado em AGUARDANDO_APROVACAO sem prioridade/prestador', async () => {
    const res = await service.criar(ana, {
      titulo: 'Torneira pingando',
      descricao: 'Cozinha do ap 204',
      categoria: 'HIDRAULICA',
      local: { predio: 'Bloco A', andar: '2º andar', sala: '204' },
    });
    expect(res.chamado).toMatchObject({
      id: 6,
      status: 'AGUARDANDO_APROVACAO',
      prioridade: null,
      classificacao: null,
      prestadorId: null,
      criadoPorId: 1,
      solucao: null,
    });
    expect(res.chamado.historico).toHaveLength(1);
    expect(res.chamado.historico[0]).toMatchObject({
      de: null,
      para: 'AGUARDANDO_APROVACAO',
      usuarioId: 1,
    });
  });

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

  it('reagenda a classificação ao abrir um chamado pendente', async () => {
    const chamado = store.getChamadoPorId(1)!;
    store.salvarChamado({ ...chamado, classificacao: null });

    await service.obterPorId(1, ana);

    await vi.waitFor(() => {
      expect(store.getChamadoPorId(1)?.classificacao).toBeTruthy();
    });
  });

  it('busca um local persistido sem andar nem sala usando IS NULL', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('VITEST', undefined);
    const dados = {
      titulo: 'Torneira pingando',
      descricao: 'Vazamento na área comum',
      categoria: 'HIDRAULICA' as const,
      local: { predio: 'Bloco A' },
    };
    const local = { id: 10, predio: 'Bloco A', andar: null, sala: null };
    const localRepo = { findOne: vi.fn().mockResolvedValue(local) } as any;
    const momento = new Date();
    const repo = {
      create: (entidade: object) => entidade,
      save: async (entidade: object) => ({ ...entidade, id: 6 }),
      update: vi.fn().mockResolvedValue({ affected: 1 }),
      findOne: async () => ({
        ...dados,
        id: 6,
        local,
        criadoPor: { ...ana, papel: ana.role, criadoEm: momento },
        criadoEm: momento,
        atualizadoEm: momento,
      }),
    } as any;
    const dataSource = { transaction: async (fn: any) => fn({ getRepository: () => repo }) } as any;
    const persistente = new ChamadosService(store, repo, repo, localRepo, repo, repo, repo, repo, dataSource);

    const resultado = await persistente.criar(ana, dados);

    expect(localRepo.findOne).toHaveBeenCalledWith({
      where: { predio: 'Bloco A', andar: IsNull(), sala: IsNull() },
    });
    expect(resultado.chamado.local).toMatchObject({ predio: 'Bloco A' });
    await vi.waitFor(() => expect(repo.update).toHaveBeenCalled());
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

  it('condômino vê apenas os próprios chamados e nunca REVISADO', async () => {
    const res = await service.listar(ana, {});
    expect(res.chamados.map((c: any) => c.id)).toEqual([1, 3, 5]);
  });

  it('prestador vê REVISADO e os próprios atribuídos', async () => {
    const res = await service.listar(joao, {});
    expect(res.chamados.map((c: any) => c.id).sort((a: number, b: number) => a - b)).toEqual([1, 4]);
  });

  it('síndico e administrador vêem todos os chamados', async () => {
    expect((await service.listar(ricardo, {})).chamados).toHaveLength(5);
    expect((await service.listar(tiago, {})).chamados).toHaveLength(5);
  });

  it('obterPorId esconde chamado alheio do condômino (404)', async () => {
    await expect(service.obterPorId(2, ana)).rejects.toThrow(NotFoundException);
    await expect(service.obterPorId(999, ana)).rejects.toThrow(NotFoundException);
    expect((await service.obterPorId(1, ana)).chamado.id).toBe(1);
  });

  it('só permite iniciar e concluir depois do aceite do prestador indicado', async () => {
    const aprovado = await service.aprovar(3, ricardo, {
      prioridade: 'ALTA',
      prestadorId: 3,
    });
    expect(aprovado.chamado).toMatchObject({
      status: 'AGUARDANDO_ACEITE',
      prioridade: 'ALTA',
      prestadorId: 3,
    });
    expect(aprovado.chamado.historico[0]).toMatchObject({
      usuarioId: ricardo.id,
      de: 'AGUARDANDO_APROVACAO',
      para: 'AGUARDANDO_ACEITE',
      observacao:
        'Indicação enviada ao prestador (pendente de aceite). Prioridade: ALTA.',
    });

    await expect(service.iniciar(3, joao)).rejects.toThrow(
      'Apenas chamados revisados podem ser iniciados.',
    );
    await expect(aceitarIndicacao(3, ricardo)).rejects.toThrow(ForbiddenException);
    await expect(aceitarIndicacao(3, marta)).rejects.toThrow(ForbiddenException);
    expect(store.getChamadoPorId(3)).toEqual(aprovado.chamado);

    const aceito = await aceitarIndicacao(3);
    expect(aceito.chamado).toMatchObject({
      status: 'REVISADO',
      prioridade: 'ALTA',
      prestadorId: 3,
    });
    expect(aceito.chamado.historico[0]).toMatchObject({
      usuarioId: joao.id,
      de: 'AGUARDANDO_ACEITE',
      para: 'REVISADO',
      observacao: 'Prestador aceitou a indicação.',
    });
    expect(aceito.chamado.historico.slice(1).map(({ id }) => id)).toEqual(
      aprovado.chamado.historico.map(({ id }) => id),
    );
    expect(store.getChamadoPorId(3)?.historico.slice(1)).toEqual(aprovado.chamado.historico);

    const iniciado = await service.iniciar(3, joao);
    expect(iniciado.chamado.status).toBe('EM_ANDAMENTO');

    const concluido = await service.concluir(3, joao, {
      descricao: 'Peça trocada',
      materiais: '1 válvula',
    });
    expect(concluido.chamado.status).toBe('CONCLUIDO');
    expect(concluido.chamado.solucao).toEqual({
      descricao: 'Peça trocada',
      materiais: '1 válvula',
    });
    expect(concluido.chamado.historico).toHaveLength(5);
    expect(concluido.chamado.historico.map(({ para }) => para)).toEqual([
      'CONCLUIDO', 'EM_ANDAMENTO', 'REVISADO', 'AGUARDANDO_ACEITE', 'AGUARDANDO_APROVACAO',
    ]);
  });

  it('aprovar com prestador inexistente ou não-prestador retorna 400', async () => {
    await expect(
      service.aprovar(3, ricardo, { prioridade: 'ALTA', prestadorId: 1 }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.aprovar(3, ricardo, { prioridade: 'ALTA', prestadorId: 999 }),
    ).rejects.toThrow(BadRequestException);
  });

  it('aprovar fora do estado AGUARDANDO_APROVACAO retorna 400', async () => {
    await expect(
      service.aprovar(1, ricardo, { prioridade: 'ALTA', prestadorId: 3 }),
    ).rejects.toThrow(BadRequestException);
  });

  it('iniciar fora de REVISADO retorna 400', async () => {
    await expect(service.iniciar(3, ricardo)).rejects.toThrow(BadRequestException);
  });

  it('prestador não atribuído não pode iniciar REVISADO sem dono', async () => {
    await expect(service.iniciar(4, marta)).rejects.toThrow(ForbiddenException);
  });

  it('síndico inicia revisado sem dono e administrador inicia indicação após aceite', async () => {
    expect((await service.iniciar(4, ricardo)).chamado.status).toBe('EM_ANDAMENTO');
    expect((await service.listar(tiago, {})).chamados).toHaveLength(5);
    const indicado = await service.aprovar(5, ricardo, {
      prioridade: 'BAIXA',
      prestadorId: 3,
    });
    expect(indicado.chamado.status).toBe('AGUARDANDO_ACEITE');
    await expect(service.iniciar(5, tiago)).rejects.toThrow(
      'Apenas chamados revisados podem ser iniciados.',
    );
    expect((await aceitarIndicacao(5)).chamado.status).toBe('REVISADO');
    expect((await service.iniciar(5, tiago)).chamado.status).toBe('EM_ANDAMENTO');
  });

  it('concluir de outro (não atribuído) retorna 403', async () => {
    await expect(
      service.concluir(2, joao, { descricao: 'x', materiais: 'y' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('administrador pode concluir qualquer EM_ANDAMENTO', async () => {
    const res = await service.concluir(2, tiago, {
      descricao: 'Vazamento resolvido',
      materiais: 'vedante',
    });
    expect(res.chamado.status).toBe('CONCLUIDO');
  });

  it('filtra por status, categoria, prestador, prédio, busca e período', async () => {
    expect((await service.listar(tiago, { status: 'CONCLUIDO' })).chamados.map((c: any) => c.id)).toEqual([1]);
    expect((await service.listar(tiago, { categoria: 'ELETRICA' })).chamados.map((c: any) => c.id)).toEqual([1]);
    expect((await service.listar(tiago, { prestadorId: 4 })).chamados.map((c: any) => c.id)).toEqual([2]);
    expect((await service.listar(tiago, { predio: 'Bloco B' })).chamados.map((c: any) => c.id)).toEqual([4]);
    expect((await service.listar(tiago, { q: 'vazamento' })).chamados.map((c: any) => c.id)).toEqual([2]);
    expect((await service.listar(tiago, { q: 'recepção' })).chamados.map((c: any) => c.id)).toEqual([4]);
    const de = new Date(Date.now() - 6 * 3_600_000).toISOString();
    const ate = new Date(Date.now() - 3 * 3_600_000).toISOString();
    expect((await service.listar(tiago, { de, ate })).chamados.map((c: any) => c.id)).toEqual([5]);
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

  it('permite conclusão direta quando não há despesas', async () => {
    const res = await service.concluir(2, marta, {
      descricao: 'Vazamento resolvido',
      materiais: 'vedante',
    });
    expect(res.chamado.status).toBe('CONCLUIDO');
  });

  it('permite conclusão quando as despesas já foram aprovadas ou rejeitadas', async () => {
    store.salvarDespesa({
      id: 1,
      chamadoId: 2,
      registradoPorId: 4,
      categoria: 'MATERIAL',
      descricao: 'Torneira nova',
      valorCentavos: 5000,
      status: 'APROVADA',
      criadoEm: new Date().toISOString(),
      atualizadoEm: new Date().toISOString(),
      anexos: [],
    });

    const res = await service.concluir(2, marta, {
      descricao: 'Vazamento resolvido',
      materiais: 'vedante',
    });
    expect(res.chamado.status).toBe('CONCLUIDO');
  });

  it('síndico aprova despesa pendente', async () => {
    const despesa = despesaEntidade();
    const repo = repoComDespesa(despesa);
    const svc = new ChamadosService(store, repo, repo, repo, repo, repo, repo, {} as any);

    const res = await svc.aprovarDespesa(2, 1, ricardo);

    expect(res.despesa).toMatchObject({
      id: 1,
      status: 'APROVADA',
      aprovadoPorId: ricardo.id,
    });
  });

  it('administrador rejeita despesa pendente com motivo', async () => {
    const despesa = despesaEntidade();
    const repo = repoComDespesa(despesa);
    const svc = new ChamadosService(store, repo, repo, repo, repo, repo, repo, {} as any);

    const res = await svc.rejeitarDespesa(2, 1, tiago, {
      motivo: 'Valor divergente da nota fiscal',
    });

    expect(res.despesa).toMatchObject({
      id: 1,
      status: 'REJEITADA',
      aprovadoPorId: tiago.id,
      motivoRejeicao: 'Valor divergente da nota fiscal',
    });
  });

  it('administrador remove despesa pendente', async () => {
    const despesa = despesaEntidade();
    const repo = repoComDespesa(despesa);
    const svc = new ChamadosService(store, repo, repo, repo, repo, repo, repo, {} as any);

    await expect(svc.removerDespesa(2, 1, tiago)).resolves.toEqual({ ok: true });
  });

  it('condômino não pode aprovar despesa', async () => {
    const despesa = despesaEntidade();
    const repo = repoComDespesa(despesa);
    const svc = new ChamadosService(store, repo, repo, repo, repo, repo, repo, {} as any);

    await expect(svc.aprovarDespesa(2, 1, ana)).rejects.toThrow(ForbiddenException);
  });

  it('prestador não pode rejeitar despesa', async () => {
    const despesa = despesaEntidade();
    const repo = repoComDespesa(despesa);
    const svc = new ChamadosService(store, repo, repo, repo, repo, repo, repo, {} as any);

    await expect(
      svc.rejeitarDespesa(2, 1, joao, { motivo: 'x' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('não aprova despesa que não está pendente', async () => {
    const despesa = despesaEntidade({ status: 'APROVADA' });
    const repo = repoComDespesa(despesa);
    const svc = new ChamadosService(store, repo, repo, repo, repo, repo, repo, repo, {} as any);

    await expect(svc.aprovarDespesa(2, 1, ricardo)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('síndico recusa chamado aguardando aprovação com motivo e registra histórico', async () => {
    const res = await service.recusar(3, ricardo, {
      motivo: 'Solicitação em duplicidade',
    });

    expect(res.chamado.status).toBe('RECUSADO');
    expect(res.chamado.historico[0]).toMatchObject({
      de: 'AGUARDANDO_APROVACAO',
      para: 'RECUSADO',
      observacao: 'Recusado: Solicitação em duplicidade',
    });
  });

  it('recusa falha com motivo vazio ou chamado fora de AGUARDANDO_APROVACAO', async () => {
    await expect(
      service.recusar(3, ricardo, { motivo: '   ' }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.recusar(1, ricardo, { motivo: 'Já concluído' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('após o aceite, orçamento pendente bloqueia início até a aprovação (RN05)', async () => {
    await service.aprovar(3, ricardo, {
      prioridade: 'MEDIA',
      prestadorId: joao.id,
    });
    const proposta = {
      descricao: 'Troca de compressor',
      valorCentavos: 45000,
    };
    await expect(service.criarOrcamento(3, joao, proposta)).rejects.toThrow(
      'Orçamentos só podem ser enviados em chamados revisados.',
    );
    await aceitarIndicacao(3);
    const criado = await service.criarOrcamento(3, joao, proposta);
    expect(criado.orcamento).toMatchObject({
      chamadoId: 3,
      prestadorId: joao.id,
      status: 'PENDENTE',
      valorCentavos: 45000,
    });

    // RN05: não permite iniciar enquanto existir orçamento pendente
    const inicioBloqueado = service.iniciar(3, joao);
    await expect(inicioBloqueado).rejects.toThrow(BadRequestException);
    await expect(inicioBloqueado).rejects.toThrow(
      'Aprove ou rejeite os orçamentos pendentes antes de iniciar o chamado.',
    );

    const aprovado = await service.aprovarOrcamento(3, criado.orcamento.id, ricardo);
    expect(aprovado.orcamento).toMatchObject({
      status: 'APROVADO',
      aprovadoPorId: ricardo.id,
    });
    expect(store.getChamadoPorId(3)?.historico[0]).toMatchObject({
      usuarioId: ricardo.id,
      de: 'REVISADO',
      para: 'REVISADO',
      observacao: 'Orçamento aprovado: Troca de compressor.',
    });

    const iniciado = await service.iniciar(3, joao);
    expect(iniciado.chamado.status).toBe('EM_ANDAMENTO');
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
