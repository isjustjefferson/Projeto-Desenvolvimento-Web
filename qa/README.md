# 🛡️ Diretório de Garantia da Qualidade (QA)

**Responsável:** Arthur José ([@ArthurJoseV](https://github.com/ArthurJoseV))  
**Projeto:** Sistema de Gestão de Chamados de Manutenção Predial  
**Stack de Testes:** Vitest, Testing Library, Supertest, Playwright, Newman e PostgreSQL

---

## Escopo acadêmico

São **80 casos e verificações**. A seleção reúne 17 unitários de backend, 15 casos Supertest, 16 de interface, 10 jornadas Playwright, 16 verificações Newman e 6 integrações com PostgreSQL. Ao repetir as jornadas em três navegadores e o caso de tela pequena no perfil mobile, a rodada soma **101 execuções**.

## 📌 Estrutura do Diretório de QA

Este diretório centraliza todas as estratégias, artefatos, documentações e automações de testes do sistema:

```text
qa/
├── README.md                      # Este guia geral de QA
├── plano-de-testes.md             # Plano de Testes formal (matriz de rastreabilidade, massa de dados e casos de teste)
├── package.json                   # Comandos para executar as suítes a partir de qa/
├── backend/
│   ├── unit/                      # Testes unitários, organizados pelos módulos do backend
│   ├── e2e/                       # Testes de integração da API e helpers (Supertest)
│   ├── postgres/                  # Integração com PostgreSQL descartável e migrações
│   ├── tsconfig.json              # Configuração TypeScript dos testes do backend
│   ├── vitest.config.mjs          # Configuração dos testes unitários
│   └── vitest.config.e2e.mjs      # Configuração dos testes da API
├── frontend/
│   ├── components/                # Testes de componentes
│   ├── pages/                     # Testes de páginas
│   ├── *.test.ts(x)               # Testes de rotas protegidas e permissões
│   ├── setupTests.ts              # Setup e limpeza do DOM
│   ├── tsconfig.json              # Configuração TypeScript dos testes do frontend
│   └── vitest.config.mjs          # Configuração Vitest + Testing Library
├── postman/                       # Validação e testes de regressão de API
│   ├── Gestao_Chamados.postman_collection.json
│   ├── Local.postman_environment.json
│   └── README.md                  # Instruções de execução no Postman e Newman
├── e2e/                           # Playwright, fixtures, Page Objects e specs
└── support/                       # Inicialização e limpeza do ambiente descartável
```

---

## 🎯 Entregas de QA no Projeto

| Entrega | Ferramenta / Arquivo | Status | Descrição |
| :--- | :--- | :---: | :--- |
| **Plano de Testes** | [plano-de-testes.md](./plano-de-testes.md) | ✅ Atualizado (v2.2) | Mapeamento de RF01 a RF08, RN01 a RN05 e casos de teste detalhados |
| **Testes de API** | [postman/](./postman/) | ✅ Automatizado | Newman com sessões por perfil, aceite do prestador, orçamentos, despesas e RN01–RN05 |
| **Testes E2E (Web)** | [e2e/](./e2e/) | ✅ Automatizado | Suíte Playwright cobrindo autenticação, chamados, ciclo de vida, orçamentos/despesas, RBAC, dashboard e UI |
| **Integração com banco** | [backend/postgres/](./backend/postgres/) | ⚠️ Com defeitos reproduzidos | Fluxo persistente, isolamento entre condomínios, health e migrações |
| **Resultados e defeitos** | [RELATORIO_FINAL_QA.md](./RELATORIO_FINAL_QA.md) | ✅ Registrado | Execuções, cobertura, evidências e pendências |

---

## 🚀 Como Executar os Testes

### Preparação

Use Node.js 24 e instale os quatro conjuntos de dependências a partir da raiz.

```powershell
npm ci --prefix backend
npm ci --prefix frontend
npm ci --prefix qa
npm ci --prefix qa/e2e
npm --prefix qa/e2e run install:browsers
```

Para Playwright, Newman e integração persistente, disponibilize `initdb`, `postgres`, `pg_ctl` e `psql` no `PATH` ou indique o diretório dos binários. Exemplo com a instalação usada na validação em Windows.

```powershell
$env:PREDIAL_QA_PG_BIN = 'C:\Program Files\PostgreSQL\18\bin'
```

O executor cria um cluster privado temporário, usa portas em loopback e aplica a sequência SQL do Compose com o seed fictício. Ele compila o backend em um diretório de QA, usa a configuração real da aplicação e encerra os processos ao fim da execução. Os comandos usam PostgreSQL nativo e funcionam com o daemon Docker indisponível.

### Suítes, análise estática e cobertura

Execute os comandos a partir de `qa/`.

```powershell
cd qa

# Suítes Vitest em sequência
npm test

# Suítes individuais
npm run test:backend
npm run test:api
npm run test:frontend
npm run test:e2e
npm run test:postman
npm run test:postgres
npm run test:e2e:ui

# Checagem TypeScript
npm run typecheck:backend
npm run typecheck:frontend
npm run typecheck:e2e

# Cobertura e JUnit por suíte
npm run coverage:backend
npm run coverage:api
npm run coverage:frontend
```

Os comandos existentes nas aplicações continuam disponíveis e apontam para os arquivos em `qa/`:

```powershell
# A partir da raiz do repositório.
npm --prefix backend test
npm --prefix backend run test:e2e
npm --prefix backend run test:cov
npm --prefix frontend test
```

Os testes Supertest usam o modo em memória e fixtures para integrações específicas. A suíte PostgreSQL usa a API compilada e o schema SQL para validar persistência, serviços separados, isolamento, atualização e health. Os cenários de regressão do banco permanecem ativos e a execução devolve erro quando um defeito reaparece. Consulte os cenários e o estado atual no [relatório final](./RELATORIO_FINAL_QA.md).

| Evidência | Local |
| :--- | :--- |
| Cobertura HTML, LCOV e resumo JSON por suíte | `qa/coverage/backend/unit/`, `qa/coverage/backend/e2e/` e `qa/coverage/frontend/` |
| JUnit de Vitest | `qa/test-results/backend-unit.xml`, `qa/test-results/backend-api.xml` e `qa/test-results/frontend.xml` |
| Playwright HTML, JUnit, JSON, screenshots e traces de falhas | `qa/e2e/playwright-report/` e `qa/test-results/playwright/` |
| Newman JUnit e resumo JSON sem cabeçalhos e corpos de requisição | `qa/test-results/postman/` |
| PostgreSQL JUnit e logs dos processos de QA | `qa/test-results/postgres/` |

Esses diretórios ficam ignorados pelo Git. Consulte [Playwright](https://playwright.dev/docs/test-reporters) e [Vitest](https://vitest.dev/guide/coverage.html) para outros formatos de relatório.
