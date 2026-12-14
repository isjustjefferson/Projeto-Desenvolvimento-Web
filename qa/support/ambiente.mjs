import { execFile, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { open, mkdir, mkdtemp, readFile, realpath, rm, unlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

export const projeto = fileURLToPath(new URL('../../', import.meta.url));
export const resultados = join(projeto, 'qa', 'test-results');
const backend = join(projeto, 'backend');
const db = join(projeto, 'db');
const rodar = promisify(execFile);
const usuario = 'predial_qa';
const host = '127.0.0.1';
const prefixo = 'predial-qa-';

const ambienteLimpo = Object.fromEntries(Object.entries(process.env).filter(
  ([nome]) => !/^(PG|DB_|DATABASE_URL$|VITEST$|APP_SERVICE$|FINANCEIRO_|CRITICIDADE_IA_|OCR_WORKER_|AUTH_COOKIE_|NODE_OPTIONS$)/i.test(nome),
));

function binPg(nome) {
  const executavel = process.platform === 'win32' ? nome + '.exe' : nome;
  const diretorio = process.env.PREDIAL_QA_PG_BIN;
  return diretorio ? join(diretorio, executavel) : executavel;
}

async function portaLocal() {
  const sonda = createServer();
  await new Promise((resolve, reject) => {
    sonda.once('error', reject);
    sonda.listen({ host, port: 0, exclusive: true }, resolve);
  });
  const { port } = sonda.address();
  await new Promise((resolve, reject) => {
    sonda.close((erro) => erro ? reject(erro) : resolve());
  });
  return port;
}

async function temporarioEm(pai) {
  return mkdtemp(join(await realpath(pai), prefixo));
}

async function limparTemporario(diretorio, pai) {
  const alvo = await realpath(diretorio);
  if (dirname(alvo) !== await realpath(pai) || !basename(alvo).startsWith(prefixo)) {
    throw new Error('O diretório a limpar precisa ser o temporário desta execução.');
  }
  await rm(alvo, { recursive: true, force: true, maxRetries: 4, retryDelay: 150 });
}

async function iniciarProcesso(exe, args, { cwd, env, log }) {
  const saida = await open(log, 'w');
  try {
    const filho = spawn(exe, args, {
      cwd,
      env,
      stdio: ['ignore', saida.fd, saida.fd],
      windowsHide: true,
    });
    const saiu = new Promise((resolve, reject) => {
      filho.once('error', reject);
      filho.once('exit', (code, signal) => resolve({ code, signal }));
    });
    // A promessa também é consultada durante a parada depois de outros awaits.
    saiu.catch(() => {});
    await new Promise((resolve, reject) => {
      filho.once('spawn', resolve);
      filho.once('error', reject);
    });
    return { filho, saiu };
  } finally {
    await saida.close();
  }
}

async function aguardarServico({ filho }, validar, log) {
  for (let tentativa = 0; tentativa < 100; tentativa++) {
    if (filho.exitCode !== null || filho.signalCode !== null) break;
    if (await validar()) return;
    await esperar(300);
  }
  throw new Error('O serviço de QA não ficou pronto. Consulte ' + log);
}

export async function iniciarPostgres(pastaResultados) {
  await mkdir(pastaResultados, { recursive: true });
  const pasta = await temporarioEm(tmpdir());
  const cluster = join(pasta, 'dados');
  const senha = randomBytes(24).toString('hex');
  const arquivoSenha = join(pasta, 'initdb.pw');
  const log = join(pastaResultados, 'postgres.log');
  let processo;

  async function encerrar() {
    if (processo && processo.filho.exitCode === null && processo.filho.signalCode === null) {
      await rodar(binPg('pg_ctl'), ['-D', cluster, 'stop', '-m', 'fast', '-w', '-t', '15'], {
        env: ambienteLimpo,
        windowsHide: true,
        timeout: 20_000,
      });
      await processo.saiu;
    }
    await limparTemporario(pasta, tmpdir());
  }

  try {
    await writeFile(arquivoSenha, senha + '\n', { mode: 0o600 });
    try {
      await rodar(binPg('initdb'), [
        '-D', cluster, '-U', usuario, '--auth=scram-sha-256',
        '--locale=C', '--encoding=UTF8', '--pwfile=' + arquivoSenha,
      ], { env: ambienteLimpo, windowsHide: true, timeout: 60_000 });
    } finally {
      await unlink(arquivoSenha);
    }
    const porta = await portaLocal();
    processo = await iniciarProcesso(binPg('postgres'), ['-D', cluster, '-h', host, '-p', String(porta)], {
      cwd: pasta, env: ambienteLimpo, log,
    });

    async function psql(banco, args, cwd = db) {
      return rodar(binPg('psql'), [
        '-X', '-w', '-h', host, '-p', String(porta), '-U', usuario, '-d', banco,
        '-v', 'ON_ERROR_STOP=1', ...args,
      ], { cwd, env: { ...ambienteLimpo, PGPASSWORD: senha }, windowsHide: true, timeout: 60_000 });
    }
    await aguardarServico(processo, async () => {
      try {
        await psql('postgres', ['-Atc', 'SELECT 1']);
        return true;
      } catch {
        return false;
      }
    }, log);

    return {
      pasta,
      psql,
      encerrar,
      async criarBanco(nome) {
        if (!/^[a-z][a-z0-9_]*$/.test(nome)) throw new Error('Nome de banco de QA inválido.');
        await psql('postgres', ['-c', 'CREATE DATABASE ' + nome]);
      },
      envBanco(nome) {
        return { DB_HOST: host, DB_PORT: String(porta), DB_USER: usuario, DB_PASSWORD: senha, DB_NAME: nome };
      },
    };
  } catch (erro) {
    await encerrar();
    throw erro;
  }
}

export async function aplicarBootstrap(postgres, banco) {
  const sql = await readFile(join(db, 'scripts', 'inicializar-compose.sql'), 'utf-8');
  const arquivo = join(postgres.pasta, 'inicializar-compose.sql');
  await writeFile(arquivo, sql.replaceAll('/provisionamento/', ''));
  await postgres.psql(banco, ['-f', arquivo]);
}

export async function compilarBackend() {
  const dependencias = join(backend, 'node_modules');
  const pasta = await temporarioEm(dependencias);
  try {
    await writeFile(join(pasta, 'package.json'), '{"type":"module"}');
    await rodar(process.execPath, [
      join(dependencias, 'typescript', 'bin', 'tsc'),
      '-p', 'tsconfig.build.json', '--incremental', 'false', '--outDir', pasta,
    ], { cwd: backend, env: ambienteLimpo, windowsHide: true, timeout: 90_000 });
    return { main: join(pasta, 'main.js'), limpar: () => limparTemporario(pasta, dependencias) };
  } catch (erro) {
    await limparTemporario(pasta, dependencias);
    throw erro;
  }
}

export async function iniciarApi(build, postgres, banco, log, opcoes = {}, { aceitaSchemaIncompleto = false } = {}) {
  const porta = await portaLocal();
  const url = 'http://' + host + ':' + porta;
  const processo = await iniciarProcesso(process.execPath, [
    '--import', new URL('./loopback.mjs', import.meta.url).href, build.main,
  ], {
    cwd: postgres.pasta,
    env: {
      ...ambienteLimpo, ...postgres.envBanco(banco), ...opcoes,
      NODE_ENV: 'development', PORT: String(porta), CRITICIDADE_IA_HABILITADA: 'false',
    },
    log,
  });
  const encerrar = async () => {
    processo.filho.kill();
    await processo.saiu;
  };
  try {
    await aguardarServico(processo, async () => {
      try {
        const resposta = await fetch(url + '/api/health', { signal: AbortSignal.timeout(1000) });
        return (resposta.ok || (aceitaSchemaIncompleto && resposta.status === 503))
          && (await resposta.json()).database === 'up';
      } catch {
        return false;
      }
    }, log);
    return { url, encerrar };
  } catch (erro) {
    await encerrar();
    throw erro;
  }
}

export async function iniciarFrontend(apiUrl, pasta, log) {
  const frontend = join(projeto, 'frontend');
  const porta = await portaLocal();
  const url = 'http://' + host + ':' + porta;
  const processo = await iniciarProcesso(process.execPath, [
    fileURLToPath(new URL('./frontend.mjs', import.meta.url)), String(porta), apiUrl, pasta,
  ], {
    cwd: frontend, env: { ...ambienteLimpo, NODE_ENV: 'development' }, log,
  });
  const encerrar = async () => {
    processo.filho.kill();
    await processo.saiu;
  };
  try {
    await aguardarServico(processo, async () => {
      try {
        const resposta = await fetch(url + '/api/health', { signal: AbortSignal.timeout(1000) });
        return resposta.ok && (await resposta.json()).database === 'up';
      } catch {
        return false;
      }
    }, log);
    return { url, encerrar };
  } catch (erro) {
    await encerrar();
    throw erro;
  }
}
