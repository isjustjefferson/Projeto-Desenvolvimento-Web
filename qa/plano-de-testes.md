# Plano de testes de software

**Sistema de Gestão de Chamados de Manutenção Predial**\
Revisão de 13/12/2026 · `development` · `df6311c`\
Responsável por QA · Arthur José ([@ArthurJoseV](https://github.com/ArthurJoseV))

Este plano adapta a estrutura do IEEE 829 ao projeto acadêmico. O objetivo é verificar se os quatro perfis conseguem conduzir um chamado até a conclusão, respeitando a autorização de cada ação, a separação entre condomínios e as decisões financeiras. A instalação e a atualização do banco também fazem parte da avaliação.

## 1. Escopo e referências

| Área | Comportamentos em avaliação | Casos |
| --- | --- | --- |
| Contas e acesso | Cadastro, login, validade da sessão, saída, recuperação de senha, permissões e gestão de usuários | CT-001 a CT-008 |
| Condomínios | Diretório público, entrada, recusa, consulta de membros, isolamento e impacto do desvínculo | CT-009 a CT-014 |
| Chamados | Abertura, sugestão de criticidade, acesso do morador, triagem, indicação, aceite e recusa | CT-015 a CT-021 |
| Atendimento e financeiro | Orçamentos, despesas, comprovantes, OCR, QR Code, conclusão, histórico, reinício e indisponibilidade | CT-022 a CT-034 |
| Interface | Indicadores, fila de triagem, filtros, paginação e uso em tela pequena | CT-035 a CT-037 |
| Banco e prontidão | Carga inicial, instalação pelo guia, esquema incompleto e preservação dos vínculos | CT-038 a CT-041 |
| Verificações complementares | Exclusão de autor de chamado e execução da CI em pull request | CT-042 e CT-043 |

A [matriz de rastreabilidade](Matriz_de_Rastreabilidade.xlsx) usa RF01–RF06, RN01–RN04 e RNF01–RNF03 do [README](../README.md). RF07 e RF08 são referências de orçamento e despesa do plano de QA registrado em `df6311c`. RN05 aparece na [automação financeira](backend/e2e/chamados/financeiro.e2e-spec.ts) e RN07 no [modelo de dados](../db/modelo-de-dados.md). Os fluxos de condomínio e os procedimentos de banco sem código próprio recebem a indicação **Sem ID**.

O fluxo principal verificado é `AGUARDANDO_APROVACAO → AGUARDANDO_ACEITE → REVISADO → EM_ANDAMENTO → CONCLUIDO`. O síndico pode recusar na triagem e o prestador pode recusar a indicação. A [API](../backend/src/chamados/chamados.controller.ts) permite ao administrador aprovar o chamado, embora a redação da RN02 no README cite apenas o síndico. A divergência está registrada em DOC-001.

**Fora do escopo desta rodada** estão carga e estresse, homologação em produção ou nuvem, ensaios em aparelho físico, precisão de IA e OCR em documentos reais e consulta fiscal externa. Há lacunas na candidatura de prestadores, na pesquisa avançada e na rejeição de despesas. A documentação distingue esses limites de falhas reproduzidas.

## 2. Estratégia, níveis e ferramentas

| Nível ou tipo | Técnica e objetivo | Automação |
| --- | --- | --- |
| Unitário | Exercitar serviços, sessões, transições e tratamento da indisponibilidade do Financeiro com dependências controladas | [Vitest no backend](backend/unit/) |
| Componente e interface | Simular interações no DOM, validar mensagens, perfis e dados de formulário. Controlar respostas de OCR e a captura de QR Code | [Vitest, Testing Library e jsdom](frontend/) |
| Integração HTTP | Inicializar a aplicação NestJS em memória e verificar permissões, respostas, dados e transições por rota | [Supertest](backend/e2e/) |
| Sistema e regressão de API | Percorrer a sequência de login, indicação, aceite, decisões financeiras e conclusão com IDs gerados pela execução | [Postman e Newman](postman/README.md) |
| Ponta a ponta e compatibilidade | Interagir com a aplicação pelo navegador. Usar Page Objects e sessões distintas com Chromium, Firefox, WebKit e perfil mobile emulado | [Playwright](e2e/README.md) |
| Integração persistente | Executar SQL real, testar isolamento, reinício de Chamados, operações com o Financeiro e reaplicação das migrações | [Node.js e PostgreSQL](backend/postgres/postgres.test.mjs) |

Dar prioridade às falhas que permitam acesso indevido, alterem vínculos, impeçam a instalação ou liberem uma transição financeira incorreta. Para cada alteração de contrato, conferir o cenário válido e as tentativas que devem ser recusadas. Após uma correção, repetir o caso que demonstrou o problema e o fluxo válido relacionado.

## 3. Ambiente e massa de dados

A referência de execução é Windows, Node.js 24.19.0, PostgreSQL nativo 18.3 e dependências dos lockfiles. O [guia de QA](README.md#preparação) descreve instalação, binários, scripts e diretórios de saída. O [executor local](support/executar.mjs) usa portas de loopback e bancos descartáveis para Playwright, Newman e integração persistente. A execução SQL local usa a [sequência do Compose](../db/scripts/inicializar-compose.sql). A compatibilidade com o PostgreSQL 16 do Compose exige validação própria.

- A carga local cria dez usuários e um condomínio. Moradores distintos permitem testar acesso a chamados próprios e alheios.
- O síndico faz a triagem e decide solicitações, orçamentos e despesas. O prestador indicado e outro profissional permitem verificar a autorização. O administrador cria o segundo condomínio e emite o token de recuperação no fluxo de navegador.
- Os cenários de isolamento criam o segundo gestor, um morador, pedidos e chamados fictícios. A atualização compara uma conta nova com outra já desvinculada.
- Os dados de documentos, valores monetários, imagens e respostas simuladas aparecem nos respectivos casos. Credenciais e tokens ficam fora dos entregáveis.

## 4. Critérios de execução e decisão

**Entrada.** Identificar a revisão, instalar as dependências dos quatro pacotes e verificar o TypeScript das três áreas de QA. Para as suítes persistentes, confirmar os executáveis do PostgreSQL e o isolamento da base. Para E2E, disponibilizar os navegadores e confirmar a inicialização dos serviços.

**Suspensão e retomada.** Interromper a suíte afetada se o ambiente estiver indisponível ou a massa não puder ser isolada. Registrar a causa e prosseguir nas demais. Retomar com a mesma revisão e uma base limpa. Uma divergência produzida no próprio cenário de instalação constitui resultado de teste.

| Estado do caso | Critério aplicado |
| --- | --- |
| Aprovado | Os registros associados confirmam os resultados esperados do recorte descrito. |
| Reprovado | Uma execução válida demonstra divergência. Investigar se a causa está no produto, no procedimento ou no teste. |
| Não executado | Há procedimento definido, sem execução registrada na seleção. |
| Não verificável | A evidência disponível não permite confirmar o resultado da execução. |

**Saída.** Concluir a rodada quando cada caso tiver situação, evidência ou justificativa, cada ocorrência tiver classificação e área indicada, e os resultados estiverem reconciliados por suíte. A aprovação integral exige reteste satisfatório dos defeitos de alta prioridade e confirmação dos casos pendentes. Cobertura de código orienta a análise de lacunas, sem meta percentual arbitrária.

## 5. Riscos e responsabilidades

| Risco | Medida de controle | Área de referência |
| --- | --- | --- |
| Atualização altera vínculos ou a instalação falha | Comparar os vínculos antes e depois, testar uma base vazia e reaplicar a carga | Banco de dados e QA |
| API sinaliza prontidão sem tabelas necessárias | Consultar o endpoint com o esquema incompleto e repetir após correção | Backend e QA |
| Regra escrita diverge do comportamento | Conciliar perfis autorizados com a equipe e revisar roteiro, contrato e histórico | Responsáveis pelos requisitos e backend |
| Simulações escondem limites da interface | Registrar o ponto simulado e separar a verificação em dispositivo físico | Interface e QA |
| Resultados de revisões diferentes são misturados | Identificar a execução, separar asserções e repetições e guardar os relatórios originais | QA |

QA mantém os roteiros, confere evidências e conduz os retestes. As áreas indicadas avaliam e corrigem os itens sob sua responsabilidade. A equipe do projeto decide sobre a entrega com base nas pendências documentadas.

## 6. Entregáveis e leitura

1. [Casos de teste](Casos_de_Teste.xlsx) agrupa os cenários por objetivo funcional. A coluna **Evidência** leva ao primeiro registro relacionado. As abas **Testes** e **Newman** listam os nomes originais, os caminhos da automação e os casos correspondentes.
2. [Matriz de rastreabilidade](Matriz_de_Rastreabilidade.xlsx) relaciona requisitos, regras e casos. **Coberto** indica evidência direta do comportamento central. **Parcial** indica que só parte do requisito foi exercitada. **Sem cobertura identificada** indica ausência de teste no recorte. **Não verificável** indica configuração presente sem comprovação da execução. Cobertura e aprovação são avaliadas separadamente.
3. [Matriz de defeitos](Matriz_de_Defeitos.xlsx) separa ocorrências atuais, históricas e ambientais. A severidade estima o impacto e a prioridade indica a ordem sugerida de tratamento.
4. [Relatório final](RELATORIO_FINAL_QA.md) apresenta os resultados, limites, evidências e síntese para a apresentação.
