# Relatório final de QA

**Projeto** Sistema de Gestão de Chamados de Manutenção Predial

**Referência** Revisão de 13 de dezembro de 2026 sobre `dce0620`, com as alterações locais de QA.

## Resumo executivo

A suíte passou de 368 para **80 casos e verificações**. Na validação, **77 passaram e 3 falharam**. Com as repetições do Playwright, foram 98 aprovações em 101 execuções. As falhas continuam restritas ao provisionamento, à prontidão e à reaplicação de migrações no PostgreSQL.

A contagem considera cada teste Vitest, Playwright e Node.js uma vez e cada bloco `pm.test` da coleção Newman uma vez. Uma jornada pode validar várias regras. Logins auxiliares, comandos de análise estática e repetições por navegador ficam fora do inventário de 80.

## O que mudou

- **Backend e API**. A seleção em `qa/backend/unit` e `qa/backend/e2e` prioriza sessão, permissões, vínculo com condomínio, histórico, atribuição e decisões financeiras. O teste de saída verifica a rejeição de uma origem externa e a revogação do cookie após a saída legítima.
- **Interface**. Em `qa/frontend`, ficaram as rotas protegidas, permissões, recuperação de senha, fila de triagem, paginação e filtros, dados fiscais, OCR e QR Code. Saíram testes isolados de formatação, contratos de schema, hooks, componentes auxiliares e suas massas sem uso.
- **Navegadores**. Em `qa/e2e`, foram removidas variações repetidas de login, navegação e layout, além de seletores e fixtures sem uso. A fila de triagem aguarda um link de chamado ou o estado vazio. Os quatro projetos continuam ativos.
- **Postman**. `qa/postman` concentra o ciclo HTTP completo de um chamado. O código de resposta e os dados de cada etapa são conferidos juntos. Cadastro e recuperação pública permanecem em Supertest, e a prontidão é avaliada com PostgreSQL.
- **Banco de dados**. Os seis casos originais foram preservados, com as mesmas expectativas. A carga inicial, a persistência de sessão e do ciclo financeiro após reinício e o isolamento entre condomínios passaram.

O [plano de testes](plano-de-testes.md) relaciona os requisitos aos casos mantidos. A seleção reduz a proteção contra regressões em cenários de borda, operações administrativas, componentes de interface e utilitários. O código das aplicações, as migrações e a configuração da CI permaneceram intactos.

## Resultados da validação

| Verificação | Antes da redução | Após a redução | Resultado |
| --- | ---: | ---: | --- |
| Unitários do backend | 96/96 | 17/17 em 6 arquivos | Aprovado |
| API com Supertest | 53/53 | 15/15 em 8 arquivos | Aprovado |
| Interface com Vitest | 139/139 | 16/16 em 7 arquivos | Aprovado |
| Playwright por caso distinto | 42/42 | 10/10 | Aprovado |
| Newman por verificação | 32/32 | 16/16 | Aprovado |
| PostgreSQL real | 3/6 | 3/6 | Três falhas |
| **Total de casos e verificações** | **365/368** | **77/80** | **Três falhas** |
| Execuções Playwright com todos os projetos | 130/130 | 31/31 | Aprovado |
| **Total com repetições por navegador** | **453/456** | **98/101** | **Três falhas** |
| Erros TypeScript em QA de backend, interface e Playwright | 0 | 0 | Aprovado |

O Playwright executou 10 casos em cada navegador desktop (Chromium, Firefox e WebKit) e repetiu um deles no perfil mobile. Não houve casos ignorados, tentativas adicionais ou instabilidade registrada. O Newman fez 31 requisições HTTP, das quais 16 são etapas da coleção e 15 são logins auxiliares.

A validação ocorreu em uma cópia local do projeto no Windows, com Node.js 24.19.0, PostgreSQL 18.3 nativo e dependências das versões registradas nos lockfiles. Na primeira tentativa do Newman faltou o arquivo pré-compilado do pacote `postman-sandbox` na cópia. A restauração desse arquivo permitiu executar a coleção completa. As evidências abaixo contêm o resultado da execução concluída. O Oxlint passou nos arquivos de QA verificados.

### Cobertura por suíte

| Suíte | Linhas anteriores | Linhas atuais | Instruções atuais | Ramos atuais | Funções atuais |
| --- | ---: | ---: | ---: | ---: | ---: |
| Unitários do backend | 45,13% | 33,73% | 32,52% | 19,36% | 40,54% |
| API com Supertest | 41,98% | 36,05% | 34,07% | 17,89% | 41,58% |
| Interface | 38,65% | 27,25% | 26,21% | 22,80% | 20,31% |

As três suítes usam cobertura V8 com configurações independentes. A seleção também altera os arquivos carregados no backend. As porcentagens não devem ser somadas. Playwright, Newman e PostgreSQL ficam fora dessas medições.

## Defeitos reais e impedimentos

| Caso ativo em PostgreSQL | Observado | Resultado esperado e encerramento |
| :--- | :--- | :--- |
| Instalação a partir do guia do Supabase | `psql` interrompe em `07_seed_demo.sql` porque a relação `condominios` ainda não existe. | O procedimento cria o schema antes de carregar o seed. A auditoria anterior validou a ordem com `15_condominios.sql` antes do seed. |
| Health com schema anterior à migração de condomínio | `/api/health` devolve `200` quando as tabelas de sessão e OCR existem e a migração de condomínios ainda falta. | O serviço informa schema incompleto com `503` até as estruturas de domínio estarem disponíveis. |
| Preservação de vínculos na reaplicação | Um cadastro novo e uma conta desvinculada tinham `condominioId = null`. Após o roteiro de atualização, ambos tinham o ID `1`. | Os nulos intencionais seguem preservados. O backfill só alcança os dados legados que precisam de migração. |

### Reprodução dos defeitos de banco

Use a preparação do guia de QA e rode em um cluster descartável. Cada linha abaixo seleciona um caso pelo nome. `npm --prefix qa run test:postgres` executa os seis casos, incluindo os controles positivos.

```powershell
npm --prefix qa run test:postgres -- --test-name-pattern "ordem documentada"
npm --prefix qa run test:postgres -- --test-name-pattern "schema incompleto"
npm --prefix qa run test:postgres -- --test-name-pattern "atualização documentada"
```

O teste de provisionamento usa os arquivos listados no guia. O teste de prontidão prepara um schema anterior à migração de condomínios e consulta o health. O teste de vínculos prepara contas fictícias por fluxos normais de cadastro e desvínculo, executa o roteiro de atualização e confere a associação antes e depois. [Casos de integração PostgreSQL](backend/postgres/postgres.test.mjs)

## Evidências e comandos

Os [resultados da seleção acadêmica](test-results/validacao-academica-dce0620/resultados.json) ficam em uma pasta local ignorada pelo Git. Os comandos de reprodução geram novos relatórios nos caminhos do [guia de execução](README.md). A rodada anterior continua disponível no [resumo histórico](test-results/validacao-qa-6bec531/resultados.json).

| Suíte | Evidências locais da validação |
| --- | --- |
| Unitários | [JUnit](test-results/validacao-academica-dce0620/backend-unit.xml) e [cobertura HTML](test-results/validacao-academica-dce0620/coverage/backend/unit/index.html) |
| Supertest | [JUnit](test-results/validacao-academica-dce0620/backend-api.xml) e [cobertura HTML](test-results/validacao-academica-dce0620/coverage/backend/e2e/index.html) |
| Interface | [JUnit](test-results/validacao-academica-dce0620/frontend.xml) e [cobertura HTML](test-results/validacao-academica-dce0620/coverage/frontend/index.html) |
| Playwright | [HTML](test-results/validacao-academica-dce0620/playwright-html/index.html), [JSON](test-results/validacao-academica-dce0620/playwright/playwright.json) e [JUnit](test-results/validacao-academica-dce0620/playwright/playwright.xml) |
| Newman | [JSON](test-results/validacao-academica-dce0620/postman/newman.json) e [JUnit](test-results/validacao-academica-dce0620/postman/newman.xml) |
| PostgreSQL | [JUnit com detalhes das três falhas](test-results/validacao-academica-dce0620/postgres/postgres.xml) |

A partir da raiz, prepare os binários do PostgreSQL conforme o [guia de QA](README.md#preparação) e execute os comandos abaixo.

```powershell
npm ci --prefix backend
npm ci --prefix frontend
npm ci --prefix qa
npm ci --prefix qa/e2e
npm --prefix qa/e2e run install:browsers

npm --prefix qa run typecheck:backend
npm --prefix qa run typecheck:frontend
npm --prefix qa run typecheck:e2e

npm --prefix qa run coverage:backend
npm --prefix qa run coverage:api
npm --prefix qa run coverage:frontend
npm --prefix qa run test:e2e
npm --prefix qa run test:postman
npm --prefix qa run test:postgres
```

Para rodar os projetos de navegador individualmente, use `npm --prefix qa/e2e run test:chromium`, `test:firefox`, `test:webkit` ou `test:mobile`. Os comandos de cobertura também executam as suítes e geram JUnit.

## Para a apresentação acadêmica

- Explicar como 80 casos e verificações geram 101 execuções ao repetir os cenários nos navegadores.
- Demonstrar a indicação, o aceite e os bloqueios por orçamento e despesa pendentes. Conferir o histórico de transições.
- Mostrar os relatórios de cobertura e os três defeitos detectados em PostgreSQL com dados fictícios.

## Parecer final

A seleção acadêmica mantém verificações das regras RN01 a RN05 e dos quatro perfis. O comando de integração com PostgreSQL continua retornando erro pelos três defeitos documentados. A aprovação integral depende da correção desses defeitos e de nova validação.
