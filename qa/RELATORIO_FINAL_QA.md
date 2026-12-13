# Relatório final de QA

**Projeto** Sistema de Gestão de Chamados de Manutenção Predial\
**Data** 13 de dezembro de 2026\
**Referência** `6bec5318229b6bcd5a255c03a9e2c4e03a1ba429` em `feat/desvincular-usuario-condominio` com as alterações de QA desta entrega

## Resumo executivo

Os testes de navegador foram atualizados para o aceite explícito do prestador, a redefinição de senha por token e a gestão de membros pelo síndico. Newman, os testes Vitest e as três checagens TypeScript passaram. O Playwright aprovou 130 de 130 execuções, com 42 casos em cada navegador desktop e quatro no perfil mobile.

A integração automatizada com PostgreSQL real passou no provisionamento pelo bootstrap local, no ciclo financeiro com reinício da API e no isolamento entre condomínios com desvínculo. Três testes continuam falhando por defeitos reproduzíveis no guia de nuvem, na verificação de prontidão e na reaplicação da migração 15. Os casos cobram o comportamento esperado e permanecem ativos. Todas as alterações desta entrega ficam em `qa/`, inclusive as dependências de cobertura dos testes de interface.

## Estado inicial e correções

O [relatório de auditoria](../AUDITORIA_FINAL.md#6-verificações-práticas-e-resultados) registrava quatro cenários Playwright divergentes em cada navegador desktop, nove asserções Postman reprovadas e sete erros de argumentos no construtor de testes do backend. A suíte de API rodava em memória, e a validação anterior com PostgreSQL era pontual. A cobertura do frontend ainda não estava configurada.

| Área | Problema observado | Correção |
| :--- | :--- | :--- |
| Playwright | A aprovação esperava `REVISADO` antes do aceite, o seletor omitia o novo status e o fluxo financeiro começava cedo. | Os testes verificam `AGUARDANDO_ACEITE`, a ausência das ações antes do aceite, a transição para `REVISADO` pelo prestador indicado e o histórico. O Page Object confirma a ação sem orçamento somente nos casos que preparam esse estado. |
| Autenticação e papéis | A tela de recuperação e o acesso do síndico divergiam das expectativas anteriores. | Uma conta inédita é redefinida pela interface com token emitido por administrador. O teste verifica a senha nova, a rejeição da senha anterior e o uso único do token. A proteção do endpoint automático ficou em teste próprio. O síndico vê os membros do condomínio, e os testes de redirecionamento dos perfis comuns continuam ativos. |
| Sessões e sincronização | Havia espera concorrente entre detecção de banner e mudança de URL. A execução podia reaproveitar processos de outra sessão de desenvolvimento. | Login aguarda a resposta HTTP antes de conferir a navegação. O executor inicia API e Vite próprios em loopback, com um banco novo e massa fictícia. |
| Postman e Newman | A coleção assumia triagem direta para `REVISADO` e dependia de um identificador fixo de prestador. | A coleção obtém IDs no fluxo, verifica indicação e aceite, cobre orçamento e despesa pendentes e executa a conclusão com `201`. A listagem do síndico é validada pelos vínculos dos usuários retornados. O ambiente recebe a URL local do executor. |
| Tipagem de QA | Sete chamadas de `ChamadosService` tinham argumentos em falta. Um helper expunha um tipo de retorno inferido não portátil em TypeScript. | Os construtores respeitam a assinatura e o retorno Supertest foi anotado. A configuração Playwright usa `noEmit` e descobre specs TypeScript. A primeira validação havia emitido cópias JavaScript na pasta temporária e a rodada duplicada foi descartada. |
| Cobertura | O frontend não gerava relatório e os formatos de cada suíte precisavam ficar explícitos. | A cobertura V8 do frontend usa Vitest e jsdom instalados em `qa/`. A configuração estende o `expect` utilizado pelos testes com os matchers da Testing Library. Os relatórios HTML, LCOV e JSON são separados por suíte. Backend e API também publicam Clover. |

## Testes acrescentados

- **Playwright** separa a redefinição da senha com token administrativo da verificação de que a recuperação automática não entrega token publicamente. Mantém as jornadas nos três navegadores desktop e a emulação mobile.
- **API e Supertest** verificam o diretório público de condomínios sem código de convite e a recusa de uma solicitação de entrada. Após a recusa, o pedido desaparece da fila de pendentes e a conta permanece sem condomínio.
- **Frontend e Testing Library** verificam a validação local da confirmação de senha e a apresentação do erro de token expirado com possibilidade de nova tentativa.
- **Newman** acrescenta a identificação do prestador, bloqueio de orçamento antes do aceite, aceite, bloqueio por orçamento pendente, lançamento e aprovação de despesa, bloqueio de conclusão e listagem do síndico.
- **PostgreSQL** automatiza seis casos. O bootstrap e a reaplicação da massa local, o ciclo financeiro persistente e o isolamento entre dois condomínios passam. Os três casos de regressão de schema e migração registram as falhas descritas adiante.

## Resultados da validação

As execuções ocorreram em cópia de validação com instalações baseadas nos lockfiles, em Windows, com Node.js 24.19.0, npm 12.2.0 e PostgreSQL nativo 18.3 em clusters temporários. Os dados de QA vieram do bootstrap SQL do Compose ou foram criados pelas próprias jornadas. O executor encerrou os processos dos bancos temporários ao fim das rodadas.

| Verificação | Resultado anterior | Resultado atual | Status |
| :--- | :--- | :--- | :--- |
| Unitários backend | 96/96 | 96/96 em 12 arquivos | Aprovado |
| API/Supertest | 51/51 | 53/53 em 9 arquivos | Aprovado |
| Frontend | 137/137 | 139/139 em 18 arquivos | Aprovado |
| Playwright | 115/127 | 130/130, com Chromium 42/42, Firefox 42/42, WebKit 42/42 e mobile 4/4 | Aprovado |
| Postman/Newman | 19/28 asserções | 32/32 asserções, 24 itens e 43 requisições HTTP incluindo logins auxiliares | Aprovado |
| Erros TypeScript no QA backend | 7 | 0 | Aprovado |
| TypeScript dos testes de frontend | 0 | 0 | Aprovado |
| TypeScript dos testes Playwright | 0 | 0 e somente specs TypeScript na descoberta | Aprovado |
| Integração PostgreSQL | Validação externa pontual | 3/6 aprovados e 3 defeitos reproduzidos | Pendente em banco/documentação |

### Cobertura

| Suíte | Linhas | Statements | Branches | Funções |
| :--- | ---: | ---: | ---: | ---: |
| Unitários backend | 45,13% | 43,95% | 32,63% | 43,09% |
| API/Supertest | 41,98% | 39,87% | 23,41% | 48,85% |
| Frontend | 38,65% | 38,06% | 36,07% | 32,81% |

Na rodada anterior, o backend unitário tinha 44,95% de linhas e a API tinha 38,26%. As porcentagens são independentes. Os resultados da suíte de PostgreSQL e de Playwright não entram no cálculo de Vitest. Em Supertest, `ChamadosService` tem 28,41% de linhas, `CondominiosService` tem 29,41% e `SolicitacoesService` tem 35,15%. Os fluxos persistentes complementam o caminho em memória. A cobertura de ramos de API e de interface indica espaço para ampliar casos de erro que tenham consequência de negócio.

## Defeitos reais e impedimentos

| Caso ativo em PostgreSQL | Observado | Resultado esperado e encerramento |
| :--- | :--- | :--- |
| Instalação a partir do guia do Supabase | `psql` interrompe em `07_seed_demo.sql` porque a relação `condominios` ainda não existe. | O procedimento cria o schema antes de carregar o seed. A auditoria anterior validou a ordem com `15_condominios.sql` antes do seed. |
| Health com schema anterior à migração de condomínio | `/api/health` devolve `200` quando as tabelas de sessão e OCR existem e a migração de condomínios ainda falta. | O serviço informa schema incompleto com `503` até as estruturas de domínio estarem disponíveis. |
| Preservação de vínculos na reaplicação | Um cadastro novo e uma conta desvinculada tinham `condominioId = null`. Após o roteiro de atualização, ambos tinham o ID `1`. | Os nulos intencionais seguem preservados. O backfill só alcança os dados legados que precisam de migração. |

O daemon Docker estava indisponível no ambiente. O PostgreSQL nativo permitiu validar o SQL e as chamadas à API. O `initdb` e o Firefox precisaram de execução fora do sandbox do Windows. A conferência de container e a execução em Actions ficam para a etapa de integração. O lint da aplicação e os demais pontos de infraestrutura registrados na auditoria permanecem sob responsabilidade das áreas correspondentes.

### Reprodução dos defeitos de banco

Use a preparação do guia de QA e rode em um cluster descartável. Cada linha abaixo seleciona um caso pelo nome. `npm --prefix qa run test:postgres` executa os seis casos, incluindo os controles positivos.

```powershell
npm --prefix qa run test:postgres -- --test-name-pattern "ordem documentada"
npm --prefix qa run test:postgres -- --test-name-pattern "schema incompleto"
npm --prefix qa run test:postgres -- --test-name-pattern "atualização documentada"
```

O teste de provisionamento usa os arquivos listados no guia. O teste de prontidão prepara um schema anterior à migração de condomínios e consulta o health. O teste de vínculos prepara contas fictícias por fluxos normais de cadastro e desvínculo, executa o roteiro de atualização e confere a associação antes e depois. [Casos de integração PostgreSQL](backend/postgres/postgres.test.mjs)

## Arquivos modificados

| Grupo | Arquivos |
| :--- | :--- |
| Integração PostgreSQL e execução | `qa/backend/postgres/postgres.test.mjs`, `qa/support/ambiente.mjs`, `qa/support/executar.mjs`, `qa/support/frontend.mjs` e `qa/support/loopback.mjs` |
| Backend | `qa/backend/unit/chamados/chamados.service.spec.ts`, `qa/backend/e2e/chamados/helpers.ts`, `qa/backend/e2e/condominios.e2e-spec.ts` e configurações `qa/backend/vitest.config*.mjs` |
| Testes de interface | `qa/frontend/pages/ForgotPasswordPage.test.tsx`, `qa/frontend/vitest.config.mjs`, `qa/frontend/setupTests.ts` e `qa/frontend/tsconfig.json` |
| Navegador | `qa/e2e/fixtures/auth.ts`, `qa/e2e/pages/ChamadoDetalhePage.ts`, specs `auth`, `ciclo-vida`, `orcamentos-despesas` e `rbac`, `qa/e2e/playwright.config.ts`, `qa/e2e/tsconfig.json` e remoção do exemplo de ambiente E2E substituído pela massa isolada |
| Newman | `qa/postman/Gestao_Chamados.postman_collection.json` e `qa/postman/Local.postman_environment.json` |
| Dependências e documentação | Manifests e lockfiles em `qa/` e `qa/e2e/`, os três guias, `qa/plano-de-testes.md` e este relatório |

## Evidências e comandos

Os resultados ficam em [test-results/validacao-qa-6bec531](test-results/validacao-qa-6bec531/), no diretório local ignorado pelo Git. A pasta inclui HTML, LCOV e resumos de cobertura, JUnit e JSON do Playwright, JUnit e resumo Newman, JUnit e logs de PostgreSQL. O Playwright está configurado para reter screenshots e traces de falha. A rodada final passou sem retries nem casos instáveis registrados.

- [Playwright HTML](test-results/validacao-qa-6bec531/playwright-html/index.html), [Playwright JUnit](test-results/validacao-qa-6bec531/playwright/playwright.xml) e [Playwright JSON](test-results/validacao-qa-6bec531/playwright/playwright.json)
- [Resumo Newman](test-results/validacao-qa-6bec531/postman/newman.json) e [JUnit Newman](test-results/validacao-qa-6bec531/postman/newman.xml)
- [JUnit PostgreSQL](test-results/validacao-qa-6bec531/postgres/postgres.xml) e [log dos cenários de banco](test-results/validacao-qa-6bec531/comandos/postgres.log)
- Cobertura HTML de [unitários backend](test-results/validacao-qa-6bec531/coverage/backend/unit/index.html), [API](test-results/validacao-qa-6bec531/coverage/backend/e2e/index.html) e [frontend](test-results/validacao-qa-6bec531/coverage/frontend/index.html)

A partir da raiz, prepare os binários do PostgreSQL conforme o [guia de QA](README.md#preparação) e execute:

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

## Conteúdo para os slides de práticas de testes

| Slide | Evidência para a apresentação |
| :--- | :--- |
| Estratégia de QA | Vitest, Testing Library e Supertest para unidades, componentes e contratos. Playwright e Newman para jornadas e regressão HTTP. PostgreSQL descartável para persistência e migrações. |
| Jornada de exemplo | Condômino abre o chamado. Síndico indica. Prestador aceita, propõe orçamento, inicia, registra despesa e conclui após a decisão do síndico. A suíte verifica histórico, autorização e bloqueios financeiros. |
| Resultados | 96 unitários de backend, 53 testes Supertest, 139 de frontend, 130 execuções Playwright e 32 asserções Newman bem-sucedidas. Mostrar cobertura por suíte e os relatórios disponíveis. |
| Riscos reproduzidos | O PostgreSQL confirmou o ciclo com reinício e o isolamento de dados. Os testes também reproduziram a falha de instalação, a prontidão incorreta e a mudança de vínculo na reaplicação. |

## Parecer final

As suítes de QA estão atualizadas, reproduzíveis e documentadas. Os quatro cenários divergentes da auditoria passaram em Chromium, Firefox e WebKit, e a coleção Newman está alinhada ao fluxo de aceite. A validação com PostgreSQL real fica parcialmente aprovada enquanto os três defeitos de provisionamento, health e preservação de vínculos estiverem abertos.
