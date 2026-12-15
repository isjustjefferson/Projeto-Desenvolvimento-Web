# Sistema de Gestão de Chamados de Manutenção

Plataforma web responsiva para centralizar, gerenciar e rastrear chamados de manutenção condominial (elétrica, hidráulica, climatização, mobiliário, estrutural e outros). O objetivo é substituir a comunicação informal por um processo auditável: cada chamado tem dono, prioridade, histórico de movimentações e controle de despesas.

---

## Fluxo do chamado

```text
AGUARDANDO_APROVACAO ──► REVISADO ──► EM_ANDAMENTO ──► CONCLUIDO
  (abertura)            (triagem)     (atendimento)    (solução registrada)
```

1. **Abertura:** o condômino (ou o síndico) abre o chamado pelo celular ou desktop, informando categoria, local (prédio, andar, sala), descrição e, se quiser, uma foto. O sistema sugere uma criticidade automaticamente.
2. **Triagem:** o síndico define a prioridade e atribui um prestador de serviços.
3. **Atendimento:** o prestador inicia o serviço e lança as despesas (materiais, mão de obra), com anexos como nota fiscal e recibo.
4. **Conclusão:** o prestador registra a solução e os materiais usados. Se houver despesa pendente de aprovação do síndico, a conclusão fica bloqueada.

Toda transição de status gera um registro de histórico com autor, data/hora e observação.

### Candidatura e indicação de prestadores

O prestador pode se candidatar a um chamado aberto da sua especialidade e o síndico pode selecionar um candidato; ou o síndico pode indicar diretamente um prestador, que aceita ou recusa. O frontend, o backend e o banco já suportam esses fluxos (candidaturas, atribuição direta e resposta de aceite/recusa), com os status intermediários `AGUARDANDO_ACEITE` e `RECUSADO_PELO_PRESTADOR`.

## Perfis de acesso

| Perfil | O que pode fazer |
| :--- | :--- |
| **Condômino** | Entra no condomínio por código de convite, abre chamados e acompanha apenas os próprios. |
| **Prestador de Serviços** | Solicita entrada em um condomínio, consulta chamados abertos da sua especialidade, pode se candidatar e vê os chamados atribuídos a ele; inicia, lança despesas e conclui. Pode ser profissional autônomo (CPF) ou empresa (CNPJ). |
| **Síndico** | Gestor do condomínio. Faz a triagem, escolhe prestadores interessados, responde a indicações, aprova ou rejeita despesas, abre chamados, acessa os relatórios, vê o código de convite do condomínio, aprova solicitações de entrada, cadastra condôminos e prestadores e gera tokens de redefinição de senha. |
| **Administrador** | Cria condomínios, compartilha o código de convite e define ou troca o gestor de cada condomínio. Também usa a área técnica de cadastros: cria usuários de qualquer perfil, altera cargos e edita o detalhe de condôminos e prestadores. |

Na API, os perfis são `CONDOMINO`, `PRESTADOR`, `SINDICO` e `ADMINISTRADOR`.

### Entrada em condomínio e recuperação de senha

- **Multi-condomínio:** o cadastro cria a conta sem vínculo. O condômino usa o **código de convite** do condomínio; o prestador escolhe o condomínio em uma lista pública e envia uma solicitação. A entrada só pode ser pedida com o cargo que a conta já tem, e o síndico apenas aprova ou recusa. Contas criadas pelo cadastro público começam como condômino; para entrar como prestador, o administrador altera o cargo antes. Cada usuário pertence a **um condomínio** (o administrador não tem vínculo).
- **Gestor:** o administrador define o síndico de cada condomínio. Só pode haver um gestor ativo por condomínio.
- **Senha:** o síndico ou o administrador gera um token de redefinição para o usuário. O usuário informa o token e a nova senha em “Esqueci a senha”. O envio automático por e-mail segue indisponível.


> **Atenção:** no banco de dados, o enum `papel` ainda usa os nomes antigos (`SOLICITANTE`, `TECNICO`, `GESTOR`), assim como a coluna `tecnico_id`. A conversão para os nomes novos é feita em `backend/src/database/mappers/papel.mapper.ts` até a migração do enum.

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
  - `ocr`: rascunho e OCR de anexo de despesa; fila para worker externo com `POST /api/fiscal/trabalhos/reservar` e `/finalizar`, protegidas por `X-Ocr-Worker-Token` (`OCR_WORKER_TOKEN`) (`backend/src/financeiro/ocr*.ts`).
  - `usuarios`: listar/resumo/criar, alterar cargo, editar detalhe, gerar token de reset, impacto de desvinculação e desvincular (`backend/src/usuarios/usuarios.controller.ts`).
  - `condominios`/`solicitacoes`: condomínios públicos/meu/CRUD/gestor, código de convite, solicitar entrada e aprovar/recusar (`backend/src/condominios/*`).
  - `relatorios`: relatório de despesas. `health`: conexão do banco + verificação de schema obrigatório (sessões, OCR, aceite/candidaturas, condomínios).
- **Regras de negócio:** isolamento por condomínio e recorte por perfil; histórico de transições; bloqueio de conclusão com despesa pendente (RN04); criticidade por regras com complemento opcional via FastAPI/Ollama (`CRITICIDADE_IA_*`) e fallback para regras (`backend/src/chamados/criticidade*.ts`).
- **Dados/persistência:** PostgreSQL + TypeORM (`synchronize: false`), entidades/mappers em `backend/src/database/*`. Migração híbrida: `StoreService` ainda é usado por auth/sessões, usuários, condomínios/solicitações, chamados e relatórios (`backend/src/dados/store.service.ts`).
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
| RF03 | Gestão de status do chamado | ✅ Implementado com Aguardando aprovação, Revisado, Aguardando aceite do prestador, Recusado pelo prestador, Em andamento, Concluído e Recusado. Fluxo de aceite/candidatura/indicação com suporte no frontend, backend e banco. |
| RF04 | Histórico de movimentações (quem, o quê, quando) | ✅ Implementado |
| RF05 | Dashboard com métricas de chamados | 🟡 Parcial: abertos, críticos pendentes e categorias. Faltam o MTTR e o ranking de locais |
| RF06 | Busca e filtros por período, local, categoria, prestador, prioridade e status | 🟡 Parcial: todos disponíveis na API; a tela ainda não filtra por período, local e prestador |

### Regras de Negócio (RN)
| Código | Regra | Situação |
| :--- | :--- | :--- |
| RN01 | O condômino só vê e interage com os próprios chamados | ✅ Implementado |
| RN02 | Só o síndico define a prioridade (inclusive "Crítica") e atribui o prestador | ✅ Implementado |
| RN03 | O prestador só altera chamados atribuídos a ele | ✅ Implementado |
| RN04 | A conclusão exige o registro da solução e dos materiais | ✅ Implementado (API e CHECK no banco) |

### Requisitos Não Funcionais (RNF)
| Código | Requisito | Situação |
| :--- | :--- | :--- |
| RNF01 | Interface mobile-first e responsiva | ✅ Implementado |
| RNF02 | Rota de saúde e logs estruturados | ✅ Validado na demo com `GET /api/health`, logs HTTP em JSON e eventos da fila PaddleOCR |
| RNF03 | Testes automatizados e deploy condicionado ao CI | ✅ GitHub Actions executa verificações em pushes e pull requests. API e frontend publicam pela `main` após o CI no Render. O classificador Python é atualizado manualmente. |

### Entregas de arquitetura e infraestrutura

- **Deploy da demo:** frontend, API e classificador de criticidade publicados no Render a partir da `main`. A API e o frontend aguardam o CI para novos deploys automáticos.
- **Banco:** PostgreSQL gerenciado no Supabase, com migrações versionadas para sessões, OCR, aceite, condomínios e candidaturas. O health check verifica conexão e estruturas obrigatórias.
- **Observabilidade:** logs HTTP estruturados e eventos de enfileiramento, reserva, conclusão e falha de OCR. O health check e os logs foram verificados na demo.
- **PaddleOCR:** worker no computador do operador consome a fila da API. A leitura e o preenchimento de valor, fornecedor e descrição foram validados na demo publicada pela `main`.
- **Classificador de IA:** serviço Python integrado à API para sugerir a criticidade dos chamados, com regras como alternativa quando a IA estiver indisponível. A sugestão foi validada na demo.

Os arquivos de backlog (`BACKLOG.md`, `BACKLOG_2.md` e `BACKLOG_3.md`) são documentos locais e estão ignorados pelo Git.

---

## Stack

| Camada | Tecnologias |
| :--- | :--- |
| Frontend | React 18, Vite, TypeScript, Tailwind CSS, TanStack Query, React Router, Zod |
| Backend | Node.js, NestJS, TypeScript, class-validator, bcrypt |
| Banco de dados | PostgreSQL, TypeORM |
| IA local | FastAPI, Ollama, Cloudflare Tunnel |
| Testes | Vitest e Testing Library (frontend), Vitest e Supertest (backend), Postman, Playwright |

A SPA React usa a API NestJS. O ambiente local pode executar a API em um processo ou separar Chamados e Financeiro em dois processos. O código fica no mesmo repositório.

## Estrutura do repositório

```text
.
├── backend/    API NestJS (src/)
├── frontend/   SPA React + Vite
├── ia-service/ API FastAPI que consulta o Ollama local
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

Se o volume local já existir, aplique as migrações antes de atualizar os serviços. Em seguida, execute novamente o comando de subida do Compose.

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

### Criticidade com IA (FastAPI + Ollama, opcional)

A classificação por IA fica em um serviço FastAPI separado em `ia-service/`. O backend chama uma API HTTP autenticada; a API fala com o Ollama local. O backend não envia dados para serviços pagos, tenta novamente uma vez em falhas transitórias e mantém o classificador por regras como fallback.

No `backend/.env`:

```ini
CRITICIDADE_IA_HABILITADA=true
CRITICIDADE_IA_URL=https://ia.exemplo.com/v1/criticidade
CRITICIDADE_IA_TOKEN=mesmo-token-configurado-na-api
CRITICIDADE_IA_TIMEOUT_MS=30000
CRITICIDADE_IA_TENTATIVAS=2
```

Com `CRITICIDADE_IA_HABILITADA=false` (padrão do `.env.example`), nenhuma chamada externa é feita. Localmente, sem Cloudflare, use `CRITICIDADE_IA_URL=http://127.0.0.1:8000/v1/criticidade`. A primeira classificação pode levar de 20 a 30 segundos; depois de aquecida, fica em torno de 5 segundos. Por isso, use `CRITICIDADE_IA_TIMEOUT_MS=30000`. No Docker Compose, defina essas mesmas variáveis no ambiente antes de subir os serviços, porque o padrão do `compose.yaml` ainda é `7000`.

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
No Compose de desenvolvimento e nos testes automatizados, estas contas de teste usam a senha pública `123456`. Para uma demo publicada, prepare credenciais individuais conforme o [guia do banco na nuvem](db/DEPLOY_NUVEM_SUPABASE.md).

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
npm --prefix qa test                   # todas as suítes
npm --prefix qa run test:backend       # unitários do backend
npm --prefix qa run test:api           # integração da API
npm --prefix qa run test:frontend      # componentes, hooks e páginas
```

---

## Principais rotas da API

Todas sob `/api`. O login e o cadastro criam uma sessão de 8 horas e enviam o cookie HttpOnly `predial_sessao`. Chamados e Financeiro validam a sessão e o perfil no banco. O logout revoga a sessão. Clientes de API podem manter o cookie entre requisições usando um armazenamento de cookies.

Em produção, configure `NODE_ENV=production` no backend e sirva o frontend e o proxy de `/api` na mesma origem HTTPS. O proxy público deve preservar `Set-Cookie` nas respostas de login, cadastro e logout e encaminhar `Cookie` nas requisições. O Compose local permite o cookie por HTTP somente para desenvolvimento.

| Método | Rota | Acesso |
| :--- | :--- | :--- |
| GET | `/health` | Público |
| POST | `/auth/login`, `/auth/register`, `/auth/logout` | Sessão |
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
| GET, POST | `/chamados/:id/orcamentos` | Autenticado (criar: Prestador) |
| POST | `/chamados/:id/orcamentos/:orcamentoId/aprovar` e `/rejeitar` | Síndico, Administrador |
| GET, POST | `/chamados/:id/despesas` | Autenticado (criar: Prestador, Síndico, Administrador) |
| PATCH, DELETE | `/chamados/:id/despesas/:despesaId` | Prestador, Síndico, Administrador |
| GET, POST, PATCH, DELETE | `/chamados/:id/despesas/:despesaId/anexos...` | Prestador, Síndico, Administrador |
| POST | `/chamados/:id/despesas/:despesaId/aprovar` e `/rejeitar` | Síndico, Administrador |
| POST | `/chamados/:id/despesas/ocr` e `GET .../ocr/:trabalhoId` | Prestador, Síndico, Administrador |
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

---

*Projeto desenvolvido para a disciplina de Projeto Web.*
