# Sistema de Gestão de Chamados de Manutenção

Plataforma web para acompanhar a manutenção de condomínios, da abertura do chamado à aprovação das despesas. Moradores registram problemas, síndicos fazem a triagem e prestadores documentam o atendimento. O histórico reúne as movimentações, os responsáveis e as decisões financeiras.

[Abrir a demo](https://projeto-desenvolvimento-web-33on.onrender.com/) · [Saúde da API](https://projeto-desenvolvimento-web-33on.onrender.com/api/health) · [Arquitetura e infraestrutura](docs/arquitetura/README.md) · [Execução local](#como-rodar-localmente) · [Qualidade](qa/README.md)

> Esta página descreve a revisão de desenvolvimento. A referência de publicação da demo é a `main`. O [guia de arquitetura](docs/arquitetura/README.md) identifica as revisões comparadas e as diferenças que afetam a demonstração.

---

## Fluxo do chamado

```text
AGUARDANDO_APROVACAO
  ├─ recusa na triagem ──► RECUSADO
  ├─ indicação ──────────► AGUARDANDO_ACEITE ── aceite ──► REVISADO
  └─ candidato escolhido ────────────────────────────────► REVISADO

REVISADO com prestador ──► EM_ANDAMENTO ──► CONCLUIDO
```

1. **Abertura:** o condômino (ou o síndico) abre o chamado pelo celular ou desktop, informando categoria, local (prédio, andar, sala), descrição e, se quiser, uma foto. O sistema sugere uma criticidade automaticamente.
2. **Triagem.** O síndico pode recusar o chamado, selecionar um candidato ou indicar um prestador. A indicação direta aguarda resposta.
3. **Atendimento.** Com prestador definido e sem orçamento pendente, o serviço pode começar. Durante a execução, é possível lançar despesas e anexar comprovantes.
4. **Conclusão:** o prestador registra a solução e os materiais usados. Se houver despesa pendente de aprovação do síndico, a conclusão fica bloqueada.

Toda transição de status gera um registro de histórico com autor, data/hora e observação.

### Candidatura e indicação de prestadores

O prestador pode se candidatar a um chamado disponível da sua especialidade. Se o síndico fizer uma indicação direta, o prestador responde. Em [`main` na revisão 7e69b6b1](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/tree/7e69b6b14431e25b1a04c2879b959d7da402eb07), a recusa da indicação leva a `RECUSADO_PELO_PRESTADOR`. A [alteração posterior em desenvolvimento](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/848f5cff) libera o prestador e devolve o chamado a `REVISADO` para nova candidatura. A recusa do chamado pelo síndico é uma decisão distinta.

## Perfis de acesso

| Perfil | O que pode fazer |
| :--- | :--- |
| **Condômino** | Entra no condomínio por código de convite, abre chamados e acompanha apenas os próprios. |
| **Prestador de Serviços** | Solicita entrada em um condomínio, consulta chamados abertos da sua especialidade, pode se candidatar e vê os chamados atribuídos a ele; inicia, lança despesas e conclui. Pode ser profissional autônomo (CPF) ou empresa (CNPJ). |
| **Síndico** | Faz a triagem, indica prestadores ou escolhe candidatos, decide sobre orçamentos e despesas, abre chamados e acessa relatórios. Também gerencia convites, solicitações de entrada, cadastros locais e tokens de redefinição de senha. |
| **Administrador** | Cria condomínios, compartilha o código de convite e define ou troca o gestor de cada condomínio. Também usa a área técnica de cadastros: cria usuários de qualquer perfil, altera cargos e edita o detalhe de condôminos e prestadores. |

Na API, os perfis são `CONDOMINO`, `PRESTADOR`, `SINDICO` e `ADMINISTRADOR`.

### Entrada em condomínio e recuperação de senha

- **Multi-condomínio:** o cadastro cria a conta sem vínculo. O condômino usa o **código de convite** do condomínio; o prestador escolhe o condomínio em uma lista pública e envia uma solicitação. A entrada só pode ser pedida com o cargo que a conta já tem, e o síndico apenas aprova ou recusa. Contas criadas pelo cadastro público começam como condômino; para entrar como prestador, o administrador altera o cargo antes. Cada usuário pertence a **um condomínio** (o administrador não tem vínculo).
- **Gestor:** o administrador define o síndico de cada condomínio. Só pode haver um gestor ativo por condomínio.
- **Senha:** o síndico ou o administrador gera um token de redefinição para o usuário. O usuário informa o token e a nova senha em “Esqueci a senha”. O envio automático por e-mail segue indisponível.


O [esquema atual](db/01_tipos.sql) usa os mesmos nomes de perfis da API. A [migração 06](db/06_migracao_papel.sql) renomeia os valores legados. A coluna `chamados.tecnico_id` continua identificando o prestador.

---

## O que já está implementado

### Frontend (`frontend/`)
- Login, cadastro e gestão da própria conta (dados, foto, exclusão). A recuperação de senha usa um token gerado pelo síndico ou administrador; o envio automático por e-mail continua indisponível.
- **Entrada em condomínio:** condômino por código de convite e prestador por solicitação; a tela mostra o status pendente/recusado e um aviso para usuários sem vínculo.
- **Gestão de condomínios (administrador):** cadastro, código de convite e definição/troca do gestor.
- **Solicitações de entrada (síndico):** código de convite do condomínio com botão de copiar, aprovação (com especialidade ou setor) ou recusa e geração de token de redefinição de senha.
- **Dashboard** com indicadores (abertos, concluídos, aguardando triagem, críticos pendentes), distribuição por status, prioridade e categoria, e a **fila de triagem do síndico** listando os chamados aguardando aprovação.
- **Lista de chamados** com busca e filtros (status, prioridade, categoria e condômino), filtros compartilháveis pela URL, **alternância entre cards e lista compacta** e **paginação**. Prestadores têm abas para chamados disponíveis e atribuídos, com recorte por especialidade.
- Abertura de chamado com foto; detalhe do chamado com triagem, atendimento, conclusão, histórico e despesas (lançamento, anexos, aprovação e rejeição).
- Candidatura do prestador, seleção de candidatos pelo síndico e aceite/recusa de indicações diretas, integradas ao backend.
- **Relatório de despesas** para o síndico.
- **Usuários:** o administrador cadastra qualquer perfil, altera cargos e edita o detalhe de condôminos e prestadores. O síndico cadastra condôminos e prestadores, já vinculados ao próprio condomínio. Quem vira prestador começa com o detalhe “Manutenção”.
- Controle de acesso por perfil nas rotas e na interface; validação das respostas da API com Zod.
- Componente de campo monetário com máscara de R$ (`CampoMoeda`).

### Backend (`backend/`)
- **Base da API:** NestJS 12 (TypeScript/ESM) sob `/api`; validação global de DTOs (`ValidationPipe`, `whitelist` + `transform`); limite de corpo `40mb` para payloads com imagem base64; proteção de mutações por origem/cabeçalho (`X-Predial-Request` + `Sec-Fetch-Site`); logs HTTP estruturados em JSON e filtro global de erros (`backend/src/main.ts`, `backend/src/app.config.ts`).
- **Auth e autorização:** login, cadastro, logout e redefinição de senha por token. Sessão de 8h em cookie HttpOnly `predial_sessao`, persistida/validada/revogada no backend. `forgot/reset-password` seguem indisponíveis. RBAC por `AuthGuard` + `RolesGuard` (`CONDOMINO`, `PRESTADOR`, `SINDICO`, `ADMINISTRADOR`) (`backend/src/auth/*`, `backend/src/common/guards/*`).
- **Módulos/rotas implementadas:**
  - `chamados`: listar/detalhar/resumo, abrir, aprovar, recusar, iniciar, concluir, candidaturas (listar/solicitar/selecionar), atribuição direta e resposta de aceite/recusa (`backend/src/chamados/chamados.controller.ts`).
  - `financeiro`: orçamentos (listar/criar/aprovar/rejeitar), despesas/anexos (CRUD, download de anexo), aprovação/rejeição de despesas (`backend/src/financeiro/financeiro.controller.ts`).
  - `ocr` atende rascunhos e anexos salvos. O worker usa `POST /api/fiscal/trabalhos/reservar` e `POST /api/fiscal/trabalhos/:id/finalizar`, protegidos por `X-Ocr-Worker-Token`. Veja o [contrato HTTP](backend/src/financeiro/ocr.controller.ts).
  - `usuarios`: listar/resumo/criar, alterar cargo, editar detalhe, gerar token de reset, impacto de desvinculação e desvincular (`backend/src/usuarios/usuarios.controller.ts`).
  - `condominios` e `solicitacoes` cobrem listagem pública e administrativa, criação, consulta do próprio condomínio, gestor, convite e decisões de entrada. Veja os [controladores](backend/src/condominios/).
  - `relatorios`: relatório de despesas. `health`: conexão do banco + verificação de schema obrigatório (sessões, OCR, aceite/candidaturas, condomínios).
- **Regras de negócio.** O sistema considera perfil, condomínio e estado do chamado. O [CHECK da RN04](db/04_check_rn04.sql) exige solução e materiais. A API também bloqueia a conclusão com despesas pendentes. A criticidade combina regras locais e, opcionalmente, o serviço de IA.
- **Persistência.** PostgreSQL com TypeORM e `synchronize: false`. O [módulo de banco](backend/src/database/database.module.ts) desativa a conexão em modo de teste. As suítes com dados em memória são complementadas por [testes com PostgreSQL real](qa/backend/postgres/postgres.test.mjs).
- **Execução split:** `AppModule` (monólito), `ChamadosAppModule` + proxy financeiro por `FINANCEIRO_URL`, `FinanceiroAppModule` por `APP_SERVICE=financeiro`. No modo separado, `FINANCEIRO_TOKEN` é obrigatório; o Financeiro valida token interno e o Chamados valida a sessão antes de encaminhar rotas financeiras.
- **Config/scripts:** `.env` (`DATABASE_URL`/`DB_*`, `DB_SSL*`, `PORT`, `APP_SERVICE`, `FINANCEIRO_URL`, `FINANCEIRO_TOKEN`, `OCR_WORKER_TOKEN`, `CRITICIDADE_IA_*`). Scripts: `npm --prefix backend run build|start:dev|start:prod|lint|test|test:e2e|verificar:ia|preparar:demo`.

### Banco de dados (`db/`)
- Modelo de dados completo (minimundo, conceitual, lógico e físico) em [`db/modelo-de-dados.md`](db/modelo-de-dados.md).
- DDL em SQL separado por etapa (tipos, tabelas, chaves estrangeiras, CHECK da RN04, índices), incluindo despesas e anexos.
- Migração de condomínios e solicitações de entrada em [`db/15_condominios.sql`](db/15_condominios.sql), com código de convite, vínculo do usuário e isolamento dos chamados.
- Script de provisionamento: [`db/scripts/iniciar-banco.ps1`](db/scripts/iniciar-banco.ps1).

### QA (`qa/`)
- [Plano de testes](qa/plano-de-testes.md) com matriz de rastreabilidade e massa de dados.
- Coleção do Postman para testes de API e roteiro de testes E2E com Playwright. Veja [`qa/README.md`](qa/README.md).

---

## Situação dos requisitos

### Requisitos Funcionais (RF)
| Código | Requisito | Situação |
| :--- | :--- | :--- |
| RF01 | Cadastro e login segmentados por perfil | ✅ Implementado |
| RF02 | Abertura de chamado com categoria, local e descrição | ✅ Implementado (com foto opcional) |
| RF03 | Gestão de status do chamado | ✅ Abertura, triagem, candidatura, indicação, aceite, recusa, execução e conclusão. O tratamento de recusa pelo prestador varia por revisão, conforme o fluxo acima. |
| RF04 | Histórico de movimentações (quem, o quê, quando) | ✅ Implementado |
| RF05 | Dashboard com métricas de chamados | 🟡 Parcial: abertos, críticos pendentes e categorias. Faltam o MTTR e o ranking de locais |
| RF06 | Busca e filtros por período, local, categoria, prestador, prioridade e status | 🟡 Parcial: todos disponíveis na API; a tela ainda não filtra por período, local e prestador |

### Regras de Negócio (RN)
| Código | Regra | Situação |
| :--- | :--- | :--- |
| RN01 | O condômino só vê e interage com os próprios chamados | ✅ Implementado |
| RN02 | O síndico define a prioridade e atribui o prestador | A API também permite ao administrador executar essas operações. A sugestão automática é distinta da decisão de triagem. |
| RN03 | O prestador só altera chamados atribuídos a ele | ✅ Implementado |
| RN04 | A conclusão exige o registro da solução e dos materiais | ✅ Implementado (API e CHECK no banco) |

### Requisitos Não Funcionais (RNF)
| Código | Requisito | Situação |
| :--- | :--- | :--- |
| RNF01 | Interface mobile-first e responsiva | ✅ Implementado |
| RNF02 | Rota de saúde e logs estruturados | ✅ Validado na demo com `GET /api/health`, logs HTTP em JSON e eventos da fila PaddleOCR |
| RNF03 | Testes automatizados e deploy condicionado ao CI | ✅ GitHub Actions executa verificações em pushes e pull requests. API e frontend publicam pela `main` após o CI no Render. O classificador Python é atualizado manualmente. |

### Entregas de arquitetura e infraestrutura

O [README técnico de arquitetura e infraestrutura](docs/arquitetura/README.md) compara a demo com a execução local e explica os fluxos, as dependências e o comportamento em caso de falha. Consulte também o [manual de operação](docs/arquitetura/OPERACAO.md) e o [levantamento dos commits de Elton Santos](docs/arquitetura/CONTRIBUICOES.md).

- **Deploy da demo:** frontend, API e classificador de criticidade publicados no Render a partir da `main`. A API e o frontend aguardam o CI para novos deploys automáticos.
- **Banco:** PostgreSQL gerenciado no Supabase, com migrações versionadas para sessões, OCR, aceite, condomínios e candidaturas. O health check verifica conexão e estruturas obrigatórias.
- **Observabilidade:** logs HTTP estruturados e eventos de enfileiramento, reserva, conclusão e falha de OCR. O health check e os logs foram verificados na demo.
- **PaddleOCR:** worker no computador do operador consome a fila da API. A leitura e o preenchimento de valor, fornecedor e descrição foram validados na demo publicada pela `main`.
- **Classificador de IA:** serviço Python integrado à API para sugerir a criticidade dos chamados, com regras como alternativa quando a IA estiver indisponível. A sugestão foi validada na demo.

O [backlog versionado](backlog_de_ajustes_e_implementa_es_revis_o_2.md) registra as validações e as pendências. Os arquivos locais `BACKLOG.md`, `BACKLOG_2.md` e `BACKLOG_3.md` continuam ignorados pelo Git.

---

## Stack

| Camada | Tecnologias |
| :--- | :--- |
| Frontend | React 18, Vite, TypeScript, Tailwind CSS, TanStack Query, React Router, Zod |
| Backend | Node.js, NestJS, TypeScript, class-validator, bcrypt |
| Banco de dados | PostgreSQL, TypeORM |
| Criticidade | Regras em TypeScript e FastAPI opcional com Ollama ou provedor compatível com OpenAI Chat |
| Leitura de notas | Python, PaddleOCR, fila no PostgreSQL e extração de campos no navegador |
| Infraestrutura | Docker Compose, GitHub Actions, Render e Supabase |
| Testes | Vitest e Testing Library (frontend), Vitest e Supertest (backend), Postman, Playwright |

A SPA React usa a API NestJS. O ambiente local pode executar a API em um processo ou separar Chamados e Financeiro em dois processos. O código fica no mesmo repositório.

## Estrutura do repositório

```text
.
├── backend/    API NestJS (src/)
├── frontend/   SPA React + Vite
├── ia-service/ FastAPI para sugestão de criticidade
├── ocr-worker/ Processo Python que reserva e processa imagens
├── .github/    Workflow do GitHub Actions
├── docs/       Arquitetura, operação e histórico de contribuições
├── compose.yaml             API integrada e PostgreSQL
├── compose.financeiro.yaml  Separação de Chamados e Financeiro
├── db/         Modelo de dados, DDL e script de provisionamento
├── qa/         Testes de backend/frontend, fixtures, configurações, Postman e plano de testes
└── README.md   Documentação do projeto
```

---

## Como rodar localmente

### Com Docker Compose

Na raiz do repositório, use Docker Compose v2 para iniciar Chamados, Financeiro e PostgreSQL local com dados fictícios.

```powershell
$env:FINANCEIRO_TOKEN = [guid]::NewGuid().ToString('N')
docker compose -p predial-local -f compose.yaml -f compose.financeiro.yaml up -d --build --wait
Invoke-RestMethod http://127.0.0.1:3000/api/health
Invoke-RestMethod http://127.0.0.1:3001/api/health
```

Os dois health checks devem retornar `status: ok` e `database: up`. Um retorno `503` com `schema: incomplete` indica que falta uma estrutura obrigatória de sessões, OCR, aceite, candidaturas ou condomínios. Em um volume novo, o Compose aplica os scripts de `db/` automaticamente.

Para testar a interface, instale as dependências do frontend com Node.js 24.15 ou superior na série 24 e abra `http://127.0.0.1:5173`. O proxy do Vite encaminha `/api` para Chamados na porta 3000.

```powershell
npm ci --prefix frontend
npm --prefix frontend run dev -- --host 127.0.0.1
```

Em modo separado, Chamados encaminha as rotas de orçamentos, despesas e relatórios ao Financeiro. O Financeiro exige o token da comunicação interna e aplica as permissões de cada operação. A abertura e a consulta de chamados continuam disponíveis se o Financeiro parar. O início e a conclusão ficam bloqueados enquanto o Financeiro estiver indisponível. Chamados e Financeiro ainda usam o mesmo PostgreSQL local nesta etapa, porque as tabelas financeiras têm chaves estrangeiras para chamados e usuários e as transições consultam as pendências no banco atual. A migração para um banco do Financeiro depende da substituição dessas dependências por contratos entre os serviços.

Para um **volume local legado já provisionado até a migração 10**, confira o banco de destino, faça backup e use PowerShell 7 na raiz. Se o esquema já estiver completo, pule a atualização. A sequência abaixo é coberta pelos testes PostgreSQL. Depois da atualização, suba novamente os serviços.

```powershell
docker compose -p predial-local up -d --wait postgres-chamados
Get-Content -Raw db/11_trabalhos_ocr.sql,db/12_sessoes_autenticacao.sql,db/13_ocr_rascunho.sql,db/14_migracao_status_aceite.sql,db/15_condominios.sql,db/16_chamado_candidaturas.sql |
  docker compose -p predial-local exec -T postgres-chamados psql -U chamados_local -d chamados -v ON_ERROR_STOP=1 --single-transaction -f -
```

### Worker PaddleOCR no computador

Use Python 3.11 e defina `OCR_WORKER_TOKEN` antes de subir o Compose. O processo da API e o worker precisam do mesmo valor. Mantenha essa credencial fora do Git. No mesmo terminal, defina também `FINANCEIRO_TOKEN` como na seção anterior.

```powershell
py -3.11 -m venv ocr-worker/.venv
.\ocr-worker\.venv\Scripts\python.exe -m pip install -r ocr-worker/requirements.txt
$env:OCR_WORKER_TOKEN = [guid]::NewGuid().ToString('N')
docker compose -p predial-local -f compose.yaml -f compose.financeiro.yaml up -d --build --wait
.\ocr-worker\.venv\Scripts\python.exe ocr-worker/worker.py --url http://127.0.0.1:3000
```

Ao adicionar uma despesa, abra **Preenchimento automático**, anexe uma imagem JPEG ou PNG e clique em **Ler com PaddleOCR**. A foto entra na fila antes de salvar a despesa. O formulário preenche os campos vazios que a leitura consegue identificar e mostra os itens sugeridos. Confira os dados antes de salvar. Se o worker estiver indisponível, ainda é possível preencher e salvar a despesa manualmente.

As análises iniciadas no formulário expiram após 30 minutos. O arquivo temporário é descartado ao finalizar o trabalho. Em despesas já salvas, **OCR no computador** continua disponível no anexo. Se o worker parar durante a leitura, outro worker pode retomar o trabalho após o prazo da reserva.

Na primeira execução, o PaddleOCR baixa os modelos e usa o cache local de `ocr-worker`. Se já tiver os modelos do protótipo baixados, defina `OCR_MODELOS_DIR` com o caminho para a pasta `official_models` antes de iniciar o worker.

Para atualizar a versão publicada, aplique as migrações pendentes seguindo o [guia do banco na nuvem](db/DEPLOY_NUVEM_SUPABASE.md) antes de publicar o backend e depois o frontend. Configure o token no ambiente da API. Rode o worker com `--url` apontando para a origem HTTPS da API. O computador faz conexões de saída e pode ficar atrás do roteador residencial.

### Criticidade com IA opcional

A [FastAPI](ia-service/main.py) aceita `ollama` ou `openai_chat`. Com provedor externo, o título, a descrição, a categoria e o local podem sair da infraestrutura do projeto. Use dados fictícios na demonstração. A chave do provedor fica no serviço Python. Se a IA falhar, permanecem as regras locais. O exemplo abaixo usa Ollama no mesmo computador do backend, fora do Docker.

No `backend/.env`:

```ini
CRITICIDADE_IA_HABILITADA=true
CRITICIDADE_IA_URL=http://127.0.0.1:8000/v1/criticidade
CRITICIDADE_IA_TOKEN=mesmo-token-configurado-na-api
CRITICIDADE_IA_TIMEOUT_MS=30000
CRITICIDADE_IA_TENTATIVAS=2
```

Com `CRITICIDADE_IA_HABILITADA=false`, a classificação usa apenas regras. No Compose, o endereço de loopback aponta para o próprio contêiner. Forneça uma URL acessível pelo processo Chamados e configure as variáveis antes da subida. O tempo limite padrão do cliente é de 7 segundos por tentativa. Ajuste-o de acordo com a latência medida.

Na máquina que executa o Ollama, prepare o serviço:

```powershell
py -3.11 -m venv ia-service/.venv
.\ia-service\.venv\Scripts\python.exe -m pip install -r ia-service/requirements.txt
```

Crie `ia-service/.env.local` (ignorado pelo Git) com:

```ini
CRITICIDADE_IA_TOKEN=troque-por-um-token-longo-e-aleatorio
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen2.5:3b-instruct
OLLAMA_TIMEOUT_MS=30000
```

Inicie a API:

```powershell
.\ia-service\iniciar-local.ps1
```

O Ollama deve escutar apenas em `127.0.0.1:11434`. Para expor a FastAPI com HTTPS, configure um túnel nomeado do Cloudflare conforme `ia-service/cloudflared.example.yml`, sem expor a porta do Ollama.

Para validar a API configurada no backend:

```powershell
npm --prefix backend run verificar:ia
```

O teste faz uma classificação real e pode demorar na primeira execução enquanto o modelo é carregado na memória.

### Sem Docker

**Pré-requisitos:** Node.js 24.15 ou superior na série 24, npm e PostgreSQL 14+.

### 1. Banco de dados
```powershell
.\db\scripts\iniciar-banco.ps1
```
Detalhes e carga das contas de teste em [`db/README.md`](db/README.md).

### 2. Backend
```bash
cd backend
npm ci
# crie o .env seguindo backend/.env.example (DATABASE_URL ou DB_HOST/DB_USER/...)
npm run start:dev
```
Para um PostgreSQL local sem TLS, deixe `DB_SSL` vazio e use uma URL sem `sslmode`. A API sobe em `http://localhost:3000/api`. Verifique com `GET /api/health`.

### 3. Frontend
```bash
cd frontend
npm ci
npm run dev -- --host 127.0.0.1
```
A interface abre em `http://127.0.0.1:5173`. O Vite redireciona `/api` para o backend.

### Usuários de teste
O [seed do Compose local](db/07_seed_demo.sql) cria dez contas fictícias. Abaixo estão seis exemplos com senha pública `123456`, exclusiva do ambiente de testes. Para uma demo publicada, prepare credenciais individuais conforme o [guia do banco na nuvem](db/DEPLOY_NUVEM_SUPABASE.md).

| Usuário | E-mail | Perfil |
| :--- | :--- | :--- |
| Ana Souza | `ana@predial.com` | Condômino |
| Carlos Lima | `carlos@predial.com` | Condômino |
| João Eletricista | `joao@predial.com` | Prestador de Serviços (Elétrica) |
| Marta Encanadora | `marta@predial.com` | Prestador de Serviços (Hidráulica) |
| Ricardo Síndico | `ricardo@predial.com` | Síndico |
| Tiago TI | `tiago@predial.com` | Administrador |

No seed de demonstração, o condomínio **Condomínio Jardim** usa o código de convite `JARDIM2026`. O administrador (`tiago@predial.com`) não pertence a nenhum condomínio.

### Testes

Os arquivos e configurações de testes ficam em [`qa/`](qa/README.md). Após instalar as dependências do backend e do frontend, execute a partir da raiz do repositório:

```bash
npm --prefix qa test                   # backend, API e frontend
npm --prefix qa run test:backend       # unitários do backend
npm --prefix qa run test:api           # integração da API
npm --prefix qa run test:frontend      # componentes, hooks e páginas
npm --prefix qa run test:postgres      # PostgreSQL descartável, requer binários locais
```

---

## Principais rotas da API

Todas sob `/api`. O login e o cadastro criam uma sessão de 8 horas e enviam o cookie HttpOnly `predial_sessao`. Chamados e Financeiro validam a sessão e o perfil no banco. O logout revoga a sessão. Clientes de API podem manter o cookie entre requisições usando um armazenamento de cookies.

Em produção, configure `NODE_ENV=production` no backend e sirva o frontend e o proxy de `/api` na mesma origem HTTPS. O proxy público deve preservar `Set-Cookie` nas respostas de login, cadastro e logout e encaminhar `Cookie` nas requisições. O Compose local permite o cookie por HTTP somente para desenvolvimento.

| Método | Rota | Acesso |
| :--- | :--- | :--- |
| GET | `/health` | Público |
| POST | `/auth/login`, `/auth/register` | Públicos, criam sessão em caso de sucesso |
| POST | `/auth/logout` | Revoga a sessão apresentada e limpa o cookie |
| POST | `/auth/redefinir-senha` | Público (token gerado por síndico/administrador) |
| POST | `/auth/forgot-password`, `/auth/reset-password` | Envio automático indisponível até configurar um canal seguro |
| GET, PATCH, DELETE | `/me` | Autenticado |
| GET | `/usuarios/resumo` | Autenticado |
| GET, POST | `/usuarios` | Síndico (só o próprio condomínio; cria condômino ou prestador), Administrador |
| PATCH | `/usuarios/:id/role`, `/usuarios/:id/detalhe` | Administrador |
| POST | `/usuarios/:id/token-reset` | Síndico, Administrador |
| GET | `/usuarios/:id/desvinculacao-impacto` | Síndico, Administrador |
| POST | `/usuarios/:id/desvincular` | Síndico, Administrador |
| DELETE | `/usuarios/:id` | Administrador |
| GET | `/condominios/publicos` | Público |
| GET | `/condominios/meu` | Síndico |
| GET, POST | `/condominios` | Administrador |
| PATCH | `/condominios/:id/gestor` | Administrador |
| GET | `/solicitacoes/minha`, `/solicitacoes/pendentes` | Autenticado / Síndico |
| POST | `/solicitacoes/entrar` | Autenticado sem vínculo, somente com o próprio cargo |
| POST | `/solicitacoes/:id/aprovar`, `/solicitacoes/:id/recusar` | Síndico |
| GET | `/chamados`, `/chamados/:id` | Autenticado (recorte por perfil) |
| GET | `/chamados/resumo` | Autenticado |
| POST | `/chamados` | Condômino, Síndico, Administrador |
| POST | `/chamados/:id/aprovar`, `/chamados/:id/recusar` | Síndico, Administrador |
| POST | `/chamados/:id/iniciar` | Prestador, Síndico, Administrador |
| POST | `/chamados/:id/concluir` | Prestador, Administrador |
| GET | `/chamados/:id/candidaturas` | Prestador, Síndico, Administrador |
| POST | `/chamados/:id/candidaturas` | Prestador |
| POST | `/chamados/:id/candidaturas/:prestadorId/aprovar` | Síndico, Administrador |
| POST | `/chamados/:id/atribuir` | Síndico, Administrador |
| POST | `/chamados/:id/resposta-atribuicao` | Prestador |
| GET, POST | `/chamados/:id/orcamentos` | Consulta sujeita ao perfil e ao chamado. Criação pelo prestador atribuído |
| POST | `/chamados/:id/orcamentos/:orcamentoId/aprovar` e `/rejeitar` | Síndico, Administrador |
| GET, POST | `/chamados/:id/despesas` | Consulta sujeita ao acesso financeiro. Lançamento durante a execução por prestador autorizado, síndico ou administrador |
| PATCH, DELETE | `/chamados/:id/despesas/:despesaId` | Prestador, Síndico, Administrador |
| GET, POST, PATCH, DELETE | `/chamados/:id/despesas/:despesaId/anexos...` | Prestador, Síndico, Administrador |
| POST | `/chamados/:id/despesas/:despesaId/aprovar` e `/rejeitar` | Síndico, Administrador |
| POST | `/chamados/:id/despesas/ocr` | Prestador autorizado, síndico ou administrador |
| GET | `/chamados/:id/despesas/ocr/:trabalhoId` | Autor do rascunho com permissão de lançamento |
| GET, POST | `/chamados/:id/despesas/:despesaId/anexos/:anexoId/ocr` | Prestador, Síndico, Administrador |
| POST | `/fiscal/trabalhos/reservar`, `/fiscal/trabalhos/:id/finalizar` | Worker OCR (`X-Ocr-Worker-Token`) |
| GET | `/relatorios/despesas` | Síndico, Administrador |

As permissões desta tabela descrevem a API atual. As restrições visuais do frontend não substituem a autorização no backend.

Filtros de `GET /chamados`: `status`, `prioridade`, `categoria`, `prestadorId`, `predio`, `q` (busca), `de` e `ate` (período).

---

## Colaboradores

| Nome | Função no Projeto | GitHub |
| :--- | :--- | :--- |
| **Arthur José** | QA | [@ArthurJoseV](https://github.com/ArthurJoseV) |
| **David Ezequiel** | Desenvolvedor Backend | [@David-DEV2005](https://github.com/David-DEV2005) |
| **Elton Santos** | Arquitetura e Infra | [@Elton-dev01](https://github.com/Elton-dev01) |
| **Enderson Carvalho** | Desenvolvedor Fullstack | [@EndersonCarvalh0](https://github.com/EndersonCarvalh0) |
| **Jefferson Felipe** | DBA | [@isjustjefferson](https://github.com/isjustjefferson) |
| **Ricardo Fragoso** | Desenvolvedor | [@TheCardo](https://github.com/TheCardo) |
| **Vinícius Castro** | Desenvolvedor Frontend | [@vinicastro](https://github.com/vinicastro) |

slides: https://docs.google.com/presentation/d/188wrpLdBkix25CIsV7yGCHAzLlDKo9XBnA0fUbGFOmE/edit?usp=sharing

---

*Projeto desenvolvido para a disciplina de Projeto Web.*
