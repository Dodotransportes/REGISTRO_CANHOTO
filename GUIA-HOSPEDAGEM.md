# 📘 Guia de Hospedagem — Registro Canhoto (Dodô Transportes)

Guia passo a passo, **para quem nunca programou**, para colocar o app no ar de graça:

1. **Parte 1** — Enviar os arquivos para o **GitHub** (guarda o código na nuvem)
2. **Parte 2** — Criar o banco de dados e o armazenamento de fotos na **Cloudflare**
3. **Parte 3** — Preparar o banco (criar as tabelas e o usuário administrador)
4. **Parte 4** — Publicar o app (dois caminhos: automático pelo GitHub ou manual)
5. **Parte 5** — Primeiro acesso e instalação do app no celular/computador
6. **Parte 6** — Como atualizar o app depois
7. **Problemas comuns** e limites gratuitos

> ✅ **Custo: R$ 0,00.** Tudo usa os planos gratuitos da Cloudflare (Pages, D1, R2 e
> Workers AI). **Não precisa de cartão de crédito** para nada abaixo.

---

## Antes de começar — o que você precisa

| Item | Onde consegue | Custo |
|---|---|---|
| Um computador com **Node.js** instalado | https://nodejs.org (botão **LTS**) | Grátis |
| Conta no **GitHub** | https://github.com/signup | Grátis |
| Conta na **Cloudflare** | https://dash.cloudflare.com/sign-up | Grátis |

O Node.js é só para os passos que usam o terminal. Se preferir fazer **tudo pelo site**
(navegador), a Parte 4 tem um caminho sem terminal — mas a Parte 2 e a Parte 3 precisam
de um passo no terminal (são só 3 comandos, copiados e colados).

---

## Parte 1 — Enviar os arquivos para o GitHub

### 1.1. Abrir o repositório no site
1. Acesse https://github.com e faça login.
2. Clique no botão **∨ Create** (canto superior direito) → **New repository**.
3. Preencha:
   - **Repository name**: `registro-canhoto`
   - Deixe **Public** ou **Private** (particular também funciona)
   - **NÃO** marque "Add a README file"
4. Clique em **Create repository**.

### 1.2. Enviar os arquivos (pelo site — mais fácil)
1. Na página do repositório vazio, clique no link **"uploading an existing file"**.
2. Abra a pasta do app no seu computador: **`transportador-app`**.
3. **Abra essa pasta e selecione TODO o conteúdo dela** (arquivos `package.json`,
   `index.html`, `schema.sql`, `seed.sql`, `wrangler.jsonc`, `README.md`,
   `GUIA-HOSPEDAGEM.md` e as pastas `functions`, `public`, `src`) e arraste para a
   área do site.
   - ⚠️ **Não envie** as pastas `node_modules`, `dist` e `.wrangler` (se existirem no
     seu computador). Elas são recriadas automaticamente. Se quiser garantir, apague-as
     antes de arrastar.
4. Role até o fim, em **Commit changes**, escreva `primeira versão` e clique no botão
   verde **Commit changes**.

### 1.3. Conferir
A página do repositório deve mostrar as pastas `functions`, `public`, `src` e os arquivos
listados acima. Se aparecer `node_modules`, apague do repositório (clique na pasta →
🗑 Delete) e faça o commit da remoção.

---

## Parte 2 — Criar banco de dados (D1) e armazenamento de fotos (R2) na Cloudflare

### 2.1. Instanciar o "wrangler" (ferramenta da Cloudflare no terminal)
Abra o **Terminal** (no Windows: tecla `Win`, digite `cmd`, Enter) e digite:

```bash
cd caminho/ate/a/pasta/transportador-app
npx wrangler login
```

> Substitua `caminho/ate/a/pasta/transportador-app` pelo endereço da pasta do app.
> Exemplo no Windows: `cd "C:\Users\SEU_USUARIO\Downloads\transportador-app"`.
> Dica: digite `cd ` (com espaço) e **arraste a pasta para dentro da janela do terminal**
> — ele preenche o caminho sozinho.

O comando abre o navegador; clique em **Allow** para autorizar. Volte ao terminal.

### 2.2. Criar o banco de dados (D1)
```bash
npx wrangler d1 create transportador-db
```
O comando mostra algo assim:
```
[[d1_databases]]
binding = "DB"
database_name = "transportador-db"
database_id = "abc123xyz-0000-..."   ← este valor é o que importa
```
**Copie o valor de `database_id`** (a linha inteira depois dos aspas).

### 2.3. Colar o ID no arquivo `wrangler.jsonc`
1. Abra o arquivo `wrangler.jsonc` da pasta do app no Bloco de Notas (ou editor).
2. Procure a linha:
   ```jsonc
   "database_id": "SUBSTITUA_PELO_ID_DO_D1"
   ```
3. Troque `SUBSTITUA_PELO_ID_DO_D1` pelo ID que você copiou (mantendo as aspas).
4. Salve o arquivo.
5. Envie o arquivo atualizado para o GitHub (pelo site: clique em `wrangler.jsonc` →
   lápis ✏️ → cole o novo valor → **Commit changes**). Se ainda não fez a Parte 1,
   faça agora.

### 2.4. Criar o bucket de fotos (R2)
```bash
npx wrangler r2 bucket create transportador-fotos
```
Se aparecer `Successfully created bucket...`, está pronto.

> ℹ️ O R2 tem 10 GB gratuitos — suficiente para milhares de fotos. Se a Cloudflare
> pedir cartão para ativar o R2 na sua conta (política que pode mudar), o restante do
> app continua funcionando; as fotos ficam disponíveis quando o R2 for ativado.

### 2.5. Workers AI (leitura automática das fotos)
**Não precisa criar nada.** A leitura das fotos usa o Workers AI, que já vem ativado na
conta gratuita (10.000 "neurons" por dia — dezenas de leituras diárias). O aplicativo
funciona mesmo sem ele: se a leitura automática falhar, os campos são preenchidos à mão.

---

## Parte 3 — Preparar o banco (tabelas + usuário administrador)

### Opção A — pelo site (sem terminal)
1. Acesse https://dash.cloudflare.com → menu lateral **Workers & Pages** → aba **D1
   Database Console** (ou procure "D1" na busca do painel).
2. Clique no banco **transportador-db**.
3. Aba **Console** (ou "Query"): cole o conteúdo do arquivo `schema.sql` (abra-o no
   Bloco de Notas e copie tudo) e clique em **Execute**.
4. Depois, cole o conteúdo do `seed.sql` e execute de novo.

### Opção B — pelo terminal
```bash
npx wrangler d1 execute transportador-db --remote --file=schema.sql
npx wrangler d1 execute transportador-db --remote --file=seed.sql
```

> O `seed.sql` cria o usuário **charles** com senha **Charles@6969** (já corrigida para
> **Charles Alves, administrador**). Se preferir **não** usar o seed, pule o seed e use
> a criação de conta no primeiro acesso (Parte 5) — ela pede nome completo e CPF.
> ⚠️ Se usar o seed, **troque a senha no primeiro acesso**: no app, clique no botão
> **🔒 Senha** (topo da tela) e informe a senha atual e a nova (mínimo 8 caracteres).
> Como a senha do seed está escrita neste guia/arquivos, trate-a como pública até a troca.

---

## Parte 4 — Publicar o app

### Caminho A (recomendado) — publicação automática pelo GitHub
1. Acesse https://dash.cloudflare.com → menu lateral **Workers & Pages** → botão
   **Create** → aba **Pages** → **Connect to Git** (faça login no GitHub quando
   perguntar e autorize o repositório `registro-canhoto`).
2. Em **Build settings** (configurações de compilação), preencha **exatamente**:
   - **Framework preset**: `None`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
3. Clique em **Save and Deploy**. Aguarde 1–3 minutos.
4. Ao final, a página mostra o endereço do app, no formato:
   `https://registro-canhoto.pages.dev` (o nome pode variar).

#### Ligar banco, fotos e IA ao projeto (só na primeira vez)
Ainda no projeto do Pages:
1. **Settings** → **Functions** (ou **Bindings**).
2. Adicione as três ligações abaixo (uma por vez, botão **Add**):
   | Variable name | Tipo | Valor |
   |---|---|---|
   | `DB` | **D1 database** | `transportador-db` |
   | `PHOTOS` | **R2 bucket** | `transportador-fotos` |
   | `AI` | **Workers AI** | (selecione o binding de IA disponível) |
3. Clique em **Save** e depois em **Retry deployment** (ou aguarde o próximo deploy).

### Caminho B — publicação manual (sem GitHub)
No terminal, dentro da pasta do app:
```bash
npm install
npm run build
npx wrangler pages deploy dist --project-name=registro-canhoto
```
E ligue as bindings como na tabela acima (Settings → Functions → Add).

> O `wrangler.jsonc` da pasta já traz os bindings para o modo de teste local; no
> caminho A/B de publicação, confirme-os também no painel (tabela acima) — é o método
> oficial documentado pela Cloudflare para Pages.

---

## Parte 5 — Primeiro acesso e instalação do app

1. Abra o endereço do app (ex.: `https://registro-canhoto.pages.dev`).
2. **Se aplicou o seed**: entre com `charles` / `Charles@6969`.
   **Se não aplicou**: a tela de primeiro acesso pede usuário, **nome completo**,
   **CPF** e senha (mínimo 8 caracteres) — essa conta é a administradora.
3. **Instalar no celular (Android)**: abra o endereço no Chrome → menu **⋮** →
   **Instalar app** (ou o aviso "Adicionar à tela inicial").
   **iPhone/iPad**: Safari → botão **Compartilhar** → **Adicionar à Tela de Início**.
   **Computador (Chrome/Edge)**: ícone de instalação ⊕ na barra de endereço.
4. O app instala com o nome **Registro Canhoto** e o ícone da logo Dodô.

---

## Parte 6 — Como atualizar o app depois

Qualquer alteração no código:
- **Pelo site do GitHub**: substitua o arquivo alterado no repositório → o Pages
  republica sozinho em ~2 minutos.
- **Pelo terminal**: `npm run build` e depois `npx wrangler pages deploy dist`.

Alterações em `schema.sql` (novas colunas) exigem rodar o SQL correspondente no console
do D1 (Parte 3) — os arquivos trazem instruções de migração em comentário.

---

## Problemas comuns

| Sintoma | Causa provável | Solução |
|---|---|---|
| Tela "Erro ao conectar" | Banco/fotos não ligados ao projeto | refaça o passo "Ligar banco, fotos e IA" (Parte 4) |
| Fotos não abrem | Binding `PHOTOS` ausente ou nome diferente | Settings → Functions → confira `PHOTOS` → `transportador-fotos` |
| "Não foi possível ler a foto automaticamente" | Limite diário de IA atingido ou modelo indisponível | normal; preencha os campos à mão (a leitura é opcional) |
| Build falhou no GitHub | Pasta errada na raiz do repositório | a raiz do repositório deve ser o conteúdo da pasta `transportador-app` |
| Esqueci a senha | — | entre com outro usuário admin e use **🔒 Senha**; se ninguém mais tiver acesso, veja a nota abaixo |

### Nota sobre senhas
Cada usuário troca a própria senha pelo botão **🔒 Senha** no topo do app (senha atual +
nova, mínimo 8 caracteres). Se o único administrador esquecer a senha, é necessário
redefinir pelo banco: no console do D1, apague a linha do usuário em `users`
(`DELETE FROM users WHERE username = 'charles';`) e recrie a conta pelo primeiro acesso
da aplicação (a tela de cadastro reaparece quando não existe nenhum usuário).

---

## Limites gratuitos (resumo oficial)

| Serviço | Limite gratuito |
|---|---|
| Pages (hospedagem) | 500 builds/mês, requisições ilimitadas |
| D1 (banco) | 5 GB, 5 milhões de leituras/dia |
| R2 (fotos) | 10 GB/mês, 1 milhão de operações/mês |
| Workers AI (leitura de fotos) | 10.000 neurons/dia |

Os registros ficam salvos **para sempre** (até você excluí-los pelo app). Backups: o
console do D1 permite exportar ("Dump"), e as fotos ficam no R2 — ambos acessíveis no
painel da Cloudflare a qualquer momento.