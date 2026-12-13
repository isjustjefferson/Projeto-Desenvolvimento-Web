# 📋 Plano de testes de software

**Projeto** Sistema de Gestão de Chamados de Manutenção Predial

**Responsável por QA** Arthur José ([@ArthurJoseV](https://github.com/ArthurJoseV))

**Revisão** Dezembro de 2026, sobre `dce0620`

## 1. Objetivo e escopo

A suíte acadêmica verifica o caminho de um chamado desde a abertura até a conclusão, as permissões dos quatro perfis, as decisões financeiras e a integridade dos vínculos entre contas e condomínios.

O inventário tem **80 casos e verificações**. Cada teste Vitest, Playwright ou Node.js conta uma vez. Cada requisição principal da coleção Postman tem uma verificação `pm.test`. Os logins auxiliares, as etapas de uma jornada e as repetições em outros navegadores ficam fora dessa soma.

| Camada | Quantidade | Foco |
| --- | ---: | --- |
| [Unitários do backend](backend/unit/) | 17 | Sessões, usuários, desvínculo, classificação, anexos, orçamentos, despesas, relatórios e indisponibilidade do Financeiro |
| [API com Supertest](backend/e2e/) | 15 | Contratos HTTP, acesso por perfil, solicitações, decisões e histórico |
| [Interface com Vitest e Testing Library](frontend/) | 16 | Rotas protegidas, perfis, senha, listagem, triagem, despesas, OCR e QR Code |
| [Playwright](e2e/tests/) | 10 | Fluxos completos pela interface e acesso em tela pequena |
| [Postman e Newman](postman/) | 16 | Uma jornada HTTP com dados criados em sequência, incluindo os bloqueios de negócio |
| [PostgreSQL](backend/postgres/postgres.test.mjs) | 6 | Instalação, sessão, reinício, isolamento, prontidão e atualização |
| **Total** | **80** | **101 execuções** com os projetos de navegador habilitados |

## 2. Rastreabilidade

Os identificadores `CT` indicam passos ou cenários do plano. Uma jornada do Playwright pode verificar vários passos no mesmo chamado. A matriz registra a parte de cada requisito coberta pela seleção.

| Requisito | Comportamento esperado | Evidência automatizada |
| --- | --- | --- |
| RF01 | Cadastro de condômino, login, logout e redefinição com token de uso único | [Autenticação da API](backend/e2e/auth.e2e-spec.ts), CT-AUTH-02 e CT-AUTH-04 |
| RF02 | A abertura registra o autor, o local e a categoria. A prioridade oficial depende da triagem | [Abertura](backend/e2e/chamados/abertura.e2e-spec.ts) e CT-CHAM-01 |
| RF03 | A triagem permite recusa com motivo ou indicação. O prestador pode aceitar ou recusar a indicação | [Triagem](backend/e2e/chamados/triagem.e2e-spec.ts) e CT-CHAM-03 a 07 |
| RF04 | Histórico registra abertura, indicação, aceite, início e conclusão | [Atendimento](backend/e2e/chamados/atendimento.e2e-spec.ts) e CT-CHAM-08 |
| RF05 | O síndico vê as métricas e a fila de triagem ordenada | CT-DASH-01 e [Dashboard](frontend/pages/Dashboard.test.tsx) |
| RF06 | Filtro de categoria, paginação e alternância entre cartões e lista preservam o recorte | [ChamadosLista](frontend/pages/ChamadosLista.test.tsx) |
| RF07 | Prestador envia orçamento após o aceite. O síndico pode aprovar ou rejeitar | CT-ORC-01 a 03 e [API financeira](backend/e2e/chamados/financeiro.e2e-spec.ts) |
| RF08 | Lançamento com validação de CPF/CNPJ, chave e anexo. O preenchimento manual continua disponível se o OCR falhar | CT-DESP-01 e 02 e [componentes de despesa](frontend/components/) |
| RN01 | Condômino só vê seus chamados. Um acesso direto a chamado alheio devolve 404 | [Consultas](backend/e2e/chamados/consultas.e2e-spec.ts), CT-RBAC-02 e Newman |
| RN02 | A gestão pode indicar prestador. O condômino não pode aprovar | [Triagem](backend/e2e/chamados/triagem.e2e-spec.ts) e [permissões da interface](frontend/rbac.test.ts) |
| RN03 | Só o prestador indicado responde à indicação. Outro prestador não pode concluir o atendimento | [Atendimento](backend/e2e/chamados/atendimento.e2e-spec.ts) |
| RN04 | Conclusão exige solução e materiais | CT-CHAM-06 e 07 e Newman |
| RN05 | O atendimento só começa após a decisão de todos os orçamentos pendentes | [API financeira](backend/e2e/chamados/financeiro.e2e-spec.ts), CT-ORC-03 e Newman |
| RNF01 | Login utilizável em 375 × 667 e painel sem rolagem horizontal | CT-UI-01 |
| RNF02 | A API deve informar indisponibilidade com o schema incompleto | [Integração PostgreSQL](backend/postgres/postgres.test.mjs) |

## 3. Ambiente e dados

Supertest cria uma aplicação em memória por teste. A integração persistente, o Newman e o Playwright usam bancos PostgreSQL descartáveis em loopback. A preparação, os comandos e os caminhos de evidência estão no [guia de QA](README.md#preparação).

| Perfil | Papel na demonstração |
| --- | --- |
| Condômino | Ana abre chamados. Os registros de Carlos permitem conferir o isolamento entre moradores. |
| Síndico | Ricardo faz a triagem, indica o prestador e decide orçamentos e despesas. |
| Prestador | João responde à indicação e executa o serviço. Outros prestadores permitem verificar os limites da atribuição. |
| Administrador | A gestão emite o token para a conta fictícia de recuperação. O administrador global deve ficar fora da lista de membros do condomínio. |

Os testes de [condomínios](backend/e2e/condominios.e2e-spec.ts) verificam o diretório público e a recusa de solicitação de entrada. Os de [desvínculo](backend/unit/usuarios/desvincular.service.spec.ts) verificam o impacto, o bloqueio sem confirmação, a reabertura de chamados e os limites de atuação do síndico. CT-RBAC-06 confere a lista de membros do síndico na interface.

## 4. Roteiro para demonstração

1. Acessar a aplicação como morador e abrir um chamado. A sugestão automática aparece enquanto ele está em `AGUARDANDO_APROVACAO`.
2. Indicar um prestador como síndico e conferir `AGUARDANDO_ACEITE`. Somente o prestador indicado pode aceitar e passar para `REVISADO`.
3. Enviar um orçamento. Verificar o bloqueio do início até a decisão do síndico. Após a aprovação, iniciar o atendimento.
4. Lançar uma despesa e tentar concluir. Confirmar o bloqueio enquanto a despesa estiver pendente.
5. Aprovar a despesa, registrar solução e materiais e concluir. Conferir o histórico na jornada sem orçamento e a persistência após reinício na suíte PostgreSQL.

## 5. Critérios de avaliação e limites

Executar as seis suítes e as três checagens TypeScript. Conferir as regras RN01 a RN05, os resultados em Chromium, Firefox, WebKit e mobile, e os relatórios de cobertura por camada. Registrar as divergências com o resultado esperado e o observado.

A seleção reduz a verificação de variações de dados, utilitários, componentes visuais, contratos de schema e operações administrativas. A pesquisa textual avançada, o layout em tablet e a câmera de um dispositivo físico exigem conferência separada. Os três casos de regressão de banco permanecem ativos no [relatório de QA](RELATORIO_FINAL_QA.md).
