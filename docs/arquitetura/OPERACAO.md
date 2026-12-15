# Operação da plataforma de manutenção predial

> Atualização anterior à publicação desta documentação: após nova consulta ao GitHub, main e development apontavam para 76494b8d. As comparações entre 7e69b6b1 e 76494b8d abaixo são históricas. O SHA de cada serviço publicado deve ser confirmado separadamente no Render.

[Projeto](../../README.md) · [Arquitetura](README.md) · [Aplicação da demo](https://projeto-desenvolvimento-web-33on.onrender.com/) · [Saúde da API pela mesma origem](https://projeto-desenvolvimento-web-33on.onrender.com/api/health)

Este guia cobre o ensaio em ambiente isolado, a publicação no Render e a investigação de falhas. Em 14/12/2026, a `development` em `76494b8d` incluía oito commits além da `main` em `7e69b6b1`. Confira a revisão de cada serviço antes de concluir que uma mudança local já chegou à demo.

| Objetivo | Seções |
| --- | --- |
| Ensaiar sem tocar na demo | 1 a 3 |
| Demonstrar leitura de nota ou classificação | 4 e 5 |
| Preparar uma atualização | 6 a 8 |
| Decidir se a versão pode ser liberada | 9 e 10 |

## 1. Escolha do ambiente

| Componente | Ensaio local com dois processos NestJS | Demo documentada pela equipe |
| --- | --- | --- |
| Interface | Vite em `127.0.0.1:5173`, com proxy de `/api` | Site no Render com `/api` na mesma origem HTTPS |
| API | Chamados em `127.0.0.1:3000` encaminha o tráfego financeiro | Chamados e Financeiro carregados na mesma API NestJS |
| Financeiro | `financeiro:3000` na rede interna da aplicação, publicado em `127.0.0.1:3001` para diagnóstico | Módulo do mesmo processo da API |
| PostgreSQL | Versão 16, volume nomeado e rede interna, sem porta publicada no host | Banco compartilhado no Supabase |
| PaddleOCR | Processo Python no computador, apontado para Chamados | Processo Python no computador do operador, apontado para a API pública |
| Criticidade | Regras por padrão, FastAPI opcional | API Python implantada separadamente no Render |

**A fronteira de implantação é diferente da fronteira de dados.** No ensaio, há processos, portas e verificações de saúde distintas. A aplicação ainda consulta as mesmas tabelas para sessões, permissões e pendências. Uma falha do banco afeta os dois processos.

Os exemplos usam PowerShell 7 na raiz do repositório. Use terminais novos, sem segredos de outros ambientes. Mantenha os arquivos de credenciais fora do Git, das imagens Docker e da tela projetada. O [Dockerfile](../../backend/Dockerfile) compila em um estágio, remove dependências de desenvolvimento e executa o resultado com o usuário `node`. O [contexto de build](../../backend/.dockerignore) exclui `.env*`, `dist` e `node_modules`.

## 2. Subida local com Docker Compose

**Pré-requisitos** — Docker com Compose v2 e suporte a `--wait`, Node.js 24.15 ou superior na série 24 e npm. Python 3.11 é necessário apenas para os componentes Python. Em um volume antigo, consulte a seção 6 antes de abrir a nova API.

### Terminal A · banco e serviços

Confirme primeiro o diretório, a revisão e o contexto Docker. Use um contexto da sua máquina e mantenha livres as portas 3000 e 3001.

```powershell
git status -sb
git rev-parse --short HEAD
docker context show
docker compose version
node --version
npm --version
```

Os dois valores aleatórios abaixo valem somente para o ensaio. Execute o bloco uma vez e preserve o terminal A para o worker local. Um segundo terminal aberto separadamente não herda esses valores. A lista `$dc` identifica o mesmo projeto e os dois arquivos em todos os comandos seguintes.

```powershell
$env:FINANCEIRO_TOKEN = [guid]::NewGuid().ToString('N')
$env:OCR_WORKER_TOKEN = [guid]::NewGuid().ToString('N')
$env:CRITICIDADE_IA_HABILITADA = 'false'
$dc = @('-p', 'predial-local', '-f', 'compose.yaml', '-f', 'compose.financeiro.yaml')

docker compose @dc config --services
docker compose @dc up -d --build --wait
if ($LASTEXITCODE -ne 0) { throw 'Falha na subida. Confira ps e logs antes de prosseguir.' }
docker compose @dc ps
Invoke-RestMethod http://127.0.0.1:3000/api/health
Invoke-RestMethod http://127.0.0.1:3001/api/health
```

Espere `postgres-chamados`, `chamados` e `financeiro` saudáveis e duas respostas com `status=ok` e `database=up`. Se precisar mudar a porta do host, defina `FINANCEIRO_PORT` antes da subida e ajuste a segunda consulta. A URL interna continua sendo `http://financeiro:3000`. Evite exibir `docker compose config` sem filtro, pois a saída pode revelar segredos interpolados.

**Alternativa em um processo.** Antes de subir os serviços, use apenas `$dc = @('-p', 'predial-local', '-f', 'compose.yaml')`. Nesse modo, omita os comandos da porta 3001 e do serviço `financeiro`. O [arquivo base](../../compose.yaml) inicia o PostgreSQL e uma API com todos os módulos. O [segundo arquivo](../../compose.financeiro.yaml) seleciona o modo separado, transfere o token de OCR para o Financeiro e obriga o uso de `FINANCEIRO_TOKEN`. Ao mudar de modo, encerre primeiro a configuração anterior como descrito abaixo.

### Terminal B · interface

```powershell
$env:API_ALVO = 'http://127.0.0.1:3000'
npm ci --prefix frontend
npm --prefix frontend run dev -- --host 127.0.0.1 --strictPort
```

Abra [a interface local](http://127.0.0.1:5173/) e confira [a API pelo proxy local](http://127.0.0.1:5173/api/health). O [Vite](../../frontend/vite.config.ts) encaminha `/api` para `API_ALVO`. Apontar essa variável para a demo faria o formulário local gravar no ambiente compartilhado. Use somente as contas fictícias do [seed local](../../db/07_seed_demo.sql) no ensaio.

### Parada e retomada

Interrompa o Vite e o worker com **Ctrl+C** nos respectivos terminais. No terminal A, use uma das opções.

```powershell
docker compose @dc stop
# Para retomar os mesmos contêineres e a configuração existente
docker compose @dc start
docker compose @dc ps
```

Para remover os contêineres e as redes do projeto ao trocar de modo, use `docker compose @dc down` sem `-v`. O volume `dados-chamados` permanece. Para carregar novos tokens ou uma nova imagem, repita `up -d --build --wait` com o ambiente desejado. Reiniciar contêineres existentes conserva a configuração usada na criação.

## 3. Sessão e comunicação entre os serviços

1. Faça login com uma conta fictícia. Em **Rede** no navegador, confira `POST /api/auth/login` com resposta 200 e `GET /api/me` com 200 após recarregar. O backend guarda o hash SHA-256 do token de sessão e verifica a conta ativa. O cookie `predial_sessao` é HttpOnly, SameSite Strict, limitado a `/api`, com validade de oito horas.
2. Abra um relatório de despesas como síndico. No modo separado, procure o mesmo `X-Request-ID` em Chamados e Financeiro. O primeiro valida a sessão e envia o cookie e `X-Financeiro-Token`. O segundo verifica o token interno e aplica as regras da operação. A rota pública de saúde é uma exceção. Nunca envie a credencial interna pelo frontend.
3. Em outra sessão, teste o relatório com perfil sem permissão. A API deve recusar o acesso, ainda que a tela oculte o botão. No logout, confirme `POST /api/auth/logout` com 204 e uma nova consulta a `/api/me` sem sessão com 401.
4. **Somente no ensaio isolado**, pare o Financeiro com `docker compose @dc stop financeiro`. Verifique a listagem de chamados e tente abrir o relatório autenticado. A primeira deve continuar disponível e o segundo deve retornar 503. O proxy também verifica a saúde do Financeiro antes de iniciar ou concluir um chamado. Retome com `docker compose @dc start financeiro`, aguarde a saúde na porta 3001 e repita o relatório.

O [proxy interno](../../backend/src/financeiro/financeiro-http.ts) limita a consulta de saúde dessas transições a 3 s e o encaminhamento financeiro a 15 s. O [cliente web](../../frontend/src/api/client.ts) usa a mesma origem para os cookies e acrescenta `X-Predial-Request: 1` nas mutações. Em HTTPS, mantenha `NODE_ENV=production` e deixe `AUTH_COOKIE_INSEGURO_LOCAL` ausente para ativar o atributo Secure. Consulte [sessões](../../backend/src/auth/sessoes.service.ts), [cookie](../../backend/src/auth/sessao-cookie.ts) e [validação de origem](../../backend/src/app.config.ts).

## 4. PaddleOCR no computador do operador

### Instalação e partida

Na primeira execução, prepare o ambiente Python a partir da raiz. Reserve tempo para o download dos modelos. O [worker](../../ocr-worker/worker.py) usa PaddlePaddle 3.2.0 e PaddleOCR 3.3.2, com PPStructureV3 em CPU e quatro threads.

```powershell
py -3.11 -m venv ocr-worker/.venv
.\ocr-worker\.venv\Scripts\python.exe -m pip install -r ocr-worker/requirements.txt
```

**Ensaio local.** No terminal A, após a subida com `OCR_WORKER_TOKEN` definido, execute o comando a seguir. Chamados encaminha a requisição ao Financeiro no modo separado. A porta 3001 exigiria também a credencial interna.

```powershell
.\ocr-worker\.venv\Scripts\python.exe ocr-worker/worker.py --url http://127.0.0.1:3000
```

**Demo.** Use uma sessão privada separada e configure `OCR_API_URL` com a origem HTTPS da **API**, conferida no painel do serviço, sem caminho, parâmetros ou credenciais. Defina `OCR_WORKER_TOKEN` com o segredo já cadastrado no serviço que processa a fila. O worker lê as variáveis do processo. Um arquivo `.env` sozinho não é carregado por ele. Confira o destino antes de fornecer o segredo. Execute somente em máquina autorizada a receber as imagens.

```powershell
if (-not $env:OCR_API_URL -or -not $env:OCR_WORKER_TOKEN) {
    throw 'Configure a origem da API e o token da demo antes de iniciar.'
}
if (([uri]$env:OCR_API_URL).Scheme -ne 'https') { throw 'A demo exige HTTPS.' }
.\ocr-worker\.venv\Scripts\python.exe ocr-worker/worker.py
```

A conexão parte do computador, sem abrir portas de entrada nem dar ao worker credenciais do Supabase. Os modelos ficam normalmente em `ocr-worker/.modelo-cache`. A variável opcional `OCR_MODELOS_DIR` deve apontar para o diretório que contém todos os modelos esperados pelo código. Aguarde `ocr_worker_pronto` e confirme uma reserva bem-sucedida nos logs da API. O primeiro evento só confirma o carregamento do motor. Com a fila vazia, o intervalo padrão entre consultas é de 45 s, ajustável com `--intervalo` em segundos. Mantenha o computador ligado, conectado, sem suspensão e com o processo aberto.

### Teste de ponta a ponta

1. Use um chamado fictício em `EM_ANDAMENTO` e um perfil com permissão de lançar despesas. Escolha **Adicionar despesa → Preenchimento automático**, selecione uma imagem JPEG ou PNG legível e use **Ler com PaddleOCR**.
2. Confira `POST /api/chamados/:id/despesas/ocr` com 202. O valor de `trabalho.id` na resposta aparece como `trabalhoId` nos logs. O frontend consulta o rascunho a cada 3 s enquanto estiver pendente ou em processamento. A leitura de um anexo já salvo usa **OCR no computador** e consultas a cada 5 s.
3. O worker usa `X-Ocr-Worker-Token` para reservar em `POST /api/fiscal/trabalhos/reservar` e finalizar em `POST /api/fiscal/trabalhos/:id/finalizar`. A reserva possui UUID próprio. A finalização exige uma reserva ainda válida e em processamento.
4. Compare valor, fornecedor e descrição com a nota. A [extração](../../frontend/src/extrairCamposNota.ts) pode sugerir documento, número, série, data, forma de pagamento, tipo e chave conforme a informação disponível. O [formulário](../../frontend/src/components/FormularioDespesa.tsx) preserva campos já preenchidos. Revise o resultado antes de salvar. O OCR concluído por si só não grava uma despesa.
5. Para verificar persistência, salve apenas um lançamento fictício autorizado, recarregue o chamado e confira os centavos e o anexo. Para repetir a demonstração de leitura, use o rascunho sem salvar uma despesa duplicada.

| Limite da [fila](../../backend/src/financeiro/ocr-trabalhos.service.ts) | Consequência operacional |
| --- | --- |
| Até cinco anexos por despesa, 5 MiB por arquivo | O navegador tenta comprimir imagens grandes. PDF pode ser anexado, mas o worker lê JPEG e PNG com até 28 megapixels. O limite de 40 MB do corpo HTTP é separado. |
| Até cinco rascunhos ativos por usuário | Um sexto pedido ativo distinto pode receber 429. O hash da imagem permite reaproveitar o mesmo rascunho do usuário naquele chamado. |
| Validade de 30 min | A imagem temporária é removida ao finalizar. A limpeza de rascunhos expirados ocorre em novas solicitações de rascunho ou reservas. |
| Reserva de até 5 min e até três tentativas por ciclo | Uma interrupção permite nova reserva após o vencimento, respeitando as tentativas e a validade do rascunho. Um resultado nulo marca falha. Repetir uma finalização inválida pode retornar 409. |

## 5. Classificação de criticidade

A aplicação funciona com as regras do NestJS quando a IA está desligada. Para comprovar a integração completa, valide separadamente a API Python, o provedor e a sugestão salva no chamado. O conteúdo enviado pode incluir título, descrição, categoria e local. Use dados fictícios na apresentação.

| Ambiente | Configuração |
| --- | --- |
| NestJS | `CRITICIDADE_IA_HABILITADA=true`, `CRITICIDADE_IA_URL` terminando em `/v1/criticidade`, `CRITICIDADE_IA_TOKEN`, `CRITICIDADE_IA_TIMEOUT_MS`, `CRITICIDADE_IA_TENTATIVAS` |
| FastAPI | O mesmo `CRITICIDADE_IA_TOKEN` para autenticação Bearer da API. Escolha `CRITICIDADE_IA_PROVEDOR=ollama` ou `openai_chat`. |
| Ollama local | `OLLAMA_BASE_URL`, `OLLAMA_MODEL` e `OLLAMA_TIMEOUT_MS`. O modelo configurado deve estar disponível na máquina do Ollama. |
| Provedor externo compatível com chat | Somente no Python, defina `CRITICIDADE_IA_API_URL` em HTTPS, `CRITICIDADE_IA_API_KEY`, `CRITICIDADE_IA_MODELO` e o limite próprio `CRITICIDADE_IA_TIMEOUT_MS`. `OPENCODE_SESSION_ID` é opcional. |

### Ensaio com FastAPI e Ollama locais

Prepare [as dependências](../../ia-service/requirements.txt) e o arquivo privado `ia-service/.env.local`, seguindo o [modelo de configuração](../../ia-service/.env.example). Use valores simples no formato `NOME=valor`, sem aspas, como lidos pelo [script de inicialização](../../ia-service/iniciar-local.ps1). Certifique-se de que o Ollama e o modelo escolhido estão disponíveis no computador antes de iniciar.

```powershell
py -3.11 -m venv ia-service/.venv
.\ia-service\.venv\Scripts\python.exe -m pip install -r ia-service/requirements.txt
.\ia-service\iniciar-local.ps1
```

Em outro terminal na raiz, com o token de teste da FastAPI já presente no ambiente, valide o contrato.

```powershell
Invoke-RestMethod http://127.0.0.1:8000/health
if (-not $env:CRITICIDADE_IA_TOKEN) { throw 'Defina o token local do classificador.' }
$env:CRITICIDADE_IA_URL = 'http://127.0.0.1:8000/v1/criticidade'
$env:CRITICIDADE_IA_TIMEOUT_MS = '30000'
npm --prefix backend run verificar:ia
```

O [verificador](../../backend/scripts/verificar-api-ia.mjs) envia um chamado fictício ao serviço escolhido e verifica a presença de `prioridade_sugerida` na resposta. A chamada pode consumir cota se o provedor for externo. Já `/health` da FastAPI só confirma que o processo responde.

Para habilitar a classificação dentro do Compose, defina as variáveis do NestJS no terminal A antes de recriar os serviços, usando uma URL de FastAPI alcançável pelo contêiner, por exemplo, o endpoint HTTPS autorizado da equipe. O endereço `127.0.0.1:8000` do teste acima funciona entre processos no host. Dentro do contêiner, esse endereço aponta para o próprio contêiner. O Compose atual não inicia FastAPI nem Ollama. Mantenha o Ollama restrito ao host.

### Como distinguir a IA das regras

- O [provedor NestJS](../../backend/src/chamados/api-criticidade.provider.ts) admite de 1 a 60 s por tentativa e usa 7 s por padrão. Ajuste esse valor ao tempo do provedor, com margem para a rede. O [serviço](../../backend/src/chamados/criticidade-ia.service.ts) tenta duas vezes por padrão, de uma a três no total, com 250 ms entre tentativas recuperáveis.
- A classificação é assíncrona. Abra os detalhes após o cadastro e confira **Gerado por IA** ou `classificacao.origem=IA`. Uma falha com retorno às regras registra `classificacao_ia_indisponivel` e pode ser identificada por `fallback=true`. O evento `classificacao_chamado_falhou` indica falha no processamento ou na gravação.
- Nos [testes das regras](../../qa/backend/unit/chamados/criticidade.spec.ts), “Luminária piscando”, categoria elétrica, sem fumaça ou cheiro de queimado, recebe 30 pontos. Com fumaça afirmada, recebe 80. Esses números testam a regra determinística. O modelo pode sugerir outra nota. Quando a regra determina risco crítico, a combinação preserva a prioridade crítica.

## 6. PostgreSQL e migrações

O [TypeORM](../../backend/src/database/typeorm.config.ts) usa `synchronize: false`. Publicar uma nova API ou reiniciar um volume não aplica arquivos SQL pendentes. Mantenha o registro do banco de destino, revisão, scripts executados, horário e resultado, sem credenciais.

### Base nova

- O [bootstrap do Compose](../../db/scripts/inicializar-compose.sql) roda quando o diretório de dados é inicializado. A ordem é `01, 01b, 02, 02b, 03, 03b, 04, 05, 05b, 06, 15, 07, 08, 09, 10, 11, 12, 13, 14, 16`. A migração 15 vem antes da carga 07 para que os registros já nasçam com o condomínio correto.
- No Compose a opção de seed local é ligada exclusivamente durante a carga. No Supabase siga a [ordem para o banco gerenciado](../../db/DEPLOY_NUVEM_SUPABASE.md), mantendo esse modo local desligado. As novas contas da carga padrão ficam inativas até a preparação.
- O [provisionamento PowerShell](../../db/scripts/iniciar-banco.ps1) cria a estrutura em uma instalação PostgreSQL independente e não executa o arquivo 07. Se trabalhar sem Docker, aponte `backend/.env` para o banco **local** e use `npm --prefix backend run start:dev` após a instalação. Confira os privilégios do papel da aplicação sobre as tabelas e sequências.
- A [preparação de credenciais da demo](../../backend/scripts/preparar-credenciais-demo.mjs) é uma operação administrativa excepcional. Ela pode ativar contas, trocar senhas públicas e revogar sessões e tokens de redefinição. Execute apenas em janela autorizada, com `DEMO_DATABASE_URL` verificada e saída privada fora do repositório. Não a use como teste de conexão.

### Base existente

Faça uma cópia de segurança recuperável e ensaie em uma cópia isolada. Confira os objetos, as restrições e os dados que cada script vai alterar. Para uma base já atualizada até 10, a sequência incremental é a seguinte.

| Arquivo | O que verificar |
| --- | --- |
| [11](../../db/11_trabalhos_ocr.sql) e [12](../../db/12_sessoes_autenticacao.sql) | Fila `trabalhos_ocr`, índice de reserva, tabela de hashes de sessão e expiração |
| [13](../../db/13_ocr_rascunho.sql) | Origem do trabalho por anexo ou rascunho, imagem temporária, hash e validade |
| [14](../../db/14_migracao_status_aceite.sql) | Enum de status com `AGUARDANDO_ACEITE` e `RECUSADO_PELO_PRESTADOR` |
| [15](../../db/15_condominios.sql) | Vínculos, solicitações de entrada, chaves, índices e compatibilidade de `tokens_reset` |
| [16](../../db/16_chamado_candidaturas.sql) | Tabela de candidaturas, par único chamado/prestador, chaves, índices e segurança por linha |

**Atenção à migração 15.** Somente a criação da coluna `usuarios.condominio_id` preenche os vínculos legados dos usuários não administradores com o primeiro condomínio. Na reaplicação, preserva contas sem vínculo. O script ainda pode completar chamados e locais sem condomínio e recriar a tabela antiga `tokens_reset` se ela não tiver `id`. A correção previne novas associações desse tipo, sem desfazer vínculos históricos. Um vínculo sem solicitação aprovada também pode resultar de uma carga inicial ou de atribuição administrativa. Verifique a origem antes de propor qualquer reparo.

Exemplo **somente para volume local** em que a única pendência confirmada seja a migração 16, com o terminal A configurado. A pasta `db/` é montada em modo de leitura em `/provisionamento`. O `psql` para no primeiro erro e executa o arquivo em uma transação.

```powershell
docker compose @dc up -d --wait postgres-chamados
docker compose @dc exec -T postgres-chamados psql -X -U chamados_local -d chamados -v ON_ERROR_STOP=1 --single-transaction -f /provisionamento/16_chamado_candidaturas.sql
if ($LASTEXITCODE -ne 0) { throw 'Migração interrompida. Revise o erro antes de continuar.' }
docker compose @dc up -d --build --wait
```

No Supabase, revise cada arquivo pendente com o responsável pelo banco e confirme o ambiente antes de aplicá-lo. Use o editor SQL ou `psql` com parada em caso de erro. Não reaplique o seed para atualizar uma base em uso. Confira também as permissões do papel efetivamente utilizado pela API. As migrações 12, 13 e 16 habilitam segurança por linha em tabelas específicas. Isso não comprova isolamento de todas as tabelas por condomínio.

## 7. Testes antes da publicação

Feche o servidor Vite antes de reinstalar dependências. Para reproduzir o núcleo do CI no Windows, use os projetos e os arquivos de trava da revisão candidata. Confira o código de saída de cada comando e resolva falhas antes de avançar.

```powershell
npm ci --prefix backend
npm ci --prefix frontend

Push-Location backend
try {
    $qaBackend = (Resolve-Path ../qa/backend).Path
    .\node_modules\.bin\oxlint.cmd --type-aware src/ $qaBackend
    npm run test:cov
    npm run test:e2e -- --coverage
    npm run build
} finally {
    Pop-Location
}

npm --prefix frontend run lint
npm --prefix frontend test
npm --prefix frontend run build
```

O caminho absoluto para `qa/backend` segue a escolha do workflow para evitar o problema do Oxlint com `..`. O comando `test:e2e` de **backend** usa Supertest. Os testes no navegador estão em um projeto separado.

### Integração local com PostgreSQL real

Instale os binários `initdb`, `postgres`, `psql` e `pg_ctl` no PATH ou indique a pasta que os contém por `PREDIAL_QA_PG_BIN`. O [ambiente de QA](../../qa/support/ambiente.mjs) inicia um cluster temporário em loopback, portas dinâmicas e serviços separados do banco configurado na demo. A IA externa permanece desligada.

```powershell
npm ci --prefix qa
npm --prefix qa run test:postgres
npm --prefix qa run test:postman

# Para testes de navegador no Chromium
npm ci --prefix qa/e2e
.\qa\e2e\node_modules\.bin\playwright.cmd install chromium
npm --prefix qa/e2e run test:chromium
```

O [teste PostgreSQL](../../qa/backend/postgres/postgres.test.mjs) verifica o bootstrap, o fluxo financeiro, a sessão após reinício, o isolamento, a sequência do guia do Supabase, os vínculos legados, o esquema incompleto e a reaplicação. Há sete casos na revisão de referência da `main` e um oitavo na de `development` para recusa e desvínculo do prestador. Os relatórios locais ficam em `qa/test-results/`. O comando `npm --prefix qa test` cobre as três suítes Vitest. Para incluir PostgreSQL, Newman e todos os projetos Playwright, instale os navegadores com `npm --prefix qa/e2e run install:browsers` e execute `npm --prefix qa run test:all`.

## 8. Publicação no Render

O [workflow de CI](../../.github/workflows/ci.yml) executa em push, pull request e disparo manual. Os trabalhos Backend e Frontend usam Ubuntu, Node.js 24, instalação por lockfile, lint, testes e build, com relatórios em artefatos. A cobertura do backend inclui unitários e Supertest. O workflow não publica a aplicação, não executa migrações e não inclui a suíte PostgreSQL, Playwright, Newman nem inferência real.

O [registro de validação da equipe](../../backlog_de_ajustes_e_implementa_es_revis_o_2.md) documenta o gatilho nativo do Render condicionado ao CI para API e interface. O classificador Python exige publicação manual na configuração descrita. São configurações externas ao repositório. Antes de uma entrega, verifique-as no painel.

1. **Revisão.** Identifique o SHA candidato, os diretórios atingidos e a última revisão funcional de cada serviço. Confira o acesso do aplicativo Render no GitHub, a branch `main`, os filtros por caminho e a condição de aprovação do CI. Uma alteração exclusivamente em `db/` ou documentação pode não disparar um build dos serviços.
2. **Banco.** Antes de liberar código dependente de novas estruturas, aplique somente as migrações confirmadas como necessárias. Se a alteração for incompatível com a versão no ar, planeje uma janela ou divida a evolução em versões compatíveis.
3. **API.** Confira `DATABASE_URL` ou o conjunto `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`. A URL tem precedência. Use conexão protegida com `DB_SSL=require` e valide a cadeia do provedor ao configurar `DB_SSL_REJECT_UNAUTHORIZED=true`. Confira a porta fornecida pela plataforma, `NODE_ENV=production`, os segredos do OCR e as opções de IA. Na execução integrada, deixe `APP_SERVICE` e `FINANCEIRO_URL` ausentes. Configure a verificação em `/api/health`.
4. **Interface.** Confira se o build gera `frontend/dist`. Garanta que o encaminhamento de `/api/*` preserve caminho, cookies e respostas da API e tenha precedência sobre a resolução das rotas da SPA para `index.html`. Recarregue uma rota interna para testar a navegação.
5. **Classificador.** Se mudou, publique o serviço Python de `ia-service/` na revisão aprovada, confira suas variáveis e valide `/health` e uma classificação. Um comando de partida compatível no ambiente Linux do serviço é `uvicorn main:app --host 0.0.0.0 --port "$PORT"` após a instalação de [requirements.txt](../../ia-service/requirements.txt). O script local escuta somente em loopback.
6. **Conferência.** Compare o SHA aprovado no [GitHub Actions](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/actions) com o SHA efetivamente publicado em **Events** de cada serviço afetado. Registre se o evento foi automático ou manual. Se não houver evento, revise integração, filtros e condição do CI antes de publicar manualmente. Depois de qualquer intervenção manual, reconfirme o gatilho. As revisões da API e da interface podem diferir se apenas uma delas mudou.
7. **Worker.** Atualize o código do computador do operador e o ambiente Python se houve mudança no worker. Inicie o processo com a origem e a credencial da demo. O deploy do Render não atualiza o computador pessoal.

## 9. Leitura de saúde e logs

O comando abaixo é uma consulta pública de leitura. Ele mostra o status HTTP, o identificador de correlação e os campos de saúde sem imprimir os demais cabeçalhos.

```powershell
$saude = Invoke-WebRequest -Uri 'https://projeto-desenvolvimento-web-33on.onrender.com/api/health' -SkipHttpErrorCheck
$saude.StatusCode
$saude.Headers['X-Request-ID']
if ($saude.Headers['Content-Type'] -match 'application/json') {
    $saude.Content | ConvertFrom-Json | Select-Object status, database, schema, uptime, timestamp
}
```

| Resultado | Interpretação e próxima verificação |
| --- | --- |
| 200, `status=ok`, `database=up` | A API conseguiu consultar o banco e os objetos mínimos. Valide acesso, OCR e classificação separadamente. |
| 200, `database=disabled` | Processo sem fonte de dados, esperado nos testes isolados. Investigue o ambiente se aparecer na demo. |
| 503, `database=down` | A consulta falhou ou a fonte de dados não está inicializada. Confira conexão, TLS, permissões e disponibilidade. Se a API nem iniciar, investigue o log de inicialização. |
| 503, `database=up`, `schema=incomplete` | Conexão disponível. Confira as estruturas das migrações 11 a 16 antes de reenviar o deploy. |
| HTML ou resposta sem o contrato esperado | Compare a origem da API com o endereço do frontend. Inspecione o proxy, o roteamento da SPA e o estado do serviço no provedor. |

A [consulta de saúde](../../backend/src/health/health.controller.ts) verifica a tabela de sessões, a coluna de validade do rascunho OCR, a tabela de candidaturas, os dois status de aceite, as tabelas de condomínios e solicitações e a coluna `condominio_id` em usuários, locais e chamados. Não valida cada índice, chave, vínculo de usuário ou dependência externa.

No ambiente local, consulte `docker compose @dc logs --tail 100 chamados financeiro`. Na demo, procure o valor de `X-Request-ID` nos logs da API. O [registro HTTP](../../backend/src/common/http-logging.ts) usa o evento `requisicao_http` com `servico`, `requisicaoId`, `metodo`, `rota`, `status`, `duracaoMs` e `abortada`. Quando há encaminhamento, pode incluir `destino=financeiro`. A rota pode ser nula. A correlação entre processos acontece após autenticar a chamada interna. O registro HTTP omite corpo, cookies e parâmetros de consulta. Revise qualquer exportação antes de compartilhá-la.

**OCR.** Uma leitura envolve várias requisições. Correlacione-as pelo `trabalhoId` nos eventos de domínio. A API registra `ocr_enfileirado`, `ocr_reservado` com idade do trabalho e tentativa, e `ocr_concluido` ou `ocr_falhou`. No computador, procure `ocr_processamento_iniciado` e `ocr_processamento_concluido` ou `ocr_processamento_falhou`, com duração na finalização. A idade na reserva mede tempo desde a criação do trabalho e pode incluir reservas anteriores.

## 10. Decisão de entrega e recuperação

| Sintoma | Conduta |
| --- | --- |
| Login funciona, mas a sessão some ao recarregar | Confira mesma origem, HTTPS, `Set-Cookie`, envio do cookie para `/api` e validade da sessão. Preserve o valor do cookie em sigilo. |
| 401 ou 403 em operação financeira | Verifique sessão, perfil, vínculo, origem e se os serviços compartilham o mesmo token interno. Investigue o `X-Request-ID` antes de rotacionar credenciais. |
| 503 financeiro | Consulte a saúde do Financeiro e os logs dos dois processos. Após um timeout em gravação, recarregue a lista antes de repetir a operação para evitar duplicidade. |
| OCR em espera | Verifique se o computador está acordado, se há acesso à API correta e se o worker terminou de carregar. `ocr_credencial_recusada` encerra o processo em 401 ou 403. Corrija a configuração e reinicie. `ocr_api_falhou` indica erro de comunicação ou de resposta. |
| Modelo indisponível | Verifique a origem da sugestão, token entre serviços, URL, limites de tempo e estado do provedor. Apresente o resultado por regras como contingência, sem atribuí-lo ao modelo. |
| Incidente após publicação | Registre horário, revisão, componente e identificadores. Interrompa novas publicações. Retorne à última versão compatível se necessário e reconfirme o gatilho. Reverter o código não reverte dados. Para problemas de banco, decida a correção ou restauração com o DBA, após validar a cópia isolada. |

**Critérios de liberação da demo**

- [ ] Os serviços afetados estão nas revisões previstas e a API responde com PostgreSQL disponível.
- [ ] Login, recarga, autorização por perfil, relatório e logout foram conferidos com contas fictícias.
- [ ] Um chamado fictício foi aberto e a origem da classificação foi identificada.
- [ ] O worker está ativo e processou uma imagem de teste. Valor, fornecedor e descrição foram comparados com a imagem.
- [ ] Há uma alternativa manual para a despesa e um registro anterior sem dados sensíveis caso a demonstração ao vivo fique indisponível.
- [ ] Nenhum segredo, arquivo de ambiente ou dado pessoal aparece na projeção.
