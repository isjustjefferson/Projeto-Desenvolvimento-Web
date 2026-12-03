import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ESQUEMA_RESPOSTA = {
  type: 'object',
  properties: {
    prioridadeSugerida: {
      type: 'string',
      enum: ['BAIXA', 'MEDIA', 'ALTA', 'CRITICA'],
    },
    pontuacao: { type: 'integer', minimum: 0, maximum: 100 },
    motivos: {
      type: 'array',
      items: { type: 'string' },
      minItems: 1,
      maxItems: 4,
    },
    confianca: { type: 'number', minimum: 0, maximum: 1 },
    justificativa: { type: 'string' },
  },
  required: [
    'prioridadeSugerida',
    'pontuacao',
    'motivos',
    'confianca',
    'justificativa',
  ],
  additionalProperties: false,
};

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

function baseUrl() {
  const texto = process.env.OLLAMA_BASE_URL?.trim() || 'http://127.0.0.1:11434';
  if (!URL.canParse(texto)) throw new Error('OLLAMA_BASE_URL inválida.');
  const url = new URL(texto);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password
  ) {
    throw new Error('OLLAMA_BASE_URL deve ser HTTP(S) sem credenciais.');
  }
  return url.origin + url.pathname.replace(/\/+$/, '');
}

function timeoutMs() {
  const valor = Number(process.env.CRITICIDADE_IA_TIMEOUT_MS);
  return Number.isFinite(valor)
    ? Math.min(60_000, Math.max(1_000, valor))
    : 15_000;
}

async function verificar() {
  carregarEnv();
  const base = baseUrl();
  const modelo = process.env.OLLAMA_MODEL?.trim() || 'qwen2.5:7b-instruct';
  const sinal = AbortSignal.timeout(timeoutMs());

  const tags = await fetch(`${base}/api/tags`, { signal: sinal });
  if (!tags.ok) throw new Error(`GET /api/tags respondeu HTTP ${tags.status}.`);
  const dadosTags = await tags.json();
  const instalado = (dadosTags.models ?? []).some(
    (item) => item.name === modelo || item.model === modelo,
  );
  if (!instalado) {
    throw new Error(
      `Modelo "${modelo}" não encontrado. Execute: ollama pull ${modelo}`,
    );
  }

  const inicio = performance.now();
  const resposta = await fetch(`${base}/api/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    signal: AbortSignal.timeout(timeoutMs()),
    body: JSON.stringify({
      model: modelo,
      stream: false,
      format: ESQUEMA_RESPOSTA,
      options: { temperature: 0, num_ctx: 2048, num_predict: 220, seed: 42 },
      keep_alive: '10m',
      messages: [
        {
          role: 'system',
          content:
            'Classifique a criticidade de um chamado predial. Responda somente JSON no schema.',
        },
        {
          role: 'user',
          content: JSON.stringify({
            titulo: 'Fumaça no corredor',
            descricao: 'Cheiro de queimado e fumaça saindo do quadro elétrico',
            categoria: 'ELETRICA',
            local: { predio: 'Bloco A', andar: 'Térreo', sala: 'Hall' },
          }),
        },
      ],
    }),
  });

  if (!resposta.ok)
    throw new Error(`POST /api/chat respondeu HTTP ${resposta.status}.`);
  const corpo = await resposta.json();
  const conteudo = corpo?.message?.content;
  if (typeof conteudo !== 'string')
    throw new Error('Resposta sem message.content.');
  const classificacao = JSON.parse(conteudo);

  console.log(
    JSON.stringify(
      {
        ok: true,
        base,
        modelo,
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
    `Falha ao verificar o Ollama: ${erro instanceof Error ? erro.message : erro}`,
  );
  process.exitCode = 1;
});
