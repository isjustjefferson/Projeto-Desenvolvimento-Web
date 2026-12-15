# Arquitetura e infraestrutura

> Atualização anterior à publicação desta documentação: após nova consulta ao GitHub, main e development apontavam para 76494b8d. As comparações entre 7e69b6b1 e 76494b8d abaixo são históricas. O SHA de cada serviço publicado deve ser confirmado separadamente no Render.

**Sistema de Gestão de Chamados de Manutenção**

Elton Santos · Projeto Web · IFPE Campus Paulista · 14 de dezembro de 2026

[Projeto](../../README.md) · [Demo](https://projeto-desenvolvimento-web-33on.onrender.com/) · [Saúde da API](https://projeto-desenvolvimento-web-33on.onrender.com/api/health) · [Histórico de CI](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/actions)

O sistema atende a duas necessidades com perfis de carga diferentes. Abrir um chamado e consultar despesas exigem uma API disponível. Ler uma foto de nota fiscal exige processamento de imagem e pode levar mais tempo. Para atender às duas dentro do orçamento acadêmico, a aplicação mantém a operação principal na nuvem e envia as imagens para uma fila que um computador autorizado consome.

**A decisão central foi separar os componentes conforme a necessidade de execução.** Chamados e Financeiro admitem dois processos no Docker Compose. Na configuração documentada da demo, os dois integram uma única API NestJS. O classificador de criticidade é outro serviço HTTP. O PaddleOCR é um processo consumidor de fila. O PostgreSQL é compartilhado.

## Como usar esta documentação

| Quero… | Documento | O que vou encontrar |
| --- | --- | --- |
| Entender e comparar os ambientes | Este README | Diagramas, contratos, dados e comportamento em falhas |
| Reproduzir a instalação ou diagnosticar um erro | [Manual de operação](OPERACAO.md) | PowerShell, Compose, credenciais por componente, testes, publicação e recuperação |
| Verificar exatamente o que Elton entregou | [Inventário dos 38 commits](CONTRIBUICOES.md) | Um link por revisão, motivação, efeito e método de conferência |

## 1. Versão e autoria

As três branches remotas foram conferidas por SHA em 14/12/2026. Este é um recorte reproduzível do histórico. A revisão que roda em cada serviço deve ser consultada nos eventos do Render, pois há filtros por pasta e configurações externas ao Git.

| Referência | Revisão examinada | Papel |
| --- | --- | --- |
| `homologacao/microsservicos` | [99bc10d7](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/tree/99bc10d71025248f7b8ad69ccf48c59abb81807c) | Integração inicial, correções de fotos e experiência de preenchimento |
| `main` | [7e69b6b1](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/tree/7e69b6b14431e25b1a04c2879b959d7da402eb07) | Referência da publicação, incluindo a correção de reaplicação da migração 15 |
| `development` | [76494b8d](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/tree/76494b8d0b4c8d3bc882c30ea931e4e190c56f8c) | Inclui os mesmos 38 commits de Elton e [oito revisões posteriores da equipe](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/compare/7e69b6b1...76494b8d) |

**Diferença entre revisões.** Na `main` analisada, recusar uma indicação leva a `RECUSADO_PELO_PRESTADOR`. A revisão posterior de desenvolvimento volta a `REVISADO` e libera a atribuição. Também há diferenças em gestão de perfis, entrada, desvínculo e tela de login. Os links relativos deste guia acompanham a branch que o leitor abriu.

**Responsabilidade individual.** O histórico de Elton reúne 32 mudanças diretas e seis merges, com 105 caminhos distintos nas mudanças diretas. Os merges preservam as contribuições dos autores originais. A configuração de painéis, o teste do gatilho de publicação e a operação do computador de OCR também fazem parte do trabalho de infraestrutura. Sua evidência está nos registros de validação e no [backlog](../../backlog_de_ajustes_e_implementa_es_revis_o_2.md).

| Frente | Trabalho de Elton | Limite da atribuição |
| --- | --- | --- |
| Ambiente e integração | Dockerfile, Compose, credenciais da demo, separação de processos, correções de dependências e integração na `main` | A aplicação e o modelo de dados são entregas coletivas |
| Identidade e persistência | Sessões por cookie, integração entre processos, persistência de relatórios e anexos, tratamento de campos opcionais | Perfis, gestão de condomínios e evolução posterior da recuperação de senha envolvem outros integrantes |
| Leitura fiscal | Fila, protocolo do worker, PaddleOCR, compressão de fotos, rascunho, extração de campos e formulário | Leitura do QR Code, regras fiscais e gestão financeira têm contribuições da equipe |
| Confiabilidade | Prontidão por esquema, logs HTTP e de OCR, migração 16, correção da 15, testes e documentação | A rota inicial de saúde, a primeira verificação de conexão e a migração original de condomínios já existiam |
| Publicação e IA | Correção de lint, integração Render/GitHub, verificação do CD, operação do classificador e ajuste de negação nas regras | O workflow de CI e a implementação original da FastAPI e do provedor externo foram desenvolvidos por colegas |

## 2. Topologia da demo

```mermaid
flowchart TB
    U["Celular ou computador"] -->|HTTPS| WEB["React no navegador • site no Render"]
    WEB -->|"/api na mesma origem"| API["API NestJS no Render • Chamados e Financeiro"]
    API -->|SQL| PG[("PostgreSQL no Supabase")]
    API -->|"POST /v1/criticidade"| IA["FastAPI no Render"]
    IA -->|HTTPS| P["Provedor de IA configurado"]
    W["Computador do operador • PaddleOCR em CPU"] -->|"HTTPS • reservar e finalizar"| API
```

O navegador entra pelo site. O encaminhamento de `/api` preserva o cookie na mesma origem. A API usa a conexão PostgreSQL do servidor. O serviço Python de criticidade recebe dados textuais. O worker inicia as conexões com a API, recebe a imagem na resposta de reserva e envia o resultado em outra requisição. O celular não precisa alcançar a rede da residência.

**Disponibilidade.** Desligar o computador interrompe as novas leituras até haver um consumidor disponível. A despesa ainda admite preenchimento manual. Uma falha da API integrada ou do PostgreSQL afeta o fluxo principal. A topologia tem dependências compartilhadas e não oferece redundância automática de todos os componentes.

## 3. Topologia local com Financeiro separado

```mermaid
flowchart LR
    B["Navegador"] --> V["Vite • 5173"]
    V -->|"/api"| C["Chamados • 3000"]
    C -->|"HTTP interno • financeiro:3000"| F["Financeiro • host 3001"]
    C --> DB[("PostgreSQL 16")]
    F --> DB
    W["Worker opcional"] -->|"HTTP em loopback"| C
    C -.->|"se habilitado"| I["FastAPI opcional"]
```

O [Compose base](../../compose.yaml) sobe PostgreSQL e API integrada. O [arquivo adicional](../../compose.financeiro.yaml) define `FINANCEIRO_URL` em Chamados e sobe o Financeiro com `APP_SERVICE=financeiro`. Ambos usam o [mesmo Dockerfile](../../backend/Dockerfile). A execução local publica as portas das APIs apenas em `127.0.0.1`. A rede de dados é interna, sem publicação da porta do banco. O volume nomeado preserva dados entre reinicializações.

O [bootstrap](../../backend/src/main.ts) decide a composição no início do processo.

| Módulo | Responsabilidade | Dependências |
| --- | --- | --- |
| [`AppModule`](../../backend/src/app.module.ts) | API integrada com os dois domínios | PostgreSQL, IA e worker opcionais |
| [`ChamadosAppModule`](../../backend/src/app.module.ts) | Acesso público, sessão, usuários, condomínios, chamados e encaminhamento | PostgreSQL, URL e token do Financeiro |
| [`FinanceiroAppModule`](../../backend/src/financeiro/financeiro.module.ts) | Orçamentos, despesas, anexos, relatórios e fila de OCR | PostgreSQL, token interno e token do worker para OCR |

### O que a separação resolve

O [proxy](../../backend/src/financeiro/financeiro-http.ts) mantém as rotas públicas e permite executar os processos separadamente. Despesas e orçamentos são recursos do **mesmo Financeiro**. O frontend acessa apenas o contrato público.

| Operação no modo separado | Caminho | Se o processo Financeiro cair |
| --- | --- | --- |
| Abrir ou consultar chamado | Chamados consulta o banco | Continua possível se Chamados e o banco estiverem disponíveis |
| Ver despesas, orçamentos e relatório | Chamados valida a sessão e encaminha ao Financeiro | Falha de transporte resulta em `503`. Prazo de encaminhamento de 15 s |
| Iniciar ou concluir | Chamados consulta a saúde do Financeiro e valida as pendências no banco | A transição é bloqueada em caso de indisponibilidade. Prazo da consulta de 3 s |
| Reservar ou finalizar OCR | Chamados encaminha a credencial do worker ao Financeiro | O worker aguarda para tentar se comunicar novamente em falhas transitórias |

**Acoplamento remanescente.** O Financeiro importa `ChamadosOperacoesModule`. O [serviço de chamados](../../backend/src/chamados/chamados.service.ts) ainda consulta orçamentos e despesas ao mudar o estado de um atendimento. Há chaves estrangeiras e sessões em comum. A separação física do banco exigiria contratos para verificar pendências e uma estratégia de consistência para evitar, por exemplo, aprovar uma conclusão enquanto entra uma nova despesa.

## 4. Sessão, autorização e proteção dos dados

1. **Login.** O [controlador](../../backend/src/auth/auth.controller.ts) inicia a sessão depois da autenticação e revoga a sessão anterior apresentada. O [serviço de sessões](../../backend/src/auth/sessoes.service.ts) gera 32 bytes aleatórios, usa Base64 URL e persiste o hash SHA-256 do token com validade de oito horas. A senha da conta usa bcrypt.
2. **Navegador.** O [cookie](../../backend/src/auth/sessao-cookie.ts) `predial_sessao` tem `HttpOnly`, `SameSite=Strict` e caminho `/api`. Em produção espera-se `Secure` ativo. O [middleware](../../backend/src/app.config.ts) exige `X-Predial-Request: 1` nas mutações identificadas como do navegador e rejeita `Sec-Fetch-Site` divergente de `same-origin` quando presente.
3. **Operação.** O [AuthGuard](../../backend/src/common/guards/auth.guard.ts) recupera a conta ativa a partir da sessão. O [RolesGuard](../../backend/src/common/guards/roles.guard.ts) verifica os perfis. O serviço aplica regras do recurso, como condomínio, atribuição e estado. O cliente deixou de identificar o usuário por `x-usuario-id`.
4. **Entre processos.** O proxy gera os cabeçalhos necessários. O Financeiro separado exige `X-Financeiro-Token`, com exceção de `GET /api/health`. A autenticação do usuário ou do worker continua necessária nas respectivas rotas.
5. **Saída e recuperação.** Logout revoga a sessão no banco e limpa o cookie. As antigas rotas automáticas de recuperação respondem `503`. O fluxo posterior de redefinição assistida usa token emitido pelo gestor ou administrador e `POST /api/auth/redefinir-senha`.

O [seed](../../db/07_seed_demo.sql) cria as contas fictícias inativas fora da configuração explícita de teste. O [preparo da demo](../../backend/scripts/preparar-credenciais-demo.mjs) funciona em transação, substitui credenciais iniciais ou públicas, revoga sessões e tokens de redefinição afetados e exige um arquivo novo fora do repositório. Confira o banco antes de executar esse procedimento administrativo.

## 5. Da foto à despesa

```mermaid
sequenceDiagram
    participant U as Pessoa
    participant R as Formulário React
    participant A as API financeira
    participant D as PostgreSQL
    participant W as PaddleOCR
    U->>R: Escolhe uma foto e solicita a leitura
    R->>A: POST /api/chamados/:id/despesas/ocr
    A->>D: Valida, deduplica e enfileira
    A-->>R: 202 e identificador do trabalho
    W->>A: POST /api/fiscal/trabalhos/reservar
    A->>D: Reserva uma tarefa elegível
    A-->>W: Imagem, ID e reserva
    W->>W: Reconhece texto e tenta agrupar itens
    W->>A: POST /api/fiscal/trabalhos/:id/finalizar
    A->>D: Confere reserva e registra o resultado
    R->>A: GET do trabalho do rascunho
    A-->>R: Estado e resultado
    R-->>U: Sugere campos para revisão
    U->>R: Confere, corrige e salva
    R->>A: POST da despesa e dos anexos
```

### Dois usos da mesma fila

- **Antes de salvar.** Um usuário autorizado em chamado `EM_ANDAMENTO` solicita a análise. O [formulário](../../frontend/src/components/FormularioDespesa.tsx) admite até cinco anexos. Para imagens grandes, o [preparo no navegador](../../frontend/src/imagem.ts) tenta gerar um JPEG com até 2.000 pixels no maior lado e qualidade 0,85. O limite por arquivo é de 5 MiB. PDF pode ser anexado. A leitura aceita JPEG e PNG.
- **Após salvar.** A [análise de anexo](../../frontend/src/components/AnaliseOcrAnexo.tsx) consulta o trabalho vinculado ao arquivo. Um resultado concluído pode ser reutilizado. Uma tarefa de anexo que falhou pode ser reenfileirada. Consultar a análise não altera o valor aprovado.

| Controle no [serviço de OCR](../../backend/src/financeiro/ocr-trabalhos.service.ts) | Efeito |
| --- | --- |
| Usuário, chamado e hash SHA-256 da imagem | Reutiliza rascunho válido da mesma foto dentro desse contexto |
| Bloqueio transacional por usuário | Serializa a verificação da cota de cinco rascunhos ativos. Excesso resulta em `429` |
| Validade de 30 minutos | O rascunho expirado deixa de ser consultável. A limpeza física ocorre durante novas solicitações ou reservas |
| `FOR UPDATE SKIP LOCKED` e UUID | Seleciona uma tarefa disponível e identifica quem pode entregar o resultado daquela reserva |
| Reserva de até cinco minutos, limitada pela validade do rascunho | Após abandono, outro consumidor pode retomar o trabalho. Ao atingir três reservas expiradas, a próxima verificação o marca como falho |
| Finalização condicional | Exige a reserva vigente e o estado `PROCESSANDO`. Retorno vencido ou repetido recebe `409`. A imagem temporária é removida ao finalizar |
| Consulta periódica | O formulário consulta o rascunho a cada 3 s e o anexo salvo a cada 5 s durante o trabalho. O worker sem tarefa espera 45 s por padrão |

O [worker](../../ocr-worker/worker.py) aceita imagens de até 28 megapixels, corrige a orientação EXIF e reduz o maior lado a 1.280 pixels. Usa `PPStructureV3` em CPU e [heurísticas de alinhamento](../../ocr-worker/itens.py) para devolver até 200 itens e 40 mil caracteres. O [extrator do frontend](../../frontend/src/extrairCamposNota.ts) tenta obter descrição, total em centavos, fornecedor, CPF/CNPJ, número, série, data, tipo de documento, chave e forma de pagamento. Preserva valores já digitados e rejeita candidatos ambíguos em campos que exigem valor único.

**Resultado observado.** O [registro do chamado de teste nº 27](../../backlog_de_ajustes_e_implementa_es_revis_o_2.md) confirma valor, fornecedor e descrição. A leitura integral dos itens não foi confirmada. O resultado JSONB da fila, os metadados do anexo e a despesa efetivamente salva têm funções diferentes. A leitura da foto não equivale à autorização fiscal do documento.

## 6. Classificação de criticidade

O [serviço de chamados](../../backend/src/chamados/chamados.service.ts) agenda a classificação em segundo plano. Um conjunto em memória evita classificar o mesmo ID simultaneamente dentro do processo. Uma nova consulta de detalhe pode agendar outro cálculo caso a classificação esteja ausente.

- As [regras em TypeScript](../../backend/src/chamados/criticidade.ts) usam categoria e grupos de termos. O ajuste de Elton trata negações do grupo de incêndio. No [teste da luminária](../../qa/backend/unit/chamados/criticidade.spec.ts), a categoria elétrica vale 30. Negar fumaça e cheiro de queimado mantém 30. Afirmar um dos sinais soma 50 e resulta em 80.
- Quando habilitado, o [cliente de IA](../../backend/src/chamados/api-criticidade.provider.ts) envia título, descrição, categoria e local para `POST /v1/criticidade` com credencial Bearer. A [FastAPI](../../ia-service/main.py) usa Ollama ou um provedor compatível com OpenAI Chat. A chave externa pertence ao serviço Python.
- O [combinador](../../backend/src/chamados/criticidade-ia.service.ts) mantém a criticidade máxima indicada pelas regras mesmo se o modelo a reduzir. Em erro, conserva as regras e sinaliza a contingência. O modelo pode sugerir outra prioridade quando as regras não chegaram a `CRITICA`. A decisão administrativa continua separada da sugestão.

A IA e o OCR têm ciclos de vida distintos. A classificação em andamento é controlada em memória. A fila de imagens é persistida. A resposta `200` de `/health` da FastAPI apenas confirma que a rota respondeu. Uma inferência efetiva precisa ser testada à parte.

## 7. Banco, publicação e diagnóstico

O [TypeORM](../../backend/src/database/typeorm.config.ts) usa `synchronize: false`. Em um volume novo, a [sequência de inicialização](../../db/scripts/inicializar-compose.sql) instala a estrutura de condomínios antes do seed. Em ambiente existente, o DBA e a equipe de infraestrutura devem levantar o que falta e seguir o [guia de migrações](../../db/DEPLOY_NUVEM_SUPABASE.md).

| Estrutura | Efeito relevante para a operação |
| --- | --- |
| [11 · Fila](../../db/11_trabalhos_ocr.sql) e [13 · Rascunho](../../db/13_ocr_rascunho.sql) | Trabalhos de anexos e imagens temporárias antes de criar a despesa |
| [12 · Sessões](../../db/12_sessoes_autenticacao.sql) | Identidade persistida, expiração e revogação |
| [14 · Aceite](../../db/14_migracao_status_aceite.sql) e [16 · Candidaturas](../../db/16_chamado_candidaturas.sql) | Estados do prestador e unicidade do par chamado/prestador, chaves, índices e segurança por linha na tabela de candidaturas |
| [15 · Condomínios](../../db/15_condominios.sql) | Vínculos e solicitações. A correção de Elton limita a atribuição de usuários legados à criação da coluna. Mantém contas sem vínculo nas reaplicações, sem reconstruir o histórico de vínculos anteriores |

### Caminho de uma versão

1. O [GitHub Actions](../../.github/workflows/ci.yml) roda em push, pull request e execução manual. Os jobs Backend e Frontend executam a instalação pelo lockfile, lint, testes e build, com relatórios. O backend inclui integração HTTP com Supertest.
2. Na configuração registrada, o Render observa a `main` e aguarda o CI para as mudanças pertinentes à raiz da API ou do frontend. O serviço de IA tem publicação manual. A atualização do worker é feita no computador do operador. O workflow não executa migrações.
3. A equipe compara o SHA do CI com o evento de cada serviço afetado, verifica a saúde e exercita login, autorização e integrações. Uma mudança apenas em `db/` pode passar no CI sem ocasionar nova publicação da API.

### Três sinais para investigar falhas

| Pergunta | Onde conferir | Limite da conclusão |
| --- | --- | --- |
| A API consegue operar com o esquema mínimo? | [`GET /api/health`](../../backend/src/health/health.controller.ts) retorna `200` com `database=up`. `503` distingue `database=down` de `database=up` com `schema=incomplete` | Não audita vínculos, todas as constraints, OCR ou inferência |
| O que ocorreu com esta requisição? | [Logs HTTP](../../backend/src/common/http-logging.ts) usam `X-Request-ID`, serviço, rota, método, duração, status e interrupção. O Financeiro aceita correlação após autenticar a origem interna | A rota pode ser nula. Um ID de requisição cobre apenas aquela interação |
| Onde parou a leitura? | `trabalhoId` liga `ocr_enfileirado`, `ocr_reservado` e `ocr_concluido` ou `ocr_falhou` aos eventos do computador | A existência de um token não comprova que o worker esteja online |

### Evidências para repetir a validação

- [Execução do CI usada no teste do gatilho](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/actions/runs/49287111412) e [CI da migração de candidaturas](https://github.com/isjustjefferson/Projeto-Desenvolvimento-Web/actions/runs/49294949071). Os eventos de publicação são verificados no Render.
- [Testes do proxy](../../qa/backend/unit/financeiro/financeiro-http.spec.ts), [logs](../../qa/backend/e2e/http-logging.e2e-spec.ts), [autenticação](../../qa/backend/e2e/auth.e2e-spec.ts), [relatório](../../qa/backend/unit/relatorios/relatorios.service.spec.ts), [formulário](../../qa/frontend/components/FormularioDespesa.test.tsx) e [banco temporário](../../qa/backend/postgres/postgres.test.mjs). A suíte de PostgreSQL é executada à parte.
- As [pendências registradas](../../backlog_de_ajustes_e_implementa_es_revis_o_2.md) incluem automatizar a publicação do classificador, acompanhar o uso do Supabase e avaliar integrações fiscais. O resultado de uma demonstração isolada não mede disponibilidade ou precisão em uso contínuo.
