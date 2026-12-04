# 🦇 Bat-Sinal do Time Humilde

Web app e **PWA instalável** em tempo real para o grupo **Time Humilde** acender o Bat-Sinal, escolher personagens e avatares, receber notificações **Web Push** no celular (Android e iPhone) e acompanhar o ranking da galera.

## ✨ Visão Geral e Stack

- **Framework:** Next.js 16 (App Router + Proxy/Middleware `src/proxy.ts`), React 19, TypeScript
- **Estilização:** Tailwind CSS v4 (tema noturno Gotham/Bat-Sinal)
- **Banco e Tempo Real:** Supabase PostgreSQL + Supabase Realtime (`signals`, `responses`, `characters`)
- **Notificações Push:** Web Push API com chaves VAPID (`web-push`) e Service Worker (`public/sw.js`)
- **Validação e Testes:** Zod + Vitest

### Integrantes e Personagens Iniciais

O script `supabase/schema.sql` já cria automaticamente os 6 integrantes oficiais e 1 personagem inicial para cada (todos podem criar, editar e trocar de personagem depois, mantendo pelo menos 1 por integrante):

| Integrante | Personagem Inicial | Avatar | Frase de Efeito |
| :--- | :--- | :---: | :--- |
| **Renato** | Renatinho | 😎 | *"Cheguei. Pode começar a humildade."* |
| **Froner** | Hemanzinho | 💪 | *"Eu tenho a força! (de vontade, às vezes)"* |
| **Luca Bortoleto** | Seaman | 🌊 | *"Navegando até aí, se a maré deixar."* |
| **Miguel** | Meu bebezinho | 🍼 | *"Só vou se tiver lanchinho."* |
| **Lucas Crocco** | Chamyto | 🥛 | *"Pequeno no tamanho, gigante na humildade."* |
| **Moreti** | Valentino | 🏍️ | *"Chego em 5... minutos ou voltas."* |

---

## 1. Configurando o Supabase (Banco + Realtime)

1. Acesse [supabase.com](https://supabase.com) e crie um projeto gratuito (ex.: `bat-sinal-time-humilde`, região `South America (São Paulo)`).
2. No menu lateral, abra **SQL Editor** -> **New query**.
3. Copie todo o conteúdo do arquivo [`supabase/schema.sql`](./supabase/schema.sql), cole no editor e clique em **Run**.
   - O script é **100% idempotente** (pode ser rodado mais de uma vez sem quebrar dados existentes).
   - Ele cria as 5 tabelas (`members`, `characters`, `push_subscriptions`, `signals`, `responses`), os índices, as políticas de **Row Level Security (RLS)** (mantendo `push_subscriptions` totalmente bloqueada para acesso direto do navegador), habilita o **Realtime** em `signals`, `responses` e `characters`, cria as funções atômicas `fire_signal` e `delete_character_safe` e insere o seed dos 6 integrantes e personagens iniciais.
4. No menu lateral, vá em **Project Settings -> API** e copie:
   - **Project URL** -> `NEXT_PUBLIC_SUPABASE_URL`
   - **anon / public key** -> `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role / secret key** -> `SUPABASE_SERVICE_ROLE_KEY` (nunca exponha essa chave no front-end)

---

## 2. Gerando as Chaves e Criando o `.env.local`

Na raiz do projeto (`bat-sinal-time-humilde`), instale as dependências e gere as chaves necessárias:

```bash
npm install
```

### Gerar chaves VAPID (Web Push)

```bash
npx web-push generate-vapid-keys
```

Copie os valores gerados de **Public Key** e **Private Key**.

### Gerar `SESSION_SECRET` (64 caracteres hex)

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Criar `.env.local`

Crie um arquivo `.env.local` na raiz do projeto baseado no [`.env.example`](./.env.example):

```env
# Supabase (Project Settings -> API)
NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-anon-key
SUPABASE_SERVICE_ROLE_KEY=sua-service-role-key

# Web Push VAPID (npx web-push generate-vapid-keys)
NEXT_PUBLIC_VAPID_PUBLIC_KEY=sua-vapid-public-key
VAPID_PRIVATE_KEY=sua-vapid-private-key
VAPID_SUBJECT=mailto:gaypopdivertido@gmail.com

# Segurança do Grupo
GROUP_ACCESS_CODE=timehumilde
SESSION_SECRET=cole-aqui-os-64-caracteres-hex-gerados
```

> ⚠️ **Importante:** Nunca faça commit do arquivo `.env.local` no Git nem compartilhe `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PRIVATE_KEY` ou `SESSION_SECRET`. O `.gitignore` já bloqueia `.env*` (mantendo apenas `.env.example`).

---

## 3. Como Levar para o Google AI Studio

Se quiser gerenciar ou publicar o app a partir do **Google AI Studio**:

1. **Importar os arquivos do projeto:**
   - Conecte este repositório do GitHub ao projeto no **Google AI Studio** (Build mode / App workspace) ou envie os arquivos essenciais do projeto (`src/`, `public/`, `supabase/`, `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json`, `.env.example`, `.gitignore`) mantendo a estrutura de pastas intacta.
   - Certifique-se de que `.env.local` **não** seja enviado nos arquivos públicos do workspace.
2. **Configurar as variáveis de ambiente (Secrets / Environment Variables):**
   - No painel de configuração/secrets do ambiente no AI Studio, cadastre exatamente as mesmas 8 variáveis do `.env.example`:
     - `NEXT_PUBLIC_SUPABASE_URL`
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
     - `SUPABASE_SERVICE_ROLE_KEY`
     - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
     - `VAPID_PRIVATE_KEY`
     - `VAPID_SUBJECT` (`mailto:gaypopdivertido@gmail.com`)
     - `GROUP_ACCESS_CODE` (`timehumilde` ou a senha escolhida pelo grupo)
     - `SESSION_SECRET` (chave hex de 64 caracteres)
3. **Executar e publicar:**
   - Utilize os scripts padrão do projeto (`npm install`, `npm run build` e `npm run start`) ou o botão de deploy/publish integrado do ambiente para servir o app em **HTTPS** (obrigatório para o Service Worker e Web Push funcionarem nos celulares).

---

## 4. Deploy Gratuito na Vercel (Recomendado)

A Vercel entrega **HTTPS automático**, requisito obrigatório para Web Push e instalação como PWA.

### Opção A — Via GitHub + Painel da Vercel
1. Suba o projeto para um repositório no GitHub (verifique antes com `git status` que `.env.local` **não** está incluído).
2. Acesse [vercel.com](https://vercel.com) -> **Add New... -> Project** e importe o repositório.
3. Em **Environment Variables**, adicione todas as variáveis do `.env.example` para **Production** e **Preview**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
   - `VAPID_PRIVATE_KEY`
   - `VAPID_SUBJECT` (`mailto:gaypopdivertido@gmail.com`)
   - `GROUP_ACCESS_CODE` (`timehumilde`)
   - `SESSION_SECRET`
4. Clique em **Deploy**.

### Opção B — Via CLI (`npx vercel`)
1. Na raiz do projeto, rode:
   ```bash
   npx vercel
   ```
2. Configure as mesmas variáveis em **Project Settings -> Environment Variables** no painel da Vercel (ou via `npx vercel env add`) e finalize o deploy em produção com:
   ```bash
   npx vercel --prod
   ```

---

## 5. Instalação no Celular (PWA + Notificações Push)

Após publicar o app em HTTPS e entrar com o código do grupo (`timehumilde`), cada integrante escolhe seu nome e ativa o push no celular:

### 📱 Android (Chrome / Edge / Brave)
1. Abra o link do app publicado no navegador.
2. Digite o código do grupo (`timehumilde`) e selecione quem você é.
3. Toque no banner **Instalar App** (ou no menu `⋮` -> **Adicionar à tela inicial** / **Instalar aplicativo**).
4. Abra o app instalado e toque em **Ativar Notificações** -> **Permitir**.
5. Use o botão **Testar Notificação** para confirmar que o push chegou no aparelho.

### 🍎 iPhone / iPad (iOS 16.4+)
> No iOS, a Apple só libera notificações Web Push quando o site está **instalado na Tela de Início** a partir do **Safari**.

1. Abra o link do app no **Safari** (não funciona dentro do navegador do WhatsApp/Instagram ou Chrome no iOS).
2. Toque no botão **Compartilhar** (quadrado com seta para cima na barra inferior).
3. Role e toque em **Adicionar à Tela de Início** -> **Adicionar**.
4. Feche o Safari e **abra o app pelo ícone na Tela de Início**.
5. Entre com o código do grupo, selecione seu integrante e toque em **Ativar Notificações** -> **Permitir**.

---

## 6. Rodando e Validando Localmente

Para rodar em desenvolvimento:

```bash
npm run dev
```

Acesse `http://localhost:3000`.

Comandos de verificação do projeto:

```bash
# Verificação de tipos TypeScript
npm run typecheck

# Linter (ESLint)
npm run lint

# Testes unitários (Vitest)
npm run test

# Build de produção (Next.js)
npm run build
```

> 📝 **Nota para Windows (`exFAT` vs `NTFS`):** Este projeto usa `serverExternalPackages: ['web-push']` em `next.config.ts`. No Windows, o `next build` com Turbopack cria pontos de junção (*junction points*) dentro de `.next/node_modules`, recurso suportado apenas em volumes **NTFS**. Se o projeto estiver em um drive formatado como **exFAT**, mova ou copie o projeto para um diretório NTFS (por exemplo, em `C:\`) para executar `npm run build` localmente (ou faça o build diretamente no Linux / Vercel).
