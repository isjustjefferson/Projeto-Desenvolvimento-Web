# 📮 Coleção Postman — Validação de API (QA)

**Responsável:** Arthur José (QA)  
**Projeto:** Sistema de Gestão de Chamados de Manutenção Predial  

Esta pasta contém a suíte de regressão da API que cobre a jornada de um chamado com autenticação, orçamentos e despesas (RN01 a RN05).

---

## 📂 Arquivos Disponíveis

1. `Gestao_Chamados.postman_collection.json` contém requisições organizadas por módulo e asserções `pm.test`.
2. `Local.postman_environment.json` define `baseUrl`. O executor Newman injeta a URL do backend descartável e a coleção captura os IDs criados na execução.

---

## 🚀 Execução e relatórios Newman

Siga a [preparação do QA](../README.md#preparação). A partir da raiz, execute:

```powershell
npm --prefix qa run test:postman
```

O comando inicia PostgreSQL e backend em loopback, instala o schema, carrega a massa fictícia e executa a coleção completa. A saída inclui o resumo no terminal e os arquivos `qa/test-results/postman/newman.xml` e `qa/test-results/postman/newman.json`. O JSON contém resultados por requisição e por asserção, sem copiar corpos, cookies ou credenciais.

## 🚀 Uso no Postman Desktop

### 1. Importar no Postman
1. Abra o **Postman**.
2. Clique no botão **Import** (canto superior esquerdo).
3. Arraste os dois arquivos desta pasta (`Gestao_Chamados.postman_collection.json` e `Local.postman_environment.json`) para a janela do Postman.

### 2. Selecionar o Ambiente
Selecione o ambiente **Gestão Chamados - Local** e preencha `baseUrl` com o endereço `http://127.0.0.1:<porta>` de uma instância descartável com o seed local.

### 3. Executar os Testes
Execute a coleção na ordem definida com **Run collection**. Os cenários de orçamento, despesa e conclusão utilizam IDs preparados pelos itens anteriores.

---

## Jornada HTTP

A coleção contém **16 requisições principais e 16 verificações**. Cada `pm.test` confere o código HTTP e as condições relevantes para a etapa. Os logins auxiliares das requisições protegidas fornecem cookies de sessão e ficam fora da contagem dos casos.

| Etapa | Verificações | Resultado esperado |
| --- | ---: | --- |
| Autenticação | 1 | Cookie de sessão e perfil de condômino sem senha ou hash |
| Abertura e listagem | 2 | Chamado em `AGUARDANDO_APROVACAO` e apenas registros do próprio condômino (RN01) |
| Indicação e aceite | 4 | Identificar o prestador, indicar como síndico (RN02), bloquear orçamento prematuro e conferir `REVISADO` após aceite |
| Orçamento e início | 4 | Enviar, bloquear o início com pendência (RN05), aprovar e iniciar como prestador atribuído (RN03) |
| Despesa e conclusão | 5 | Lançar, bloquear a conclusão com pendência, aprovar, recusar conclusão sem solução e concluir com solução e materiais (RN04) |

O cadastro, a recuperação pública de senha e as permissões de usuários são verificados em [Supertest](../backend/e2e/). A prontidão do banco é verificada na [integração PostgreSQL](../backend/postgres/postgres.test.mjs).
