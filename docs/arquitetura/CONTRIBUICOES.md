# Contribuições de Elton Santos

> Atualização anterior à publicação desta documentação: após nova consulta ao GitHub, main e development apontavam para 76494b8d. As comparações entre 7e69b6b1 e 76494b8d abaixo são históricas. O SHA de cada serviço publicado deve ser confirmado separadamente no Render.

[Projeto](../../README.md) · [Arquitetura e infraestrutura](README.md) · [Método de conferência](#como-reproduzir-a-contagem)

**38 commits de autoria de Elton Santos** constam tanto na revisão `7e69b6b1` da `main` quanto na revisão `76494b8d` da `development`. São **32 alterações diretas e 6 merges** entre 16 de novembro e 14 de dezembro de 2026. Cada identificador abaixo abre o registro original no GitHub, com título, descrição e diferenças de arquivos.

A contribuição central foi tornar a gestão de chamados executável em ambientes distintos, separar o processamento financeiro, proteger a sessão e permitir a leitura de notas em um computador conectado à demo. A etapa final tratou da publicação, do diagnóstico de falhas e da evolução do esquema sem recriar vínculos removidos.

| Trecho do histórico | O que observar |
| --- | --- |
| [01 · Origem do trabalho](#origem-do-trabalho) | A demanda de leitura de notas e o papel da infraestrutura. |
| [02–06 · Ambiente e prontidão](#ambiente-e-prontidão-inicial) | Dependências, SQL, Docker, credenciais e conexão com o banco. |
| [07–09 · Sessões e Financeiro](#sessões-e-fronteira-financeira) | Quem identifica o usuário e como os processos se comunicam. |
| [10–11 · Fila e leitura local](#fila-e-leitura-local) | Como a foto chega ao computador e o resultado volta à API. |
| [12–16 · Testes e homologação](#testes-e-homologação) | Adaptações de QA, guias de operação e PR #3. |
| [17–25 · Experiência no celular](#do-chamado-à-foto-da-despesa) | Correções e evolução do rascunho até o formulário, com os PRs #4 a #7. |
| [26–33 · Publicação e observabilidade](#publicação-e-observabilidade) | Controle do deploy, falhas de esquema e rastreamento de requisições e tarefas. |
| [34–38 · Criticidade e integração final](#criticidade-e-integração-final) | Correção da regra, integração na `main`, evidências e preservação de desvínculos. |

## Como interpretar a autoria

Os textos resumem o problema e o efeito de cada revisão. As validações mencionadas são registros históricos dos commits e do [backlog](../../backlog_de_ajustes_e_implementa_es_revis_o_2.md). O estado de um serviço publicado pode mudar depois dessas verificações.

- **Contribuições da equipe.** A rota de saúde e a conexão inicial com o banco já existiam em `cae80e77` e `4f3be95f`. O fluxo do GitHub Actions veio de `ac984729`. O serviço Python de criticidade e o suporte a provedor externo vieram de `a4d00763` e `952208a1`. A migração original de condomínios veio de `baf36f49`.
- **Responsabilidade de infraestrutura.** As revisões abaixo mostram como Elton ampliou a prontidão, corrigiu o bloqueio do CI, integrou as entregas e documentou a publicação. As configurações feitas nos painéis do Render, GitHub e Supabase têm evidências operacionais próprias. Um commit de documentação, por si só, não configura esses serviços.
- **Fases da publicação.** O primeiro teste do gatilho ocorreu na `development`. A integração de dezembro levou a versão à `main`. Os guias daquela primeira etapa registram o ambiente da época.

## Origem do trabalho

### 01 · Backlog da segunda revisão

[`e0b0462f`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/e0b0462fb0703815bb13b0afdbcb82ad5e0fd8b7) · 16/11/2026

Registrou em um único arquivo as necessidades de frontend, backend, integração, infraestrutura, banco e QA. Destacou a avaliação de APIs fiscais frente ao OCR e o acompanhamento do Supabase. O arquivo registra demandas da equipe, inclusive as que ainda estavam em aberto.

## Ambiente e prontidão inicial

### 02 · Dependências do frontend

[`ef23ef87`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/ef23ef87c5b3897e3488e17432e942bfe5490a64) · 28/11/2026

Para tratar alertas de execução e de testes, atualizou React Router da série 6 para 7, Vite de 5 para 8 e Vitest de 3 para 5, com os plugins React e SSL compatíveis. O `package-lock.json` conserva a resolução usada no build e na auditoria daquela revisão.

### 03 · Persistência da sessão e da fila

[`79b91d1a`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/79b91d1ac8e1d7971930f1117aff6e36169700e0) · 28/11/2026

As migrações 11 e 12 criaram `trabalhos_ocr` e `sessoes_autenticacao`. O PostgreSQL passou a poder manter estado, tentativas, reserva, resultado JSONB e os hashes de sessão com expiração. Incluiu os scripts no provisionamento e condicionou a credencial pública do seed ao modo local explícito.

### 04 · Ambiente local reproduzível

[`ba0b63bf`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/ba0b63bfe6966696872091ba6c12a1ba17d4a590) · 28/11/2026

Criou `backend/Dockerfile` em duas etapas com Node 24, remoção das dependências de desenvolvimento e execução pelo usuário `node`. O Compose inicia PostgreSQL 16 com volume, rede interna, inicialização SQL e `pg_isready` antes da API, exposta em loopback. Ajustou os arquivos de exclusão do Git e do Docker.

### 05 · Credenciais individuais da demo

[`a78985c8`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/a78985c81065d5a499a638c8af818ed467d7d786) · 28/11/2026

Atualizou o adaptador Express do Nest, CLI, Vitest e dependências transitivas. O script `preparar:demo` troca as credenciais iniciais ou públicas por senhas aleatórias, usa bcrypt, grava a saída fora do repositório e invalida sessões e tokens de recuperação das contas afetadas. Preserva senhas personalizadas.

### 06 · Prontidão além da conexão

[`86ec8e08`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/86ec8e08b3d04137271c364da3447a6955137853) · 28/11/2026

A rota existente consultava `SELECT 1`. A primeira ampliação consultou o catálogo do PostgreSQL em busca das tabelas de sessão e OCR. A API passou a distinguir banco inacessível de esquema incompleto, ambos com HTTP 503. A revisão incluiu testes em [`app.e2e-spec.ts` na época da mudança](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/blob/86ec8e08b3d04137271c364da3447a6955137853/qa/backend/e2e/app.e2e-spec.ts). A suíte atual verifica a falta da migração de condomínios com [PostgreSQL temporário](../../qa/backend/postgres/postgres.test.mjs).

## Sessões e fronteira financeira

### 07 · Identidade validada no servidor

[`e28d7da2`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/e28d7da2737c9b65781f84a268448afa0b49e5aa) · 28/11/2026

Substituiu a confiança em `x-usuario-id` pelo cookie `predial_sessao` com `HttpOnly`, `SameSite=Strict`, validade de oito horas e hash SHA-256 no banco. Validou expiração, conta ativa, origem das escritas do navegador e logout. Exigiu senha no cadastro administrativo, suspendeu a recuperação que expunha tokens e adaptou frontend e testes.

### 08 · Relatório com dados persistidos

[`190418ee`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/190418ee04de57ff9bceb6a60e3e3269935465be) · 28/11/2026

O relatório usava uma coleção em memória. Na execução normal, passou a consultar despesas, anexos e títulos de chamados pelo TypeORM. O indicador com documento passou a contar despesas aprovadas com anexo fiscal classificado. Manteve o caminho em memória nos testes e ajustou a suíte de relatórios.

### 09 · Separação do Financeiro

[`f06d8423`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/f06d8423c9be8f2dc0b7a574351338e080c99072) · 28/11/2026

Criou o modo de execução do Financeiro e `compose.financeiro.yaml`. Chamados encaminha despesas, orçamentos e relatório pelo proxy HTTP, com sessão e credencial interna. Se o Financeiro parar, a consulta de chamados continua e as transições dependentes ficam bloqueadas. Corrigiu a persistência dos anexos e o carregamento sob demanda. O banco permanece compartilhado.

## Fila e leitura local

### 10 · Análise assíncrona de anexos

[`34fcfcc9`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/34fcfcc9ae0a61ce435f0adf38bd7648271865ae) · 28/11/2026

Implementou no Financeiro as rotas de solicitação, consulta, reserva e conclusão de OCR. `FOR UPDATE SKIP LOCKED`, reserva de cinco minutos e verificação do identificador da reserva protegem a concorrência. A tela consulta o resultado de um anexo salvo e mostra texto e itens para conferência.

### 11 · PaddleOCR no computador

[`1feaf164`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/1feaf164fbc7c61cb85871c2ac6452f3c8ed5bb3) · 28/11/2026

Criou `worker.py`, `itens.py` e os requisitos Python. O processo consulta a API por conexões de saída, usa `PPStructureV3` em CPU, valida a imagem, corrige a orientação EXIF, redimensiona e tenta alinhar itens. Devolve o resultado à API sem precisar de uma conexão própria com o PostgreSQL.

## Testes e homologação

### 12 · Playwright com sessão real

[`be20a62e`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/be20a62eab0a21cb16904a9175e74aba5442ddff) · 28/11/2026

O caminho alternativo de saída passou a chamar `POST /api/auth/logout` pelo contexto do navegador. Limpar uma chave do armazenamento local já não encerrava uma sessão no servidor. Ajustou também o cenário de recuperação indisponível.

### 13 · Postman com autenticação

[`91aba76e`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/91aba76e12c50b4fcf864d88312352c67f6d1b2e) · 28/11/2026

A coleção passou a autenticar as contas fictícias e a usar o cookie devolvido pela API nas operações protegidas. As verificações cobrem `Set-Cookie` e ausência de token público na recuperação. Removeu do ambiente local dados obsoletos do fluxo antigo.

### 14 · Procedimentos de operação

[`80743c61`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/80743c61a9c01a985786ce70155bd46aeb522a27) · 28/11/2026

Descreveu no README e nos guias do banco como iniciar a homologação com Compose, atualizar volumes já existentes, preparar contas da demo e preservar cookies pelo proxy HTTPS. Incluiu a instalação e a execução do worker e explicou a dependência do PostgreSQL compartilhado.

### 15 · Roteiros de QA

[`3fd72d2c`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/3fd72d2c1463d9fa821c9de435aa343691db879a) · 28/11/2026

Alinhou o plano de testes e os guias de Playwright e Postman à sessão por cookie. Evitou que o roteiro de validação continuasse a exigir tokens de recuperação de um fluxo já suspenso.

### 16 · Integração do PR #3

[`de034ebf`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/de034ebfb572769c71d164a49c8a33feee29bc64) · 30/11/2026 · Merge

Incorporou os 14 commits anteriores de `homologacao/microsservicos` em `development`, preservando cada revisão. A mensagem do merge registra a aplicação prévia das migrações de sessões e OCR.

## Do chamado à foto da despesa

### 17 · Local sem complemento

[`61602876`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/616028760c1c88439a5d0be738b13ed432a2aff5) · 01/12/2026

Ao abrir um chamado sem andar ou sala, a busca do local podia falhar. `IsNull()` passou a representar explicitamente cada campo ausente no TypeORM. Incluiu um teste de regressão e registrou HTTP 201 nas quatro combinações de preenchimento, com reaproveitamento do local.

### 18 · Integração do PR #4

[`f867733a`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/f867733a1b39a824e01dc477a50c1b01844e33f8) · 01/12/2026 · Merge

Levou a correção da localização e o teste de regressão para `development` em uma integração isolada. O fluxo permite omitir um ou ambos os complementos.

### 19 · Fotos acima do limite

[`db91ef76`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/db91ef7661144a3347bbfdacf5ed4604fc0eaaf5) · 01/12/2026

Para evitar que uma foto grande exigisse edição manual no celular, adicionou a conversão de JPEG e PNG acima de 5 MiB para JPEG com até 2.000 pixels no maior lado e qualidade 0,85. O formulário aguarda o preparo e valida o arquivo resultante. A regressão usa uma foto de 6 MiB.

### 20 · Integração do PR #5

[`f3f09caf`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/f3f09caf82b367bfe23c40be2e9a6a8b9b4f26ef) · 01/12/2026 · Merge

Incorporou a compressão ao formulário em `development`, mantendo o limite de upload da API e a possibilidade de analisar a imagem depois do preparo.

### 21 · OCR antes de gravar a despesa

[`b0d47414`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/b0d47414e09af77f99f186b4d02fa1f2da0d0cb6) · 01/12/2026

A migração 13 permitiu à fila receber uma foto temporária. O backend valida permissão, formato e tamanho, deduplica por usuário, chamado e hash, limita a cinco rascunhos ativos por usuário e define validade de 30 minutos. A finalização descarta a imagem temporária. Também ampliou o health check para conferir `rascunho_expira_em`.

### 22 · Sugestões no formulário

[`d58f65c0`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/d58f65c075694218325b5424563a2c3c59b59e3c) · 01/12/2026

Substituiu o Tesseract.js pelo fluxo do PaddleOCR. `extrairCamposNota.ts` procura descrição, total, fornecedor, documento, número, série, data, tipo fiscal, chave e forma de pagamento. A interface conserva edições manuais, considera conflitos com o QR Code e deixa a confirmação com o usuário. Incluiu testes de extração e formulário.

### 23 · Integração do PR #6

[`68432035`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/68432035e4d1c2aba05b609b531d3cafb818651c) · 01/12/2026 · Merge

Incorporou em conjunto o suporte aos rascunhos no backend e o preenchimento no frontend. O histórico preserva os dois commits, o que permite revisar separadamente o contrato da API e o comportamento da tela.

### 24 · Acesso ao preenchimento automático

[`99bc10d7`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/99bc10d71025248f7b8ad69ccf48c59abb81807c) · 01/12/2026

Moveu foto, PDF e controles de análise para a seção expansível **Preenchimento automático**, no começo da despesa. Removeu o seletor que antes ficava no fim do formulário e atualizou testes de uso e QR Code. PDF permanece como anexo, fora da leitura de imagens.

### 25 · Integração do PR #7

[`b044d907`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/b044d9071862c930803fa849d1564f18bd459937) · 01/12/2026 · Merge

Incorporou a nova posição do controle à `development`. O passo visível ao usuário ficou separado das mudanças anteriores no processamento da nota.

## Publicação e observabilidade

### 26 · Desbloqueio do CI

[`13d350e0`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/13d350e0f87ea5b9b14e7320f2d59f00ad8c3e59) · 14/12/2026

Removeu quatro usos de `any` no frontend, aproveitando o tipo de `condominioId` e o esquema compartilhado `respostaOkSchema`. O guia do backend passou a orientar a conferência de migrações, aprovação do CI e verificação de `/api/health` após o deploy.

### 27 · Teste do gatilho de publicação

[`cb4d624e`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/cb4d624e763cfc37ab88a5ed169950757978ffb8) · 14/12/2026

Alterou os guias dentro de `backend/` e `frontend/` para alcançar as duas raízes usadas no Render. Orientou a conferir em **Events** se o deploy foi automático, começou após o CI e publicou o mesmo SHA aprovado. Nessa fase a branch usada era `development`.

### 28 · Diagnóstico do acesso do Render

[`f2bc9543`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/f2bc9543bfb673c15ff0e796805e315a27fc42e0) · 14/12/2026

Quando o CI passa e não aparece evento de deploy, os guias orientam a conferir o acesso do aplicativo Render ao repositório e a abrir a tela de login após a publicação. A autorização no GitHub é uma configuração externa ao código.

### 29 · Prontidão de aceite e condomínios

[`3a7fe1bb`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/3a7fe1bb0ddeef2c094c75aee46f8894ae83572a) · 14/12/2026

Ampliou a consulta ao catálogo com `chamado_candidaturas`, os estados `AGUARDANDO_ACEITE` e `RECUSADO_PELO_PRESTADOR`, as tabelas de condomínios e solicitações e `condominio_id` em usuários, chamados e locais. Evita sinalizar que a API está pronta quando faltam estruturas críticas.

### 30 · Correlação de logs HTTP

[`381f4e31`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/381f4e31498785ab9717133dda132f1bcf1e0a7f) · 14/12/2026

Criou logs JSON com serviço, método, modelo da rota, status, duração, interrupção e `X-Request-ID`. A API gera o identificador e o Financeiro o aceita após autenticação interna. Tratou falhas 4xx e 5xx com níveis diferentes e incluiu testes para evitar credenciais e dados sensíveis nos registros.

### 31 · Visibilidade da fila e do worker

[`3589b940`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/3589b940b1947da640bbb9e1c7eafb08a1464804) · 14/12/2026

O `trabalhoId` liga os eventos de enfileiramento, reserva, conclusão e falha. A API registra tentativa, idade da tarefa e esgotamento de reservas. O worker informa inicialização, tempo de processamento e falhas em JSON. Isso permite separar espera na fila de lentidão na leitura sem registrar o conteúdo fiscal.

### 32 · Migração de candidaturas

[`dad16c19`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/dad16c1998ae7253e39ec8364470ebc4e65a829e) · 14/12/2026

A migração 16 completa bancos existentes com `chamado_candidaturas`, unicidade por chamado e prestador, duas chaves estrangeiras, índices e segurança por linha (RLS). Entrou nos scripts e no guia de atualização. A mensagem registra a recuperação do HTTP 503 e a preservação dos dados na reaplicação local.

### 33 · Evidências de CI/CD e observabilidade

[`726f2dd7`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/726f2dd7f31ff827437d2af9f0b280b9790e09f0) · 14/12/2026

Registrou no README e no backlog as verificações do GitHub Actions e do Render, o health check, a correlação dos retornos 200 e 404 e o processamento da nota fictícia do chamado #27. Manteve o acompanhamento contínuo do Supabase em aberto.

## Criticidade e integração final

### 34 · Negação nas regras de criticidade

[`d19f3889`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/d19f3889515d280055ee66a553ddaa148f9dd42d) · 14/12/2026

Corrigiu a regra local de sinais de incêndio em `criticidade.ts`. Nas frases cobertas, “sem fumaça nem cheiro de queimado” deixa de somar risco e “não há fumaça, mas há cheiro de queimado” conserva o alerta. Os 13 casos de regressão incluem falta de energia. A alteração é na regra TypeScript, independente do modelo de IA.

### 35 · Integração de desenvolvimento na principal

[`4c71a1cc`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/4c71a1cc3c3249e1c734caed18c1865dd8b6ff56) · 14/12/2026 · Merge

Incorporou em `main` as 66 revisões que estavam em `development` e ainda não constavam no primeiro pai do merge. O conjunto inclui contribuições da equipe. A árvore resultante é a mesma do segundo pai, com os históricos preservados.

### 36 · README da versão publicada

[`1ecdba49`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/1ecdba490eb0b96293b6abcd4fe91872af82da3c) · 14/12/2026

Corrigiu a situação do aceite de chamados em RF03 e atualizou RNF02 e RNF03. Consolidou a topologia da demo, o PostgreSQL no Supabase, a observabilidade, a leitura com PaddleOCR e o classificador Python. Distinguiu o deploy automático da API e do frontend pela `main` da publicação manual do classificador.

### 37 · Backlog da versão publicada

[`0f30308e`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/0f30308eba075ad1ce637c44d50e1ba1cd4ce80a) · 14/12/2026

Registrou a validação da classificação de criticidade e da leitura de valor, fornecedor e descrição após a publicação pela `main`. Delimitou o resultado do teste da nota fictícia, que não confirmou os itens estruturados, e deixou em aberto a automação do deploy do serviço Python.

### 38 · Reaplicação da migração de condomínios

[`7e69b6b1`](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/commit/7e69b6b14431e25b1a04c2879b959d7da402eb07) · 14/12/2026

Na migração 15, restringiu a associação inicial de usuários legados à criação da coluna `usuarios.condominio_id`. O teste com PostgreSQL cria dados legados, migra, desvincula a conta e reaplica o script. O usuário continua sem vínculo, enquanto chamado e local preservam o condomínio. A correção previne reassociações futuras e não reconstitui vínculos históricos.

## Como reproduzir a contagem

A pesquisa usa o campo de autoria do Git e as revisões fixas acima para continuar reproduzível mesmo depois de novos commits. O histórico local está completo para essas duas revisões. Entre elas, `development` continha mais oito commits de outros autores. O mesmo SHA presente em ambas as branches entra uma única vez.

| Medida | Resultado e interpretação |
| --- | --- |
| Revisões por título | 13 `feat`, 7 `fix`, 2 `chore`, 2 `test`, 7 `docs` e 1 backlog sem prefixo. Vários commits de funcionalidade e correção também incluem testes. |
| Arquivos nas 32 alterações diretas | 105 caminhos distintos, contando criações, modificações e remoções. São 37 em `backend/`, 26 em `qa/`, 24 em `frontend/`, 10 em `db/`, 3 em `ocr-worker/` e 5 na raiz. |
| Verificação de duplicidade | 32 identificadores de alteração distintos com `git patch-id --stable`. A comparação considera o conteúdo dos patches, independentemente do título. |
| Integrações | Nos seis merges, a árvore final coincide com a do segundo pai. Isso preserva o histórico incorporado sem contar novamente cada mudança integrada como trabalho original de quem fez o merge. |

Os comandos a seguir podem ser executados na raiz do projeto, em PowerShell. Eles apenas leem o histórico.

```powershell
$autor = 'Elton Santos'
$principal = '7e69b6b1'
$desenvolvimento = '76494b8d'

# Histórico completo da autoria na versão avaliada
git log $principal --author=$autor --reverse --format='%h %as %s'
git rev-list --count --author=$autor --no-merges $principal
git rev-list --count --author=$autor --merges $principal

# Diferença total entre as duas revisões e, depois, apenas para este autor
git rev-list --left-right --count "$principal...$desenvolvimento"
git rev-list --left-right --count --author=$autor "$principal...$desenvolvimento"

# Caminhos únicos e identificadores de alteração, excluindo merges
git log $principal --author=$autor --no-merges --name-only --format= |
  Where-Object { $_ } | Sort-Object -Unique | Measure-Object
git log $principal --author=$autor --no-merges -p |
  git patch-id --stable | ForEach-Object { ($_ -split ' ')[0] } |
  Sort-Object -Unique | Measure-Object

# Auditar um commit ou conferir a quantidade de revisões integradas na main
git show --stat --format='%h %as %s%n%b' 7e69b6b1
git rev-list --count '4c71a1cc^1..4c71a1cc^2'
```

A diferença geral esperada é `0 8`. Ao filtrar pelo autor, o resultado é `0 0`. Uma busca local com `git log --all` também pode contar objetos internos de *stash*, usados para guardar alterações temporárias. Ao excluir esses objetos temporários e considerar somente as branches locais e as referências remotas disponíveis, a conferência identificou os mesmos 38 commits do inventário. Nenhuma coautoria adicional de Elton foi identificada nas mensagens consultadas.
