import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import {
  aplicarBootstrap, compilarBackend, iniciarApi, iniciarPostgres, projeto, resultados,
} from '../../support/ambiente.mjs';

const logs = join(resultados, 'postgres');
const sql = join(projeto, 'db');
const senhaSeed = '123456';
let postgres;
let build;

before(async () => {
  postgres = await iniciarPostgres(logs);
  build = await compilarBackend();
});

after(async () => {
  try {
    await build?.limpar();
  } finally {
    await postgres?.encerrar();
  }
});

async function baseComSeed(nome) {
  await postgres.criarBanco(nome);
  await aplicarBootstrap(postgres, nome);
}

async function apiDeTeste(t, banco, opcoes, readiness) {
  const api = await iniciarApi(build, postgres, banco, join(logs, banco + '.log'), opcoes, readiness);
  t.after(() => api.encerrar());
  return api;
}

function sessao(getUrl) {
  let cookie;
  async function requisitar(metodo, rota, esperado, dados) {
    const cabecalhos = new Headers();
    if (cookie) cabecalhos.set('cookie', cookie);
    const opcoes = {
      method: metodo, headers: cabecalhos, signal: AbortSignal.timeout(10_000),
    };
    if (metodo !== 'GET' && dados !== undefined) {
      cabecalhos.set('content-type', 'application/json');
      opcoes.body = JSON.stringify(dados);
    }
    const resposta = await fetch(getUrl() + '/api' + rota, opcoes);
    assert.equal(resposta.status, esperado, metodo + ' ' + rota);
    const novoCookie = resposta.headers.getSetCookie().find((valor) => valor.startsWith('predial_sessao='));
    if (novoCookie) cookie = novoCookie.split(';', 1)[0];
    return resposta.status === 204 ? undefined : resposta.json();
  }
  return {
    async entrar(email) {
      const { usuario } = await requisitar('POST', '/auth/login', 200, { email, senha: senhaSeed });
      assert.ok(cookie, 'O login criou a sessão');
      return usuario;
    },
    requisitar,
  };
}

async function cadastrar(getUrl, nome) {
  const cliente = sessao(getUrl);
  const { usuario } = await cliente.requisitar('POST', '/auth/register', 201, {
    nome, email: randomUUID() + '@example.test', senha: randomUUID(),
  });
  assert.equal(usuario.condominioId, null);
  return { cliente, usuario };
}

async function vincular(morador, gestor, codigoConvite) {
  const { solicitacao } = await morador.cliente.requisitar('POST', '/solicitacoes/entrar', 201, {
    tipo: 'CONDOMINO', codigoConvite,
  });
  assert.equal(solicitacao.status, 'PENDENTE');
  const aprovada = await gestor.requisitar('POST', '/solicitacoes/' + solicitacao.id + '/aprovar', 201, {
    papel: 'CONDOMINO',
  });
  assert.equal(aprovada.solicitacao.status, 'APROVADA');
  assert.equal(aprovada.usuario.id, morador.usuario.id);
  assert.equal(aprovada.usuario.condominioId, solicitacao.condominioId);
}

async function abrirChamado(cliente, titulo) {
  const { chamado } = await cliente.requisitar('POST', '/chamados', 201, {
    titulo, descricao: 'Manutenção elétrica fictícia para integração.',
    categoria: 'ELETRICA', local: { predio: 'Bloco de QA' },
  });
  assert.equal(chamado.status, 'AGUARDANDO_APROVACAO');
  return '/chamados/' + chamado.id;
}

void test('bootstrap cria schema e o seed mantém os mesmos registros na reaplicação', async () => {
  const banco = 'qa_bootstrap';
  await baseComSeed(banco);
  const contagens = "SELECT count(*) FROM usuarios; SELECT count(*) FROM condominios;";
  const antes = (await postgres.psql(banco, ['-Atc', contagens])).stdout.trim();
  assert.equal(antes.replaceAll('\r', ''), '10\n1');
  await aplicarBootstrap(postgres, banco);
  assert.equal((await postgres.psql(banco, ['-Atc', contagens])).stdout.trim(), antes);
});

void test('ciclo financeiro e sessão sobrevivem ao reinício da API de Chamados', async (t) => {
  const banco = 'qa_financeiro';
  await baseComSeed(banco);
  const token = randomUUID();
  const financeiro = await iniciarApi(build, postgres, banco, join(logs, banco + '-servico.log'), {
    APP_SERVICE: 'financeiro', FINANCEIRO_TOKEN: token,
  });
  const opcoes = { FINANCEIRO_URL: financeiro.url, FINANCEIRO_TOKEN: token };
  let api;
  t.after(async () => {
    try {
      await api?.encerrar();
    } finally {
      await financeiro.encerrar();
    }
  });
  api = await iniciarApi(build, postgres, banco, join(logs, banco + '-chamados.log'), opcoes);
  const morador = sessao(() => api.url);
  const sindico = sessao(() => api.url);
  const prestador = sessao(() => api.url);
  const titular = await morador.entrar('ana@predial.com');
  await sindico.entrar('ricardo@predial.com');
  const prestadorId = (await prestador.entrar('joao@predial.com')).id;
  const rota = await abrirChamado(morador, 'Chamado para testar persistência');

  const indicacao = await sindico.requisitar('POST', rota + '/aprovar', 201, { prioridade: 'ALTA', prestadorId });
  assert.equal(indicacao.chamado.status, 'AGUARDANDO_ACEITE');
  assert.equal(indicacao.chamado.prestadorId, prestadorId);
  const proposta = { descricao: 'Reparo elétrico de teste', valorCentavos: 12000 };
  await prestador.requisitar('POST', rota + '/orcamentos', 400, proposta);
  const aceite = await prestador.requisitar('POST', rota + '/resposta-atribuicao', 201, { aceitar: true });
  assert.equal(aceite.chamado.status, 'REVISADO');

  const { orcamento } = await prestador.requisitar('POST', rota + '/orcamentos', 201, proposta);
  assert.equal(orcamento.status, 'PENDENTE');
  await prestador.requisitar('POST', rota + '/iniciar', 400);
  const orcamentoAprovado = await sindico.requisitar('POST', rota + '/orcamentos/' + orcamento.id + '/aprovar', 201);
  assert.equal(orcamentoAprovado.orcamento.status, 'APROVADO');
  const iniciado = await prestador.requisitar('POST', rota + '/iniciar', 201);
  assert.equal(iniciado.chamado.status, 'EM_ANDAMENTO');

  const { despesa } = await prestador.requisitar('POST', rota + '/despesas', 201, {
    categoria: 'MATERIAL', descricao: 'Luminária fictícia', valorCentavos: 9500,
  });
  assert.equal(despesa.status, 'PENDENTE');
  const solucao = { descricao: 'Luminária substituída e testada.', materiais: '1 luminária' };
  await prestador.requisitar('POST', rota + '/concluir', 400, solucao);
  const despesaAprovada = await sindico.requisitar('POST', rota + '/despesas/' + despesa.id + '/aprovar', 201);
  assert.equal(despesaAprovada.despesa.status, 'APROVADA');
  const concluido = await prestador.requisitar('POST', rota + '/concluir', 201, solucao);
  assert.equal(concluido.chamado.status, 'CONCLUIDO');

  await api.encerrar();
  api = await iniciarApi(build, postgres, banco, join(logs, banco + '-reinicio.log'), opcoes);
  const { usuario } = await morador.requisitar('GET', '/me', 200);
  const { chamado } = await morador.requisitar('GET', rota, 200);
  assert.equal(usuario.id, titular.id);
  assert.equal(chamado.status, 'CONCLUIDO');
  assert.deepEqual(chamado.solucao, solucao);
  const estados = new Set(chamado.historico.map((registro) => registro.para));
  for (const status of ['AGUARDANDO_APROVACAO', 'AGUARDANDO_ACEITE', 'REVISADO', 'EM_ANDAMENTO', 'CONCLUIDO']) {
    assert.ok(estados.has(status), 'Histórico deve conter ' + status);
  }
  const despesas = await sindico.requisitar('GET', rota + '/despesas', 200);
  assert.ok(despesas.despesas.some((item) => item.id === despesa.id && item.status === 'APROVADA'));
});

void test('recusa e desvínculo devolvem o chamado para candidatura no banco', async (t) => {
  const banco = 'qa_reabertura';
  await baseComSeed(banco);
  const api = await apiDeTeste(t, banco);
  const getUrl = () => api.url;
  const morador = sessao(getUrl);
  const sindico = sessao(getUrl);
  const primeiro = sessao(getUrl);
  const segundo = sessao(getUrl);
  await morador.entrar('ana@predial.com');
  await sindico.entrar('ricardo@predial.com');
  const primeiroId = (await primeiro.entrar('joao@predial.com')).id;
  const segundoId = (await segundo.entrar('marta@predial.com')).id;
  const rota = await abrirChamado(morador, 'Chamado recusado pelo prestador');

  await sindico.requisitar('POST', rota + '/aprovar', 201, { prioridade: 'ALTA', prestadorId: primeiroId });
  await primeiro.requisitar('POST', rota + '/resposta-atribuicao', 201, { aceitar: false });
  const recusado = (await sindico.requisitar('GET', rota, 200)).chamado;
  assert.equal(recusado.status, 'REVISADO');
  assert.equal(recusado.prestadorId ?? null, null);
  await sindico.requisitar('POST', rota + '/iniciar', 400);

  await segundo.requisitar('POST', rota + '/candidaturas', 201, {});
  await primeiro.requisitar('POST', rota + '/candidaturas', 201, {});
  const propria = await segundo.requisitar('GET', rota + '/candidaturas', 200);
  assert.deepEqual(propria.candidaturas.map((c) => c.prestadorId), [segundoId]);
  const todas = await sindico.requisitar('GET', rota + '/candidaturas', 200);
  assert.equal(todas.candidaturas.length, 2);

  await sindico.requisitar('POST', rota + '/candidaturas/' + segundoId + '/aprovar', 201);
  await sindico.requisitar('POST', '/usuarios/' + segundoId + '/desvincular', 201, { forcar: true });
  const reaberto = (await sindico.requisitar('GET', rota, 200)).chamado;
  assert.equal(reaberto.status, 'REVISADO');
  assert.equal(reaberto.prestadorId ?? null, null);
});

void test('gestores consultam somente seu condomínio e desvínculo atualiza a sessão', async (t) => {
  const banco = 'qa_condominios';
  await baseComSeed(banco);
  const api = await apiDeTeste(t, banco);
  const getUrl = () => api.url;
  const admin = sessao(getUrl);
  const gestorOriginal = sessao(getUrl);
  await admin.entrar('tiago@predial.com');
  const original = await gestorOriginal.entrar('ricardo@predial.com');
  const { condominio } = await admin.requisitar('POST', '/condominios', 201, { nome: 'Condomínio fictício B' });
  const gestorB = await cadastrar(getUrl, 'Gestor fictício B');
  await admin.requisitar('PATCH', '/condominios/' + condominio.id + '/gestor', 200, {
    usuarioId: gestorB.usuario.id,
  });
  const { usuario: promovido } = await gestorB.cliente.requisitar('GET', '/me', 200);
  assert.equal(promovido.role, 'SINDICO');
  assert.equal(promovido.condominioId, condominio.id);

  const moradorB = await cadastrar(getUrl, 'Morador fictício B');
  await vincular(moradorB, gestorB.cliente, condominio.codigoConvite);
  const rota = await abrirChamado(moradorB.cliente, 'Chamado do condomínio fictício B');
  const { chamado } = await gestorB.cliente.requisitar('GET', rota, 200);
  const chamadosA = await gestorOriginal.requisitar('GET', '/chamados', 200);
  assert.ok(chamadosA.chamados.length > 0, 'A listagem inclui a massa do próprio condomínio');
  assert.equal(chamadosA.chamados.some((item) => item.id === chamado.id), false);

  const usuariosA = await gestorOriginal.requisitar('GET', '/usuarios', 200);
  assert.ok(usuariosA.usuarios.length > 0);
  assert.ok(usuariosA.usuarios.every((u) => u.condominioId === original.condominioId));
  const usuariosB = await gestorB.cliente.requisitar('GET', '/usuarios', 200);
  assert.ok(usuariosB.usuarios.some((u) => u.id === moradorB.usuario.id));
  assert.ok(usuariosB.usuarios.every((u) => u.condominioId === condominio.id));
  await gestorB.cliente.requisitar('POST', '/usuarios/' + moradorB.usuario.id + '/desvincular', 201, {});
  const perfil = await moradorB.cliente.requisitar('GET', '/me', 200);
  assert.equal(perfil.usuario.condominioId, null);
});

void test('a ordem documentada no guia do Supabase provisiona uma base nova', async () => {
  const banco = 'qa_guia';
  await postgres.criarBanco(banco);
  const guia = await readFile(join(sql, 'DEPLOY_NUVEM_SUPABASE.md'), 'utf-8');
  const arquivos = Array.from(guia.matchAll(/^\s*Invoke-Expression "\$base db\/([\w.]+\.sql)"/gm), (m) => m[1]);
  assert.ok(arquivos.includes('07_seed_demo.sql'), 'A sequência documentada inclui o seed');
  await postgres.psql(banco, arquivos.flatMap((nome) => ['-f', nome]));
  const { stdout } = await postgres.psql(banco, ['-Atc', 'SELECT count(*) FROM condominios']);
  assert.equal(stdout.trim(), '1');
});

void test('migração inicial vincula dados legados e preserva desvínculo na reaplicação', async () => {
  const banco = 'qa_legado_condominio';
  await postgres.criarBanco(banco);
  await postgres.psql(banco, ['-f', '01_tipos.sql', '-f', '02_tabelas.sql']);
  await postgres.psql(banco, ['-c', `
    INSERT INTO usuarios (nome, email, papel, senha_hash)
      VALUES ('Morador legado', 'legado@example.test', 'CONDOMINO', 'hash');
    INSERT INTO locais (predio) VALUES ('Bloco legado');
    INSERT INTO chamados (titulo, descricao, categoria, local_id, criado_por_id)
      VALUES ('Chamado legado', 'Teste', 'ELETRICA', 1, 1);
  `]);
  await postgres.psql(banco, ['-f', '15_condominios.sql']);
  const consulta = `SELECT u.condominio_id, l.condominio_id, c.condominio_id
    FROM usuarios u CROSS JOIN locais l CROSS JOIN chamados c WHERE u.id = 1`;
  assert.equal((await postgres.psql(banco, ['-Atc', consulta])).stdout.trim(), '1|1|1');
  await postgres.psql(banco, ['-c', 'UPDATE usuarios SET condominio_id = NULL WHERE id = 1']);
  await postgres.psql(banco, ['-f', '15_condominios.sql']);
  assert.equal((await postgres.psql(banco, ['-Atc', consulta])).stdout.trim(), '|1|1');
});

void test('health sinaliza schema incompleto quando a migração de condomínios falta', async (t) => {
  const banco = 'qa_schema_incompleto';
  await postgres.criarBanco(banco);
  const bootstrap = await readFile(join(sql, 'scripts', 'inicializar-compose.sql'), 'utf-8');
  const arquivos = Array.from(bootstrap.matchAll(/^\\i \/provisionamento\/([\w.]+\.sql)$/gm), (m) => m[1]);
  assert.ok(arquivos.includes('15_condominios.sql'));
  await postgres.psql(banco, arquivos
    .filter((nome) => nome !== '15_condominios.sql' && nome !== '07_seed_demo.sql')
    .flatMap((nome) => ['-f', nome]));
  const api = await apiDeTeste(t, banco, {}, { aceitaSchemaIncompleto: true });
  const resposta = await fetch(api.url + '/api/health', { signal: AbortSignal.timeout(5000) });
  assert.equal(resposta.status, 503);
  assert.equal((await resposta.json()).schema, 'incomplete');
});

void test('atualização documentada preserva contas cadastradas ou desvinculadas sem condomínio', async (t) => {
  const banco = 'qa_reaplicacao';
  await baseComSeed(banco);
  const api = await apiDeTeste(t, banco);
  const getUrl = () => api.url;
  const gestor = sessao(getUrl);
  const admin = sessao(getUrl);
  const { condominioId } = await gestor.entrar('ricardo@predial.com');
  await admin.entrar('tiago@predial.com');
  const { condominios } = await admin.requisitar('GET', '/condominios', 200);
  const { codigoConvite } = condominios.find((c) => c.id === condominioId);
  const cadastro = await cadastrar(getUrl, 'Cadastro sem condomínio');
  const desvinculado = await cadastrar(getUrl, 'Cadastro para desvincular');
  await vincular(desvinculado, gestor, codigoConvite);
  await gestor.requisitar('POST', '/usuarios/' + desvinculado.usuario.id + '/desvincular', 201, {});
  const lerVinculos = async () => Promise.all([cadastro, desvinculado].map(async ({ cliente }) => (
    (await cliente.requisitar('GET', '/me', 200)).usuario.condominioId
  )));
  assert.deepEqual(await lerVinculos(), [null, null], 'Vínculos antes da reaplicação');

  const readme = await readFile(join(projeto, 'README.md'), 'utf-8');
  const sequencia = /^Get-Content -Raw (db\/[^|\r\n]+)\|/m.exec(readme);
  assert.ok(sequencia, 'O README registra a sequência de atualização do volume');
  const arquivos = sequencia[1].trim().split(',').map((p) => p.trim().replace(/^db\//, ''));
  assert.ok(arquivos.includes('15_condominios.sql'));
  await postgres.psql(banco, ['--single-transaction', ...arquivos.flatMap((nome) => ['-f', nome])]);
  assert.deepEqual(await lerVinculos(), [null, null], 'Vínculos depois da reaplicação');
});
