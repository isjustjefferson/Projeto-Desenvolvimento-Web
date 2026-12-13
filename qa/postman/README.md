# 📮 Coleção Postman — Validação de API (QA)

**Responsável:** Arthur José (QA)  
**Projeto:** Sistema de Gestão de Chamados de Manutenção Predial  

Esta pasta contém a suíte de regressão da API que cobre autenticação, controle de acesso, chamados, orçamentos e despesas (RN01 a RN05).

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

## 🧪 Cenários Automatizados na Coleção

* **01 - Autenticação & Perfil:**
  * Login com sucesso (confere o cookie de sessão e o perfil retornado)
  * Login com senha incorreta (validação de `401 Unauthorized`)
  * Autocadastro de novo condômino
  * Recuperação de senha indisponível sem entrega pública de token
  * Consulta do perfil logado (`GET /api/me`)

As requisições protegidas fazem login com a conta de teste indicada para o cenário e usam o cookie retornado.
* **02 - Chamados (Ciclo de Vida):**
  * Abertura pelo condômino e validação de que a listagem contém apenas chamados autorizados (RN01)
  * Indicação pelo síndico (RN02), bloqueio de orçamento antes do aceite e aceite do prestador
  * Bloqueio de início com orçamento pendente (RN05), aprovação e início pelo prestador atribuído (RN03)
  * Lançamento e aprovação da despesa, bloqueio de conclusão com despesa pendente e validação de solução e materiais (RN04)
  * Conclusão com resposta `201 Created` e solução persistida no contrato HTTP
* **03 - Gestão de Usuários:**
  * Listagem autorizada para o administrador e restrita ao próprio condomínio para o síndico
  * Bloqueio `403 Forbidden` para perfis comuns
* **04 - Health & Infra:**
  * Health `200`, PostgreSQL disponível e tempo de resposta inferior a 1.000 ms
