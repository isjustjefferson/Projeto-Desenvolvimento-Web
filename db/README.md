# Banco de Dados - Sistema de Gestão de Chamados

**Responsável:** Jefferson Felipe ([@isjustjefferson](https://github.com/isjustjefferson))  
**Projeto:** Sistema de Gestão de Chamados de Manutenção Predial  
**SGBD:** PostgreSQL 14+ (validado em 18)

---

## Estrutura

```text
db/
├── README.md                       # Este guia
├── modelo-de-dados.md              # Modelo conceitual, lógico e físico
├── DEPLOY_NUVEM_SUPABASE.md        # Guia de deploy em Postgres gerenciado (Supabase/Neon/Render/RDS)
├── 01_tipos.sql                    # ENUMs principais (papel, status, prioridade, categoria)
├── 01b_tipos_despesas.sql          # ENUMs de despesas/anexos
├── 02_tabelas.sql                  # Tabelas principais (usuarios, locais, chamados, historicos, tokens_reset, chamado_candidaturas)
├── 02b_despesas_tabelas.sql        # Tabelas despesas e anexos_despesa
├── 03_chaves_estrangeiras.sql      # FKs principais
├── 03b_chaves_despesas.sql         # FKs de despesas
├── 04_check_rn04.sql               # CHECK da regra RN04
├── 05_indices.sql                  # Índices principais
├── 05b_indices_despesas.sql        # Índices de despesas
├── 06_migracao_papel.sql           # migra enum papel (perfis novos)
├── 07_seed_demo.sql                # seed demo (contas, locais, chamados e históricos)
├── 08_orcamentos.sql               # tabela orcamentos
├── 09_nota_fiscal_ocr.sql          # colunas OCR em anexos_despesa
├── 10_migracao_status_recusado.sql # status RECUSADO em bancos existentes
├── 11_trabalhos_ocr.sql            # fila persistente para o worker local
├── 12_sessoes_autenticacao.sql     # sessões compartilhadas entre Chamados e Financeiro
├── 13_ocr_rascunho.sql             # análise de imagem antes de salvar a despesa
├── 14_migracao_status_aceite.sql   # AGUARDANDO_ACEITE e RECUSADO_PELO_PRESTADOR
├── 15_condominios.sql              # condomínios, vínculo do usuário e solicitações de entrada
├── 16_chamado_candidaturas.sql     # candidaturas em bancos existentes (+ proteções)
└── scripts/
    ├── iniciar-banco.ps1           # Script de provisionamento (Windows)
    └── inicializar-compose.sql     # Entrypoint do Docker Compose (sequência + seed)
```

> `chamado_candidaturas` é criada em `02_tabelas.sql` (banco novo) e, para bancos já
> existentes, é adicionada por `16_chamado_candidaturas.sql` (com as proteções).

---

## Entregas

| Entrega | Arquivo(s) | Status | Descrição |
| :--- | :--- | :---: | :--- |
| **Modelo de Dados** | [modelo-de-dados.md](./modelo-de-dados.md) | ✅ Concluído | Minimundo, MER, modelo relacional e físico |
| **DDL base** | `01_tipos.sql` a `05_indices.sql` (+ `*b`) | ✅ Concluído | Tipos, tabelas, FKs, CHECK RN04 e índices |
| **Financeiro (despesas/anexos)** | `01b`, `02b`, `03b`, `05b` | ✅ Concluído | Despesas e anexos com aprovação |
| **Orçamentos** | `08_orcamentos.sql` | ✅ Concluído | Etapa intermediária com aprovação do síndico |
| **OCR de notas** | `09`, `11`, `13` | ✅ Concluído | Colunas OCR, fila de trabalhos e rascunho |
| **Sessões** | `12_sessoes_autenticacao.sql` | ✅ Concluído | Sessões compartilhadas (RLS) |
| **Multi-condomínio** | `15_condominios.sql` | ✅ Concluído | Condomínios, vínculo e solicitações de entrada |
| **Candidaturas** | `16_chamado_candidaturas.sql` | ✅ Concluído | Tabela e proteções para bancos existentes |
| **Provisionamento** | [scripts/iniciar-banco.ps1](./scripts/iniciar-banco.ps1) | ✅ Concluído | Cria papel/banco, aplica DDL e verifica |
| **Deploy na nuvem** | [DEPLOY_NUVEM_SUPABASE.md](./DEPLOY_NUVEM_SUPABASE.md) | ✅ Concluído | Guia para Postgres gerenciado |

---

## Pré-requisitos

- [PostgreSQL](https://www.postgresql.org/) 14 ou superior instalado e com `psql` no `PATH`
- PowerShell 5.1 ou superior

---

## Como provisionar o banco

### Opção 1: Script automatizado (recomendado)

Abra o PowerShell na raiz do projeto:

```powershell
.\db\scripts\iniciar-banco.ps1
```

O script irá:
1. Criar o papel `predial` (ou gerar senha se não informada)
2. Criar o banco `predial` com `UTF8`
3. Aplicar os arquivos SQL na ordem correta
4. Verificar 13 tabelas, 51 índices, 56 FKs, o CHECK da RN04, 12 ENUMs, os status do fluxo do prestador, a tabela `orcamentos`, as colunas OCR e as tabelas de condomínio.

**Variáveis opcionais:**

```powershell
# Banco/papel diferentes
.\db\scripts\iniciar-banco.ps1 -NomeBanco predial_dev -NomePapel predial_dev

# Recriar do zero (apaga dados existentes)
.\db\scripts\iniciar-banco.ps1 -Recriar

# Usar senha do ambiente
$env:DB_PASSWORD = "sua-senha"; .\db\scripts\iniciar-banco.ps1
```

### Opção 2: Manual com psql

```bash
psql -U postgres -v ON_ERROR_STOP=1 -f db/01_tipos.sql
psql -U postgres -v ON_ERROR_STOP=1 -f db/01b_tipos_despesas.sql
psql -U postgres -v ON_ERROR_STOP=1 -f db/02_tabelas.sql
psql -U postgres -v ON_ERROR_STOP=1 -f db/02b_despesas_tabelas.sql
psql -U postgres -v ON_ERROR_STOP=1 -f db/03_chaves_estrangeiras.sql
psql -U postgres -v ON_ERROR_STOP=1 -f db/03b_chaves_despesas.sql
psql -U postgres -v ON_ERROR_STOP=1 -f db/04_check_rn04.sql
psql -U postgres -v ON_ERROR_STOP=1 -f db/05_indices.sql
psql -U postgres -v ON_ERROR_STOP=1 -f db/05b_indices_despesas.sql
psql -U postgres -v ON_ERROR_STOP=1 -f db/06_migracao_papel.sql
psql -U postgres -v ON_ERROR_STOP=1 -f db/15_condominios.sql
psql -U postgres -v ON_ERROR_STOP=1 -f db/07_seed_demo.sql
psql -U postgres -v ON_ERROR_STOP=1 -f db/08_orcamentos.sql
psql -U postgres -v ON_ERROR_STOP=1 -f db/09_nota_fiscal_ocr.sql
psql -U postgres -v ON_ERROR_STOP=1 -f db/10_migracao_status_recusado.sql
psql -U postgres -v ON_ERROR_STOP=1 -f db/11_trabalhos_ocr.sql
psql -U postgres -v ON_ERROR_STOP=1 -f db/12_sessoes_autenticacao.sql
psql -U postgres -v ON_ERROR_STOP=1 -f db/13_ocr_rascunho.sql
psql -U postgres -v ON_ERROR_STOP=1 -f db/14_migracao_status_aceite.sql
psql -U postgres -v ON_ERROR_STOP=1 -f db/16_chamado_candidaturas.sql
```

> **Importante:** Sempre use `-v ON_ERROR_STOP=1`. Sem isso, o `psql` continua após erro e retorna sucesso.

Para inicializar um banco local de desenvolvimento com as mesmas contas de teste do Compose, substitua a linha do seed por `psql -U postgres -v ON_ERROR_STOP=1 -c "SET predial.seed_local = 'on'" -f db/07_seed_demo.sql` durante a carga inicial. Para uma demo publicada, use o fluxo de [credenciais individuais](DEPLOY_NUVEM_SUPABASE.md#4-preparar-as-credenciais-da-demo).

---

## Conexão com a aplicação

As variáveis de ambiente esperadas pelo backend:

| Variável | Exemplo | Descrição |
| :--- | :--- | :--- |
| `DATABASE_URL` | `postgresql://predial:senha@localhost:5432/predial` | URL de conexão |
| `DB_TZ` | `UTC` | Fuso da sessão (recomendado) |

---

## Verificação rápida

```sql
SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE';          -- 13 tabelas
SELECT count(*) FROM pg_indexes WHERE schemaname = 'public';                                                         -- 51 índices
SELECT count(*) FROM pg_constraint WHERE contype = 'f';                                                              -- 56 FKs
SELECT count(*) FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
  WHERE n.nspname = 'public' AND t.typtype = 'e';                                                                    -- 12 ENUMs
SELECT count(*) FROM pg_constraint WHERE contype = 'c' AND conname = 'chamados_conclusao_incompleta_chk';           -- 1 (CHECK RN04)
SELECT string_agg(enumlabel, ', ' ORDER BY enumsortorder) FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid WHERE t.typname = 'status'; -- inclui AGUARDANDO_ACEITE e RECUSADO_PELO_PRESTADOR
```

Tabelas: `usuarios`, `locais`, `chamados`, `historicos`, `tokens_reset`,
`chamado_candidaturas`, `despesas`, `anexos_despesa`, `orcamentos`, `trabalhos_ocr`,
`sessoes_autenticacao`, `condominios` e `solicitacoes_entrada`.

ENUMs: `papel`, `status`, `prioridade`, `categoria`, `categoria_despesa`, `status_despesa`,
`forma_pagamento`, `pago_por`, `tipo_anexo`, `tipo_documento_fiscal`, `status_orcamento` e
`solicitacao_status`.

---

## Logs e observabilidade

O banco de dados **não** armazena logs da aplicação: não existe tabela de logs. O
PostgreSQL guarda apenas os dados de domínio (usuários, chamados, histórico, despesas,
sessões e a fila de trabalhos de OCR).

- Os logs da aplicação são emitidos em **JSON estruturado** para o `stdout` do processo
  (via `ConsoleLogger` do NestJS), com `x-request-id` para correlação de requisições.
- Em produção (Render), esse `stdout` é capturado pela plataforma e exibido na aba
  "Logs" do painel, com **retenção limitada e efêmera** (não é persistido no banco).
- Para retenção de longo prazo seria necessário configurar um *log drain* externo
  (Papertrail, Datadog, etc.), o que não está implementado.

---

## Referências

- [Modelo de Dados](./modelo-de-dados.md)
- [README do Projeto](../README.md)
