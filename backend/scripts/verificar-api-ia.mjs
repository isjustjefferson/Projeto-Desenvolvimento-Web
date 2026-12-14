import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function carregarEnv() {
  for (const arquivo of [
    resolve(process.cwd(), '.env'),
    resolve(process.cwd(), 'backend', '.env'),
  ]) {
    if (!existsSync(arquivo)) continue;
    const texto = readFileSync(arquivo, 'utf8');
    for (const linha of texto.split(/\r?\n/)) {
      const limpa = linha.trim();
      if (!limpa || limpa.startsWith('#')) continue;
      const igual = limpa.indexOf('=');
      if (igual <= 0) continue;
      const chave = limpa.slice(0, igual).trim();
      let valor = limpa.slice(igual + 1).trim();
      if (
        (valor.startsWith('"') && valor.endsWith('"')) ||
        (valor.startsWith("'") && valor.endsWith("'"))
      ) {
        valor = valor.slice(1, -1);
      }
      if (process.env[chave] === undefined) process.env[chave] = valor;
    }
  }
}

function endpoint() {
  const texto = process.env.CRITICIDADE_IA_URL?.trim();
  if (!texto || !URL.canParse(texto)) {
    throw new Error('CRITICIDADE_IA_URL inválida.');
  }
  const url = new URL(texto);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password
  ) {
    throw new Error('CRITICIDADE_IA_URL deve ser HTTP(S) sem credenciais.');
  }
  return url.toString();
}

function token() {
  const valor = process.env.CRITICIDADE_IA_TOKEN?.trim();
  if (!valor) throw new Error('CRITICIDADE_IA_TOKEN não configurado.');
  return valor;
}

function timeoutMs() {
  const valor = Number(process.env.CRITICIDADE_IA_TIMEOUT_MS);
  return Number.isFinite(valor)
    ? Math.min(60_000, Math.max(1_000, valor))
    : 7_000;
}

async function verificar() {
  carregarEnv();
  const url = endpoint();
  const autorizacao = token();
  const inicio = performance.now();

  const resposta = await fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${autorizacao}`,
    },
    signal: AbortSignal.timeout(timeoutMs()),
    body: JSON.stringify({
      titulo: 'Fumaça no corredor',
      descricao: 'Cheiro de queimado e fumaça saindo do quadro elétrico',
      categoria: 'ELETRICA',
      local: { predio: 'Bloco A', andar: 'Térreo', sala: 'Hall' },
    }),
  });

  if (!resposta.ok) {
    throw new Error(`A API de IA respondeu HTTP ${resposta.status}.`);
  }

  const classificacao = await resposta.json();
  if (
    !classificacao ||
    typeof classificacao !== 'object' ||
    typeof classificacao.prioridade_sugerida !== 'string'
  ) {
    throw new Error('A API de IA retornou uma resposta inválida.');
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        url,
        latenciaMs: Math.round(performance.now() - inicio),
        classificacao,
      },
      null,
      2,
    ),
  );
}

verificar().catch((erro) => {
  console.error(
    `Falha ao verificar a API de IA: ${erro instanceof Error ? erro.message : erro}`,
  );
  process.exitCode = 1;
});
