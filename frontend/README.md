# Frontend — Sistema de Gestão Predial

SPA do sistema de gestão de chamados de manutenção condominial. O condômino abre o chamado, o síndico faz a triagem, o prestador executa o serviço e lança os custos, e tudo fica registrado no histórico.

A visão geral do projeto, o backend e o banco estão no [README da raiz](../README.md).

## Sumário

- [Stack](#stack)
- [Como rodar](#como-rodar)
- [Estrutura de pastas](#estrutura-de-pastas)
- [Perfis de acesso](#perfis-de-acesso)
- [Rotas e telas](#rotas-e-telas)
- [Fluxo do chamado](#fluxo-do-chamado)
- [Orçamentos e despesas](#orçamentos-e-despesas)
- [Sessão e conta](#sessão-e-conta)
- [Comunicação com a API](#comunicação-com-a-api)
- [Interface, tema e responsividade](#interface-tema-e-responsividade)
- [Testes e qualidade](#testes-e-qualidade)
- [Convenções](#convenções)
- [Deploy](#deploy)
- [Limitações conhecidas](#limitações-conhecidas)

## Stack

| Assunto | Ferramenta |
| :--- | :--- |
| Base | React 18, TypeScript (`strict`), Vite |
| Rotas | React Router 7 |
| Dados do servidor | TanStack Query 5 |
| Validação das respostas | Zod 4 |
| Estilo | Tailwind CSS 3, fonte Geist |
| Ícones | Phosphor (`@phosphor-icons/react`) |
| Avisos na tela | sonner |
| QR Code | jsQR, baixado só na primeira leitura |
| Testes | Vitest e Testing Library |
| Qualidade | ESLint e Prettier |

## Como rodar

**Pré-requisitos:** Node.js 24 (a versão usada no CI) e a API rodando em `http://localhost:3000`. Para subir API e banco, siga [Como rodar localmente](../README.md#como-rodar-localmente).

```bash
cd frontend
npm ci
npm run dev
```

A aplicação abre em `http://localhost:5173`. O Vite encaminha tudo que começa com `/api` para o backend, então não há URL de API para configurar no código.

O servidor de desenvolvimento aceita conexões da rede local. Para testar no celular, use o IP do computador com a porta 5173. A câmera (leitura de QR Code) só funciona em HTTPS quando o acesso é por IP; nesse caso use `npm run dev:https`, que serve com certificado autoassinado.

### Contas de teste

No ambiente local com os dados de demonstração, a senha é `123456`.

| E-mail | Perfil |
| :--- | :--- |
| `ana@predial.com` | Condômino |
| `joao@predial.com` | Prestador de Serviços (Elétrica) |
| `ricardo@predial.com` | Síndico |
| `tiago@predial.com` | Administrador |

O código de convite do condomínio de demonstração é `JARDIM2026`.

### Variável de ambiente

| Variável | Padrão | Uso |
| :--- | :--- | :--- |
| `API_ALVO` | `http://localhost:3000` | Destino do proxy `/api` no `npm run dev`. |

```bash
API_ALVO=https://endereco-da-api npm run dev
```

No PowerShell: `$env:API_ALVO='https://endereco-da-api'; npm run dev`.

> **Atenção:** apontando para uma API publicada, os dados alterados são os de verdade.

### Scripts

| Comando | O que faz |
| :--- | :--- |
| `npm run dev` | Servidor de desenvolvimento (HTTP). |
| `npm run dev:https` | Servidor de desenvolvimento com HTTPS. |
| `npm run build` | Checa os tipos (`tsc -b`) e gera a pasta `dist/`. |
| `npm run preview` | Serve o build localmente. |
| `npm test` | Roda os testes uma vez. |
| `npm run test:watch` | Roda os testes a cada alteração. |
| `npm run lint` / `npm run lint:fix` | ESLint, sem e com correção. |
| `npm run format` / `npm run format:check` | Prettier em `src/` e nos testes. |

## Estrutura de pastas

```text
frontend/
├── index.html              Aplica o tema salvo antes de o React carregar
├── vite.config.ts          Proxy /api e modo HTTPS
├── tailwind.config.js      Cores, fonte, sombras e animações
└── src/
    ├── main.tsx            Provedores (erro, tema, cache, rotas, sessão, toasts)
    ├── App.tsx             Rotas e proteção por perfil
    ├── api/                Uma função por chamada HTTP; schemas Zod
    ├── hooks/              Consultas e mutações do TanStack Query
    ├── query/              Cliente do TanStack Query e chaves de cache
    ├── context/            Sessão (AuthContext) e tema (ThemeContext)
    ├── pages/              Uma por tela
    ├── components/         Componentes reaproveitados
    ├── rbac.ts             O que cada perfil vê e pode fazer
    ├── helpers.ts          Rótulos, cores, datas, moeda, CPF/CNPJ
    ├── types.ts            Tipos, derivados dos schemas
    ├── imagem.ts           Redução de fotos antes do envio
    ├── qrcode.ts           Leitura do QR Code e da chave da nota
    ├── ocr.ts              Extração do valor total do texto lido
    ├── extrairCamposNota.ts  Demais campos da nota a partir do texto lido
    └── index.css           Variáveis de cor e classes .btn, .input, .card
```

Os testes ficam fora daqui, em [`qa/frontend/`](../qa/frontend/).

### Principais componentes

| Componente | Função |
| :--- | :--- |
| `Layout` | Menu lateral (gaveta no celular), barra superior e aviso de usuário sem condomínio. |
| `AuthShell` | Moldura das telas de login, cadastro e senha. |
| `ChamadoItem` | Chamado em card e em linha. |
| `EtapaFluxo` | Linha do tempo Abertura → Triagem → Atendimento → Conclusão. |
| `Badge` | Selos de status e prioridade. |
| `FormularioDespesa` | Lançamento de despesa com anexos, QR Code e OCR. |
| `LeitorQrCode` | Leitura pela câmera. |
| `AnaliseOcrRascunho`, `AnaliseOcrAnexo`, `ResultadoAnaliseOcr` | Leitura de nota antes de salvar e em anexo já salvo. |
| `CampoMoeda` | Campo de valor em R$ que trabalha em centavos. |
| `ContaModal` | Nome, foto e exclusão da própria conta. |
| `Modal`, `ConfirmDialog`, `Paginacao`, `EmptyState`, `Carregando`, `ErrorBoundary`, `Avatar`, `ThemeToggle` | Apoio geral. |

## Perfis de acesso

| Valor na API e no código | Rótulo na tela |
| :--- | :--- |
| `CONDOMINO` | Condômino |
| `PRESTADOR` | Prestador de Serviços |
| `SINDICO` | Síndico |
| `ADMINISTRADOR` | Administrador |

As regras ficam em [`src/rbac.ts`](src/rbac.ts). Elas só controlam o que aparece na tela: **quem autoriza de verdade é o backend**.

| Ação | Condômino | Prestador | Síndico | Administrador |
| :--- | :---: | :---: | :---: | :---: |
| Abrir chamado | ✅ | | ✅ | ✅ |
| Aprovar ou recusar na triagem | | | ✅ | ✅ |
| Candidatar-se e responder indicação | | ✅ | | |
| Enviar orçamento | | ✅ | | |
| Decidir orçamento e despesa | | | ✅ | ✅ |
| Iniciar atendimento | | ✅ ¹ | ✅ | ✅ |
| Concluir chamado | | ✅ ¹ | | |
| Lançar despesa | | ✅ ¹ | ✅ | ✅ |
| Relatório de despesas | | | ✅ | ✅ |
| Cadastrar usuários | | | ✅ ² | ✅ |
| Alterar perfil, editar detalhe, excluir conta | | | | ✅ |
| Aprovar solicitações de entrada | | | ✅ | |
| Gerenciar condomínios | | | | ✅ |

¹ Só nos chamados atribuídos a ele.
² Só condômino e prestador.

**O que cada um enxerga:**

- **Condômino:** apenas os chamados que abriu. Nas despesas, só o total aprovado.
- **Prestador:** chamados revisados ainda sem prestador (de qualquer categoria) e os atribuídos a ele. A especialidade vira um filtro opcional na lista.
- **Síndico e administrador:** todos os chamados que a API entregar.

## Rotas e telas

| Rota | Tela | Quem acessa |
| :--- | :--- | :--- |
| `/login` | Login | Visitante |
| `/register` | Criar conta | Visitante |
| `/forgot-password`, `/reset-password` | Redefinir senha com token | Visitante |
| `/` | Dashboard | Autenticado |
| `/chamados` | Lista de chamados | Autenticado |
| `/chamados/novo` | Novo chamado | Condômino, Síndico, Administrador |
| `/chamados/:id` | Detalhe do chamado | Autenticado |
| `/relatorios/despesas` | Relatório de despesas | Síndico, Administrador |
| `/usuarios` | Usuários e perfis | Síndico, Administrador |
| `/entrar` | Entrar em um condomínio | Autenticado |
| `/solicitacoes` | Solicitações de entrada | Síndico |
| `/condominios` | Condomínios | Administrador |
| qualquer outra | Página não encontrada | Todos |

As proteções estão em [`src/App.tsx`](src/App.tsx): `PublicOnly` manda quem já entrou para `/`, `RequireAuth` manda o visitante para o login (e volta à página pedida depois) e `RequireRoles` manda para `/` quem não tem o perfil.

### Dashboard

- Indicadores: abertos, concluídos, críticos pendentes e, para síndico e administrador, aguardando triagem.
- Barras por status, prioridade (só ativos) e categoria. Clicar em uma barra abre a lista já filtrada.
- Fila de triagem (síndico e administrador) ou "Esperando sua resposta" (prestador).
- Tabela com os 8 chamados mais recentes, filtrável por status e prioridade.

### Lista de chamados

- Busca por título ou local; filtros de status, prioridade, categoria e, para a gestão, condômino.
- Status, prioridade e categoria ficam na URL (`?status=&prioridade=&categoria=`), então o link pode ser compartilhado.
- Abas: "Disponíveis / Meus Chamados Atribuídos" para o prestador e "Todos os chamados / Meus chamados" para a gestão.
- Paginação feita pela API, com 6, 12 ou 24 itens.
- Visão em cards ou lista, lembrada no navegador.

### Novo chamado

Título, categoria, local (bloco, andar e lugar, todos obrigatórios), descrição e foto opcional, reduzida no navegador antes do envio. Quem abre não escolhe a prioridade.

### Detalhe do chamado

- Etapa atual e botões de ação conforme o perfil e o status. No celular, esse painel vem antes do conteúdo.
- Descrição, foto, local, envolvidos e solução aplicada.
- **Sugestão de criticidade:** prioridade, pontuação, confiança e motivos, indicando se veio de IA ou de regras. Enquanto não fica pronta, a tela consulta a API a cada 2 segundos.
- Candidatos interessados, orçamentos, despesas com anexos e histórico de movimentações.

### Usuários

- O administrador cadastra qualquer perfil, altera perfis, edita o detalhe e exclui contas.
- O síndico cadastra condôminos e prestadores.
- Ambos geram token de redefinição de senha e removem usuários do condomínio. Se o prestador tiver chamados ativos, a tela avisa, reabre os chamados e oferece a realocação.
- O e-mail do novo usuário é montado a partir do nome (`maria.oliveira@predial.com`). A senha inicial precisa ter de 12 caracteres a 72 bytes.

### Condomínios e solicitações de entrada

- **Administrador** (`/condominios`): cria condomínios e define, troca ou remove o síndico.
- **Condômino** (`/entrar`): informa o código de convite.
- **Prestador** (`/entrar`): escolhe o condomínio em uma lista.
- **Síndico** (`/solicitacoes`): copia o código de convite, aprova ou recusa pedidos e gera tokens de senha.

A pessoa entra com o perfil que a conta já tem. Quem se cadastra pela tela pública começa como condômino.

### Relatório de despesas

Filtros por período, status, categoria, quem registrou e documento fiscal. Mostra os totais, o resumo por categoria e por registrante e a tabela detalhada com link para cada chamado.

## Fluxo do chamado

```text
AGUARDANDO_APROVACAO ──recusar──► RECUSADO
        │
        │ síndico aprova: define prioridade e indica o prestador
        ▼
AGUARDANDO_ACEITE ──prestador recusa──► REVISADO (sem prestador)
        │
        │ prestador aceita
        ▼
    REVISADO ──iniciar──► EM_ANDAMENTO ──concluir──► CONCLUIDO
```

Um chamado fica `REVISADO` sem prestador quando a indicação é recusada ou o prestador é removido do condomínio. Nesse estado, os prestadores se candidatam, o síndico escolhe um e ninguém consegue iniciar o atendimento antes disso.

O status `RECUSADO_PELO_PRESTADOR` só existe em chamados antigos.

Para recusar um chamado é preciso informar o motivo. Para concluir, a solução e os materiais usados.

## Orçamentos e despesas

**Orçamentos:** o prestador envia enquanto o chamado está `REVISADO`. Com orçamento pendente, o atendimento não pode ser iniciado. Sem nenhum orçamento, a tela pede confirmação antes de iniciar.

**Despesas:** são lançadas com o chamado `EM_ANDAMENTO` e aprovadas ou rejeitadas (com motivo) pela gestão. A tela pede confirmação ao aprovar despesa sem anexo, ou de serviço terceiro sem NF-e/NFS-e.

**Anexos:** até 5 por despesa, em JPEG, PNG ou PDF, com no máximo 5 MB cada. Foto maior é reduzida; PDF maior é recusado.

**Preenchimento automático**, na seção de mesmo nome do formulário:

- **QR Code da nota:** lido pela câmera ou de uma foto anexada. Preenche o tipo do documento e a chave de 44 dígitos.
- **PaddleOCR:** a foto vai para uma fila da API e é lida pelo [worker](../README.md#worker-paddleocr-no-computador). O resultado preenche apenas os campos vazios. Confira antes de salvar.

Sem câmera ou worker, todos os campos podem ser preenchidos à mão.

## Sessão e conta

- A sessão é um cookie `HttpOnly` criado pela API. O frontend não guarda token nem senha.
- Ao abrir a aplicação, `GET /api/me` restaura a sessão.
- Qualquer resposta `401` encerra a sessão na tela.
- Ao sair ou trocar de usuário, o cache é apagado.
- "Minha conta" permite trocar nome e foto ou apagar a conta. Não aparece para o administrador.
- Não há envio de e-mail: o síndico ou o administrador gera um token, válido por 1 hora, que é usado em "Esqueci a senha".

O `localStorage` guarda somente preferências:

| Chave | Conteúdo |
| :--- | :--- |
| `predial.tema` | `light` ou `dark` |
| `predial.visualizacaoChamados` | `cards` ou `lista` |

## Comunicação com a API

O caminho de uma chamada é: **página → hook (`src/hooks`) → função (`src/api`) → `client.ts`**.

[`src/api/client.ts`](src/api/client.ts):

- acrescenta `/api` e envia o cookie (`same-origin`);
- envia o cabeçalho `X-Predial-Request: 1` em toda escrita;
- transforma a mensagem de erro da API em `ApiError`, exibida com `mensagemDeErro`;
- valida a resposta com o schema Zod informado. Resposta fora do contrato vira erro e é registrada no console.

**Cache** ([`src/query`](src/query/)): os dados valem por 30 segundos. Erros 4xx não são repetidos; falhas de rede e 5xx são tentadas até mais duas vezes. Cada mutação invalida apenas o que mudou.

| Arquivo | Assunto |
| :--- | :--- |
| `api/auth.ts` | Login, cadastro, conta, logout e senha |
| `api/chamados.ts` | Chamados, triagem, candidaturas e atendimento |
| `api/orcamentos.ts` | Orçamentos |
| `api/despesas.ts` | Despesas e anexos |
| `api/ocr.ts` | Leitura de nota |
| `api/relatorios.ts` | Relatório de despesas |
| `api/usuarios.ts` | Usuários, tokens e vínculos |
| `api/condominios.ts` | Condomínios e gestor |
| `api/solicitacoes.ts` | Pedidos de entrada |

**Campo novo no contrato** precisa entrar em [`src/api/schemas.ts`](src/api/schemas.ts). Os tipos de `types.ts` são derivados de lá.

## Interface, tema e responsividade

- **Mobile-first**, sem rolagem horizontal no celular.
- Tabelas com a classe `tabela-responsiva` viram cards abaixo de 640 px; cada célula precisa de `data-label`.
- **Tema claro e escuro:** segue o sistema até a pessoa escolher. As cores são variáveis CSS em `index.css`, usadas pelo Tailwind (`bg-surface`, `text-ink`, `border-line`, `brand-*`). Prefira esses nomes a cores fixas.
- Classes prontas: `.btn-primary`, `.btn-secondary`, `.btn-danger`, `.input`, `.label`, `.card`, `.page-title`, `.card-title`.
- Animações são desligadas para quem pede redução de movimento no sistema.
- Ícones novos são exportados por `components/icones.ts`.

## Testes e qualidade

Os testes ficam em [`qa/frontend/`](../qa/frontend/) e importam o código de `frontend/src`. Eles usam jsdom e não precisam da API no ar. Cobrem permissões, proteção de rotas, tema, fluxo do chamado, formulário de despesa, QR Code e algumas telas.

Antes de enviar uma alteração:

```bash
npm test
npx tsc -b
npm run lint
npm run build
```

Ao criar um teste, formate com a configuração do frontend (`qa/` não tem `.prettierrc`):

```bash
npx prettier --config .prettierrc --write ../qa/frontend/caminho/do/teste.test.tsx
```

O [CI](../.github/workflows/ci.yml) roda lint, testes e build a cada push e pull request.

## Convenções

- Nomes, comentários, mensagens e textos de tela em português.
- Dinheiro sempre em **centavos (inteiro)**: use `formatarMoeda` e `CampoMoeda`.
- Chamada HTTP em `src/api/`, hook em `src/hooks/`, rótulos e formatadores em `helpers.ts`, regra de acesso em `rbac.ts`.
- `localStorage` só para preferências, sempre dentro de `try/catch`.
- Commits no padrão Conventional Commits, em português.

## Deploy

O Render usa `frontend/` como diretório raiz. O build é `npm run build` e a saída fica em `dist/`. Em produção, o frontend e o `/api` precisam responder na **mesma origem HTTPS**, senão o cookie de sessão não funciona.

Em **Events**, confira se o deploy automático começou após a aprovação do GitHub Actions e se a revisão publicada é a do commit aprovado. Depois, abra a demo e confirme que a tela de login carrega.

> A demo acompanha a `main`. Confira o SHA de cada serviço no Render. Mudanças fora da pasta do frontend podem não gerar uma nova publicação do site. Consulte o [manual de operação](../docs/arquitetura/OPERACAO.md).

## Limitações conhecidas

- Chamados antigos em `RECUSADO_PELO_PRESTADOR` não podem ser reatribuídos pela tela de detalhe.
- A tela ainda não filtra chamados por período, local ou prestador, embora a API permita.
- A resposta do relatório de despesas não é validada com Zod.
- Não é possível acrescentar ou remover anexos de uma despesa já salva; os hooks existem, mas não estão ligados à tela.
- O pacote principal do build passa de 500 kB (não há divisão de código por rota).
