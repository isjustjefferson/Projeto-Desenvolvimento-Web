# Garantia da qualidade

**Sistema de Gestão de Chamados de Manutenção Predial**\
Responsável por QA · Arthur José ([@ArthurJoseV](https://github.com/ArthurJoseV))

## Documentação da entrega

| Documento | Uso |
| --- | --- |
| [Plano de testes](plano-de-testes.md) | Escopo, critérios, ambiente e responsabilidades |
| [Casos de teste](Casos_de_Teste.xlsx) | Procedimentos, resultados e registros de origem nas abas Testes e Newman |
| [Matriz de rastreabilidade](Matriz_de_Rastreabilidade.xlsx) | Relação entre requisitos, casos, automação e lacunas |
| [Matriz de defeitos](Matriz_de_Defeitos.xlsx) | Reprodução, impacto, situação e evidências de cada ocorrência |
| [Relatório final de QA](RELATORIO_FINAL_QA.md) | Resultados por suíte, cobertura, limitações e conteúdo para o slide |

A seleção reúne 64 testes distintos e uma coleção com 16 asserções Newman. Os 43 cenários da planilha agrupam verificações por objetivo. Os códigos CT-001 a CT-043 identificam esses cenários. Os nomes originais dos scripts, inclusive os códigos utilizados pelo Playwright, aparecem no índice de evidências.

## Organização da automação

- [Backend](backend/) contém os testes unitários, Supertest, integrações com PostgreSQL, configurações e fixtures.
- [Interface](frontend/) contém os testes de páginas, componentes, permissões e rotas em jsdom.
- [Playwright](e2e/README.md) descreve os navegadores, os Page Objects e as jornadas.
- [Postman](postman/README.md) descreve a coleção, a sequência de requisições e a execução pelo Newman.
- [Suporte](support/) prepara e encerra os serviços locais. Os comandos de QA estão em [package.json](package.json).

## Como executar os testes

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

Os comandos das aplicações também usam os arquivos de `qa/`.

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

Os diretórios de evidência são locais e ignorados pelo Git. Os comandos geram novas saídas nos caminhos acima. O relatório final identifica a cópia da rodada acadêmica. Consulte [Playwright](https://playwright.dev/docs/test-reporters) e [Vitest](https://vitest.dev/guide/coverage.html) para outros formatos de relatório.
