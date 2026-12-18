# 🚚 Registro Canhoto — Dodô Transportes Refrigerados

App para transportadora **Dodô Transportes Refrigerados**: registro de **fotos de notas
fiscais e canhotos assinados**, com **preenchimento automático** dos dados lidos da foto
(OCR via Workers AI), tela de **login**, campo de **ocorrência**, **nome do motorista
(sempre o usuário logado)**, **data**, **hora** e **placa do veículo**.

Visual futurista com **tema claro/escuro**, logo da empresa e abertura suave: a logo
surge como uma brisa (partículas finas de vento revelando a logo no centro).

## 100% serviços gratuitos (sem cartão)

Tudo roda no plano **Free** da Cloudflare, que não exige cartão de crédito:

| Serviço | Uso no app | Cota gratuita |
|---|---|---|
| Cloudflare Pages + Functions | Front-end e API | Requests ilimitados no Pages; 100 mil invocações/dia |
| D1 (SQLite) | Usuários, sessões e registros | 5 GB de dados; 5 mi leituras/dia; 100 mil gravações/dia |
| R2 | Fotos (nota fiscal e canhoto) | 10 GB de armazenamento; **sem cobrança de download (egress)**; 1 mi/10 mi operações/mês |
| Workers AI | Leitura automática das fotos | 10 mil "neurons" por dia |

## Onde os registros ficam salvos? e por quanto tempo?

**No próprio app** (nesta stack Cloudflare), não no Google Drive:

- **Dados** (quem, quando, placa, NF, ocorrência) → banco **D1**, com consultas rápidas e
  controle de acesso (motorista vê só os seus; admin vê todos).
- **Fotos** → bucket privado **R2**, servidas apenas para usuários autenticados.

**Retenção:** os registros e fotos ficam salvos **indefinidamente** — não há exclusão
automática. Você pode apagar um registro a qualquer momento pelo botão "Excluir" no painel
(o admin pode apagar qualquer registro; motorista apenas os próprios). Ao apagar um
registro, a referência some da lista; as fotos ficam no R2 até você removê-las do bucket
(pelo painel da Cloudflare, se quiser liberar espaço).

**Relatórios:** a aba "Relatórios" (admin) mostra o mês a mês: total de registros,
canhotos, ocorrências e motoristas. Dá para **exportar CSV** e **gerar um PDF** com a
lista do mês + **uma página por foto de canhoto** registrada.

O Google Drive não serviria como banco de dados: exigiria conta/OAuth externa, sincronização
manual, sem consultas, sem controle de acesso por motorista e sem garantia de que a foto
esteja ligada ao registro. Aqui tudo é integrado, privado e gratuito.

## Usuário principal

O repositório inclui `seed.sql` com o usuário administrador **charles** (senha já definida
no arquivo de seed; a senha nunca fica em texto puro no banco — apenas o hash PBKDF2).
Se você preferir não aplicar o seed, o app oferece a criação do administrador no primeiro
acesso.

## Funcionalidades

- **Primeiro acesso**: o primeiro usuário informa usuário, **nome completo** e **CPF**
  (validado) e a conta criada é a administradora. **Somente o admin** cadastra novos
  usuários e define a função (**Motorista** ou **Ajudante**) na aba "Motoristas".
- **Login** com sessão de 7 dias (senhas com hash PBKDF2).
- **Instalável como aplicativo (PWA)**: no celular aparece "Adicionar à tela de início"
  (iOS) ou o botão "Instalar app" (Android/Chrome/Edge); no computador, o ícone de
  instalação na barra de endereço. Funciona em tela cheia, com ícone próprio.
- **Responsivo**: layout otimizado para PC, notebook, tablet e celular (botões maiores
  no toque, campos sem zoom automático no iOS, tabelas com rolagem).
- **Abertura em brisa**: partículas finas de vento varrem a tela e a logo vai
  aparecendo suavemente no centro (respeita `prefers-reduced-motion` — mostra a logo
  estática).
- **Tema claro/escuro** com botão de alternância (persistido no dispositivo).
- **Painel** com lista de registros, miniaturas das fotos e ocorrências destacadas.
- **Painel do ADM** (aba "Registros", visível só para o administrador): **gráfico** de
  registros por dia (últimos 14 dias) e **feed em tempo real** dos registros efetivados
  (atualiza a cada 5 segundos, destacando os novos). Motorista/Ajudante só acessam a
  aba de registro.
- **Novo registro**: captura pela câmera do celular do **canhoto assinado** (obrigatória
  — sem foto de canhoto, sem registro, validado no servidor) e, opcionalmente, **foto das
  observações escritas** (verso da nota / anotações à mão).
  A placa é digitada (ou lida da foto). **Data e hora são gravadas automaticamente** no
  momento do registro (horário de Brasília), sem possibilidade de alteração.
- **Check de ocorrência**: opção "⚠ Houve ocorrência na entrega?" — ao marcar, abre-se o
  campo de descrição. Ocorrências são contabilizadas no painel de Relatórios.
- **Preenchimento automático pela IA**: ao capturar a foto do canhoto, a IA lê o documento
  e preenche **placa**, **nº da NF** e **ocorrências escritas à mão** (quando legíveis) —
  os campos preenchidos pela IA ficam destacados para conferência.
- **Responsável sempre é o usuário logado** (o nome vem da sessão; o servidor ignora
  qualquer outro valor). Transportadora, expedidor e destinatário não são coletados
  (a transportadora é sempre a Dodô).
- **Relatórios mensais**: todos os usuários veem seus próprios registros (o admin vê
todos); exportação CSV e PDF com fotos de canhoto. Cada registro tem botão
  **📲 Enviar (WhatsApp)** — liberado para todos, o responsável encaminha os dados do
  registro para o contato desejado e o registro recebe o status **✓ Enviado** (contado
  no card "Enviados WhatsApp" do resumo, na coluna do CSV e no PDF). A **exclusão** de
  registros é exclusiva do **administrador** (validado no servidor).
- **Motorista/Ajudante** abrem o app e caem direto na aba "+ Novo canhoto"; o acesso
  deles se limita a **Novo canhoto** e **Relatórios** (dos próprios registros).
- **Admin** cadastra novos motoristas/ajudantes na aba "Motoristas" (com CPF e função).

## Estrutura

```
functions/            API (Cloudflare Pages Functions)
  _middleware.ts      autenticação (Bearer token) nas rotas /api/*
  api/auth/           status, setup, login, me
  api/ocr.ts          leitura automática da foto (Workers AI)
  api/photos.ts       upload/leitura de fotos (R2)
  api/registros.ts    listagem e criação de registros (D1)
  api/users.ts        cadastro de motoristas (admin)
src/                  front-end React (Vite) + tema futurista
public/               logo (claro/escuro) e favicon
schema.sql            tabelas do banco D1
seed.sql              usuário charles (admin)
wrangler.jsonc        bindings (D1, R2, Workers AI)
```

## Setup local

```bash
npm install
npx wrangler d1 execute transportador-db --local --file=schema.sql
npx wrangler d1 execute transportador-db --local --file=seed.sql
npx wrangler pages dev dist     # API + front em http://localhost:8788
# ou com hot-reload: npm run dev (porta 5173) + npm run preview
```

## Publicação na Cloudflare

1. **Banco de dados (D1)**
   ```bash
   npx wrangler d1 create transportador-db
   ```
   Cole o `database_id` retornado em `wrangler.jsonc`.

2. **Bucket de fotos (R2)**
   ```bash
   npx wrangler r2 bucket create transportador-fotos
   ```

3. **Workers AI** — já habilitado pelo binding `"ai"` no `wrangler.jsonc`
   (modelo em `AI_MODEL`).

4. **Esquema + usuário principal (remotos)**
   ```bash
   npx wrangler d1 execute transportador-db --remote --file=schema.sql
   npx wrangler d1 execute transportador-db --remote --file=seed.sql
   ```

5. **Deploy**
   ```bash
   npm run deploy   # build + wrangler pages deploy dist
   ```

> Alternativa pelo painel: crie um projeto Pages conectando este repositório, configure os
> bindings D1/R2/AI em *Settings → Functions*, build `npm run build`, saída `dist`.

## Observações

- A leitura automática usa `@cf/meta/llama-3.2-11b-vision-instruct` (binding `AI`);
  ajuste `AI_MODEL` no `wrangler.jsonc` se trocar de modelo.
- Fotos ficam em bucket **privado** (R2), exibidas só para usuários autenticados.
- Sessões expiram em 7 dias.