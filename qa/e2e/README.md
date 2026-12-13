# 🎭 Testes End-to-End (E2E) com Playwright

**Responsável:** Arthur José (QA)  
**Status:** ✅ Automatizado  
**Versão:** 2.1

Esta pasta contém os testes de ponta a ponta em Chromium, Firefox, WebKit e no perfil mobile Chromium com emulação de Pixel 5.

---

## 📁 Estrutura

```
e2e/
├── playwright.config.ts              # Projetos, sincronização e relatórios Playwright
├── package.json                      # Playwright e comandos de execução
├── tsconfig.json                     # Configuração TypeScript
│
├── fixtures/
│   └── auth.ts                       # Contas fictícias do seed local e login por perfil
│
├── pages/                            # Page Objects (padrão POM)
│   ├── LoginPage.ts
│   ├── DashboardPage.ts
│   ├── ChamadosPage.ts
│   └── ChamadoDetalhePage.ts
│
└── tests/                            # Specs de teste
    ├── auth.spec.ts                  # CT-AUTH-01 a CT-AUTH-05 (login, cadastro, reset, rotas)
    ├── chamados.spec.ts              # CT-CHAM-01, 02, 09 (abertura, classificação e filtros)
    ├── ciclo-vida.spec.ts            # CT-CHAM-03 ao 08 (fluxo completo + recusa + histórico)
    ├── orcamentos-despesas.spec.ts   # CT-ORC-01..03 (RN05) e CT-DESP-01..02
    ├── rbac.spec.ts                  # CT-RBAC-01 ao 07 (controle de acesso por perfil)
    ├── dashboard.spec.ts             # CT-DASH-01, 02 (métricas e fila de triagem)
    └── ui.spec.ts                    # CT-UI-01 (responsividade mobile/tablet e senha)
```

---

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

## 📋 Cenários Automatizados

- `auth.spec.ts`: login das seis contas fictícias, erro de credenciais, cadastro/exclusão de conta, redefinição com token administrativo de uso único, proteção do endpoint automático e redirecionamentos.
- `chamados.spec.ts`: abertura de chamado com sugestão automática, validação de campos obrigatórios, filtros por status e alternância cards/lista.
- `ciclo-vida.spec.ts`: abertura → indicação → aceite do prestador → atendimento → validação RN04 → conclusão e histórico. Também cobre recusa na triagem.
- `orcamentos-despesas.spec.ts`: envio/aprovação de orçamento, bloqueio de início com orçamento pendente (RN05), lançamento/aprovação de despesa e bloqueio de conclusão com despesa pendente.
- `rbac.spec.ts`: isolamento por perfil (RN01–RN03), acesso do síndico à lista de membros e restrições de usuários e relatórios.
- `dashboard.spec.ts`: métricas e visibilidade da fila de triagem por perfil.
- `ui.spec.ts`: responsividade mobile (`375×667`), tablet (`768×1024`) e botão mostrar/ocultar senha.
