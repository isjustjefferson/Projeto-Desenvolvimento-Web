# Relatório final de testes

**Sistema de Gestão de Chamados de Manutenção Predial**\
Consolidação de 13/12/2026 · Branch `development` · Revisão `df6311c`

## 1. Parecer

**Aprovação parcial.** O fluxo de abertura, indicação, aceite, atendimento e conclusão passou nos três navegadores desktop. O banco preservou a sessão, a solução e a despesa aprovada após reinício da API de Chamados. Três cenários falharam no PostgreSQL. O de maior impacto é a reaplicação do roteiro de atualização, que atribuiu condomínio a duas contas que deveriam permanecer desvinculadas.

O sistema reúne moradores, síndicos, prestadores e administradores em uma aplicação web de manutenção predial. QA avaliou as permissões, as transições dos chamados, as decisões financeiras e a integridade dos dados. A conclusão vale para o recorte e o ambiente descritos no [plano de testes](plano-de-testes.md).

## 2. Base de evidências

Esta revisão documental utilizou os arquivos da rodada local de 13/12/2026, executada sobre `dce0620` com a seleção de QA posteriormente registrada em `df6311c`. O nome do diretório de evidências conserva o identificador da base. A revisão documental não executou as suítes novamente.

A auditoria de `6bec531` descreve uma versão anterior. Os commits `4f43e88` e `dce0620` corrigiram automações e problemas de lint nos testes. O commit `df6311c` reduziu a suíte. Os tamanhos de amostra mudaram, portanto os números históricos servem para explicar as correções.

A execução utilizou Windows, Node.js 24.19.0, PostgreSQL 18.3 nativo e dados fictícios. Supertest usou uma aplicação em memória. Playwright, Newman e os testes persistentes usaram serviços locais com bases descartáveis. As verificações com processos separados de Chamados e Financeiro compartilharam o mesmo PostgreSQL.

## 3. Resultados por suíte

| Suíte | Unidade de contagem | Aprovados | Reprovados | Escopo exercitado |
| --- | --- | ---: | ---: | --- |
| Vitest de backend | 17 testes unitários | 17 | 0 | Sessões, usuários, desvínculo, anexos, orçamentos e relatórios |
| Supertest | 15 testes de integração HTTP | 15 | 0 | Cadastro, sessão, acesso por perfil, entrada em condomínio e transições |
| Vitest e Testing Library | 16 testes de interface e lógica | 16 | 0 | Rotas, formulários, OCR, QR Code, paginação e triagem |
| Playwright | 10 cenários distintos | 10 | 0 | Senha, permissão, abertura, recusa, ciclo financeiro, histórico e tela pequena |
| Node.js com PostgreSQL | 6 testes de integração | 3 | 3 | Carga, reinício, segregação, guia de instalação, prontidão e atualização |

São **64 testes distintos**, com **61 aprovados e 3 reprovados**. Cada cenário do Playwright conta uma vez. As asserções da coleção de API têm uma contagem própria.

**Postman e Newman.** As **16 asserções** passaram em 16 itens da coleção. As 31 requisições HTTP incluem 15 logins auxiliares. O fluxo validou a indicação em `AGUARDANDO_ACEITE`, a resposta do prestador, a recusa de orçamento prematuro, os bloqueios financeiros e a conclusão com solução e materiais. A contagem vem do JUnit e das estatísticas da coleção. A lista detalhada do JSON repete os nomes dos itens nas chamadas auxiliares.

**Compatibilidade de navegadores.** O Playwright registrou 10/10 em Chromium, 10/10 em Firefox e 10/10 em WebKit. O perfil mobile do Chromium repetiu o teste de login e painel em 375 × 667, com 1/1. Foram **31 execuções de navegador**, sem casos ignorados, tentativas adicionais ou instabilidade registrada.

**Catálogo funcional.** A [planilha de casos](Casos_de_Teste.xlsx) consolida as automações por objetivo. Dos 43 cenários, 38 foram aprovados, três reprovados, um não foi executado e um ficou sem resultado verificável. Uma jornada pode sustentar mais de um cenário. Essas linhas não são execuções adicionais.

## 4. Cobertura

| Relatório V8 | Linhas | Instruções | Ramos | Funções |
| --- | ---: | ---: | ---: | ---: |
| [Unitários de backend](test-results/validacao-academica-dce0620/coverage/backend/unit/coverage-summary.json) | 33,73% | 32,52% | 19,36% | 40,54% |
| [API com Supertest](test-results/validacao-academica-dce0620/coverage/backend/e2e/coverage-summary.json) | 36,05% | 34,07% | 17,89% | 41,58% |
| [Interface](test-results/validacao-academica-dce0620/coverage/frontend/coverage-summary.json) | 27,25% | 26,21% | 22,80% | 20,31% |

As medições são independentes e usam conjuntos de arquivos diferentes. Os percentuais não incluem Playwright, Newman ou a integração com PostgreSQL. Os ramos da API tiveram o menor percentual. As lacunas incluem ações de terceiros, decisões alternativas e erros de entrada.

A [matriz de rastreabilidade](Matriz_de_Rastreabilidade.xlsx) registra 17 identificadores existentes. Cinco têm cobertura direta do comportamento central, dez têm cobertura parcial, um não tem teste identificado e um depende de evidência externa. Dois grupos adicionais sem identificador formal tratam de condomínios e banco. A cobertura indica o que foi exercitado, inclusive quando o resultado foi uma falha.

## 5. Defeitos e reprodução

| Ocorrência | Resultado observado | Critério para encerramento |
| --- | --- | --- |
| DEF-001 · CT-039 · P04 | Em base vazia, a ordem do guia Supabase chega a `07_seed_demo.sql` sem a relação `condominios`. O script falha na linha 10. | A instalação documentada conclui e a consulta encontra um condomínio. |
| DEF-002 · CT-040 · P05 | Sem a migração 15, `GET /api/health` retorna 200. O controlador verifica sessões e OCR. | O endpoint responde 503 com esquema incompleto e volta a 200 com os objetos necessários. |
| DEF-003 · CT-041 · P06 | Após a atualização, os vínculos passaram de `[null, null]` para `[1, 1]`. Uma conta era nova, a outra havia sido desvinculada. | A atualização preserva os dois vínculos nulos e continua tratando corretamente os dados legados. |

A primeira falha é do procedimento documentado, reproduzido localmente. As outras envolvem o comportamento da API e a integridade dos dados. Após a [preparação do ambiente](README.md#preparação), os seguintes comandos selecionam cada caso em banco descartável.

```powershell
npm --prefix qa run test:postgres -- --test-name-pattern "ordem documentada"
npm --prefix qa run test:postgres -- --test-name-pattern "schema incompleto"
npm --prefix qa run test:postgres -- --test-name-pattern "atualização documentada"
```

A [matriz de defeitos](Matriz_de_Defeitos.xlsx) reúne essas três falhas e mais oito registros de natureza distinta. Há duas divergências de documentação, dois problemas históricos de lint sem reteste integral das aplicações, três problemas de automação corrigidos e um impedimento de Docker contornado com PostgreSQL nativo. A aba **Melhorias** separa as sugestões de cobertura das ocorrências. A aprovação por administrador em A10 coincide com o controlador e diverge do texto da RN02. A equipe precisa conciliar essa regra antes de classificar o comportamento como falha.

## 6. Evidências e limites

Os códigos da planilha remetem aos arquivos locais em `qa/test-results/validacao-academica-dce0620/`. Essa pasta é ignorada pelo Git. As abas **Testes** e **Newman** preservam o nome, o resultado e a origem de cada registro, mesmo quando o destinatário não possui os arquivos brutos.

| Referência | Evidência da rodada | Comando em `qa/` |
| --- | --- | --- |
| U01–U17 | [JUnit de unitários](test-results/validacao-academica-dce0620/backend-unit.xml) | `npm run coverage:backend` |
| A01–A15 | [JUnit da API](test-results/validacao-academica-dce0620/backend-api.xml) | `npm run coverage:api` |
| I01–I16 | [JUnit da interface](test-results/validacao-academica-dce0620/frontend.xml) | `npm run coverage:frontend` |
| B01–B10 | [Playwright JSON](test-results/validacao-academica-dce0620/playwright/playwright.json) e [HTML](test-results/validacao-academica-dce0620/playwright-html/index.html) | `npm run test:e2e` |
| N01–N16 | [Newman JUnit](test-results/validacao-academica-dce0620/postman/newman.xml) e [estatísticas](test-results/validacao-academica-dce0620/postman/newman.json) | `npm run test:postman` |
| P01–P06 | [PostgreSQL JUnit](test-results/validacao-academica-dce0620/postgres/postgres.xml) e [roteiros](backend/postgres/postgres.test.mjs) | `npm run test:postgres` |

- **CT-042, RN07.** Existe uma restrição de exclusão no [modelo do banco](../db/03_chaves_estrangeiras.sql). A seleção não executou o teste de exclusão física de um autor com chamado.
- **CT-043, RNF03.** O [workflow de CI](../.github/workflows/ci.yml) prevê testes no evento de pull request. Os arquivos locais não demonstram uma execução de PR para esta revisão.
- **Dispositivos e serviços.** A câmera, as respostas de OCR e o provedor de classificação foram simulados nos testes específicos. A sugestão automática foi observada no navegador com IA externa desativada. A rodada não mede precisão em notas reais, inferência com Ollama ou funcionamento em dispositivo físico.
- **Histórico.** As referências a `AUDITORIA_FINAL.md` na matriz correspondem ao relatório local sobre `6bec531`. A revisão de QA anterior registrou as três checagens TypeScript sem erros. Não há JUnit dessas checagens na pasta da rodada.

## 7. Conclusão e slide de práticas de testes

A demonstração local pode usar o fluxo validado de indicação, aceite e controle financeiro. Antes da aprovação integral, a prioridade é preservar os vínculos na atualização, corrigir a ordem do guia e ajustar a prontidão. Depois, repetir P04–P06 e os três controles positivos. Como melhoria de cobertura, priorizar a exclusão protegida pela RN07 e as alterações de chamados por terceiros.

**Texto para um slide**

- **Estratégia** · Vitest e Testing Library para unidades e interface, Supertest para API, Playwright para jornadas e PostgreSQL descartável para persistência.
- **Resultado** · 61 de 64 testes distintos passaram. A coleção Newman aprovou 16 de 16 asserções.
- **Compatibilidade** · 31 execuções aprovadas em três navegadores desktop e um perfil mobile emulado.
- **Achado principal** · A atualização voltou a vincular duas contas sem condomínio. A equipe também reproduziu falhas de instalação e prontidão.
