# 🎭 Testes End-to-End (E2E) com Playwright

**Responsável:** Arthur José (QA)  
**Status:** ✅ Automatizado  
**Versão:** 2.2

Esta pasta contém os testes de ponta a ponta em Chromium, Firefox, WebKit e no perfil mobile Chromium com emulação de Pixel 5.

---

## Cenários automatizados

| Arquivo | Casos | Comportamento verificado |
| --- | ---: | --- |
| [auth.spec.ts](tests/auth.spec.ts) | 2 | CT-AUTH-02 e 04 verificam senha inválida e redefinição com token administrativo de uso único |
| [chamados.spec.ts](tests/chamados.spec.ts) | 1 | CT-CHAM-01 verifica abertura, status inicial e sugestão automática |
| [ciclo-vida.spec.ts](tests/ciclo-vida.spec.ts) | 2 | CT-CHAM-03 a 08 cobrem a conclusão sem orçamento, com histórico e validação dos campos, e a recusa na triagem |
| [orcamentos-despesas.spec.ts](tests/orcamentos-despesas.spec.ts) | 1 | CT-ORC-01 a 03 e CT-DESP-01 e 02 verificam o bloqueio do início e da conclusão até a aprovação |
| [rbac.spec.ts](tests/rbac.spec.ts) | 2 | CT-RBAC-02 e 06 verificam o acesso a um chamado alheio e a lista de membros do síndico |
| [dashboard.spec.ts](tests/dashboard.spec.ts) | 1 | CT-DASH-01 verifica métricas e fila de triagem |
| [ui.spec.ts](tests/ui.spec.ts) | 1 | CT-UI-01 verifica login em 375 × 667 e ausência de rolagem horizontal no painel |

Cada projeto desktop executa os 10 casos. O projeto `mobile-chrome` repete o caso de `ui.spec.ts` com emulação de Pixel 5. São **31 execuções** por rodada completa.

As [fixtures](fixtures/auth.ts) preparam as sessões com contas fictícias. Os [Page Objects](pages/) encapsulam seletores e ações de login, dashboard, abertura e detalhe do chamado. Cada jornada abre seus próprios chamados quando precisa alterar o estado dos dados.

## 🚀 Como Usar

Execute com `npm test` para preparar o PostgreSQL, aplicar os scripts SQL e iniciar API e Vite em portas locais livres. Cada execução usa seu próprio banco e o seed fictício do Compose. As fixtures consomem essa massa e cada teste recebe um contexto de navegador separado.

### Instalação

```bash
# Na raiz, após disponibilizar os binários do PostgreSQL
npm ci --prefix backend
npm ci --prefix frontend
npm ci --prefix qa/e2e
npm --prefix qa/e2e run install:browsers
```

Veja a [preparação do PostgreSQL](../README.md#preparação) para indicar o diretório dos binários, se necessário.

### Executando os testes

```bash
# Na pasta qa/e2e

# Modo interativo com UI do Playwright
npm run test:ui

# Projetos individuais
npm run test:chromium
npm run test:firefox
npm run test:webkit
npm run test:mobile

# Todos os browsers configurados
npm test

# Modo headed (abre o navegador visualmente)
npm run test:headed

# Spec específico
npm run test:auth
npm run test:chamados
npm run test:ciclo
npm run test:orcamentos
npm run test:rbac
npm run test:dashboard
npm run test:ui-spec

# Ver relatório HTML após os testes
npm run report
```

HTML em `qa/e2e/playwright-report/`. JUnit, JSON, logs, screenshots e traces de falhas em `qa/test-results/playwright/`. Para listar os projetos e casos sem os serviços, use `npm test -- --list`. [Relatores do Playwright](https://playwright.dev/docs/test-reporters)

---
