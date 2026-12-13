import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  aplicarBootstrap, compilarBackend, iniciarApi, iniciarFrontend, iniciarPostgres,
  projeto, resultados,
} from './ambiente.mjs';

const [modo, ...args] = process.argv.slice(2);
if (!['playwright', 'postman', 'postgres'].includes(modo)) {
  throw new Error('Modo inválido. Use playwright, postman ou postgres.');
}
const qa = join(projeto, 'qa');
const e2e = join(qa, 'e2e');
const cliPlaywright = join(e2e, 'node_modules', '@playwright', 'test', 'cli.js');
const pasta = join(resultados, modo);

function executar(argsNode, { cwd = qa, env = process.env } = {}) {
  return new Promise((resolve, reject) => {
    const filho = spawn(process.execPath, argsNode, { cwd, env, stdio: 'inherit', windowsHide: true });
    const parar = () => filho.kill();
    process.on('SIGINT', parar);
    process.on('SIGTERM', parar);
    const desvincular = () => {
      process.off('SIGINT', parar);
      process.off('SIGTERM', parar);
    };
    filho.once('error', (erro) => {
      desvincular();
      reject(erro);
    });
    filho.once('exit', (codigo) => {
      desvincular();
      resolve(codigo ?? 1);
    });
  });
}

async function executarNewman(apiUrl) {
  const { default: newman } = await import('newman');
  const { run } = await new Promise((resolve, reject) => {
    newman.run({
      collection: join(qa, 'postman', 'Gestao_Chamados.postman_collection.json'),
      environment: join(qa, 'postman', 'Local.postman_environment.json'),
      envVar: [{ key: 'baseUrl', value: apiUrl }],
      reporters: ['cli', 'junit'],
      reporter: { junit: { export: join(pasta, 'newman.xml') } },
      timeoutRequest: 10_000,
      timeoutScript: 10_000,
    }, (erro, sumario) => erro ? reject(erro) : resolve(sumario));
  });
  await writeFile(join(pasta, 'newman.json'), JSON.stringify({
    estatisticas: run.stats,
    requisicoes: run.executions.map(({ item, response, assertions }) => ({
      nome: item.name,
      status: response?.code,
      duracaoMs: response?.responseTime,
      assercoes: assertions?.map(({ assertion, error }) => ({ nome: assertion, aprovada: !error })),
    })),
    falhas: run.failures.map(({ source, error }) => ({ item: source?.name, tipo: error.name, teste: error.test })),
  }, null, 2) + '\n');
  return run.failures.length ? 1 : 0;
}

async function testarAplicacao() {
  const postgres = await iniciarPostgres(pasta);
  let build;
  let api;
  let frontend;
  try {
    await postgres.criarBanco('predial_qa');
    await aplicarBootstrap(postgres, 'predial_qa');
    build = await compilarBackend();
    api = await iniciarApi(build, postgres, 'predial_qa', join(pasta, 'api.log'));

    if (modo === 'playwright') {
      frontend = await iniciarFrontend(api.url, postgres.pasta, join(pasta, 'frontend.log'));
      return await executar([cliPlaywright, 'test', ...args], {
        cwd: e2e,
        env: { ...process.env, PREDIAL_QA_WEB_URL: frontend.url },
      });
    }

    return await executarNewman(api.url);
  } finally {
    // A limpeza das próximas etapas também ocorre se o fechamento de um serviço falhar.
    try {
      await frontend?.encerrar();
    } finally {
      try {
        await api?.encerrar();
      } finally {
        try {
          await build?.limpar();
        } finally {
          await postgres.encerrar();
        }
      }
    }
  }
}

if (modo === 'postgres') {
  await mkdir(pasta, { recursive: true });
  process.exitCode = await executar([
    '--test', '--test-reporter=spec', '--test-reporter=junit',
    '--test-reporter-destination=stdout',
    '--test-reporter-destination=' + join(pasta, 'postgres.xml'),
    ...args,
    join(qa, 'backend', 'postgres', 'postgres.test.mjs'),
  ]);
} else if (modo === 'playwright' && args.some((arg) => arg === '--list' || arg === '--help')) {
  process.exitCode = await executar([cliPlaywright, 'test', ...args], { cwd: e2e });
} else {
  process.exitCode = await testarAplicacao();
}
