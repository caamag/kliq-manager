# kliq manager

Agendamentos online para pequenos e médios estabelecimentos de serviços (barbearias, clínicas de estética, salões…).

- **Cliente final**: abre o link (ou escaneia o QR code) do estabelecimento, escolhe serviço, profissional (ou "Qualquer um"), dia e horário, e baixa o comprovante em PDF.
- **Admin**: o dono cadastra horário de funcionamento, serviços, até 5 profissionais com escala semanal, acompanha a agenda e gera o link/QR code.

## Estrutura

```
kliq-manager/
├── backend/            NestJS + Prisma + PostgreSQL
│   ├── prisma/         schema, migrations e seed de demonstração
│   └── src/
│       ├── auth/           cadastro/login (JWT)
│       ├── establishment/  dados e horário de funcionamento
│       ├── services/       catálogo de serviços
│       ├── professionals/  profissionais (máx. 5) + escala semanal
│       ├── appointments/   agenda do admin + motor de disponibilidade/reserva
│       └── public/         rotas abertas da página de agendamento
├── frontend/           React + TypeScript + Tailwind (Vite, pronto para PWA)
│   └── src/
│       ├── pages/public/   página de agendamento (/b/:slug)
│       ├── pages/admin/    login, cadastro e telas do admin
│       └── components/     sidebar, abertura animada, UI
└── docker-compose.yml  Postgres + API
```

## Rodando localmente (sem Docker)

Só precisa do **Node 20+**. O banco PostgreSQL 16 roda embutido no projeto (pacote `embedded-postgres`), sem instalar nada no Windows.

**1. Instalar as dependências** (só na primeira vez):

```bash
npm run setup
```

**2. Rodar tudo** (banco + API + site):

```bash
npm run dev
```

Na primeira execução ele cria o banco em `backend/.pgdata`, aplica as migrations e cria os dados de exemplo. Depois é só abrir:

- Admin: http://localhost:5173/admin
- Página de agendamento do cliente: http://localhost:5173/b/barbearia-centro

Para parar, aperte `Ctrl+C` no terminal (desliga API e banco juntos).

**Dados de exemplo para os gráficos:** com o `npm run dev` rodando, `npm --prefix backend run seed:history` cria produtos (se não houver) e ~6 meses de atendimentos e vendas passados — sem apagar o que você cadastrou.
**Recomeçar do zero:** com o `npm run dev` parado, apague a pasta `backend/.pgdata` e rode `npm run dev` de novo.
**Só recriar os dados de exemplo:** com o `npm run dev` rodando, execute `npm run seed` em outro terminal.

| Serviço | Endereço |
| --- | --- |
| Site (frontend) | http://localhost:5173 |
| API | http://localhost:3000/api |
| PostgreSQL embutido | `localhost:5433` (usuário/senha `kliq`) |

### Com Docker (opcional, para quem tiver instalado)

```bash
npm run docker:up       # Postgres + API em containers (porta 3000)
```

O `backend/Dockerfile` também é o que as plataformas de deploy (Railway, Render, Fly.io…) usam para publicar a API.

### Conta de exemplo (criada pelo seed)

- Admin: http://localhost:5173/admin — e-mail e senha definidos em `SEED_EMAIL` / `SEED_PASSWORD` no `backend/.env` (padrão `demo@kliq.app` / `kliq1234`)
- Página pública: http://localhost:5173/b/barbearia-centro

## Regras de agendamento

- Horários são oferecidos de 30 em 30 minutos dentro do horário de funcionamento **e** do turno do profissional.
- Um agendamento bloqueia o profissional pela **duração inteira** do serviço (ex.: 1h15 ocupa 09:00–10:15).
- "Qualquer um": o sistema sorteia entre os profissionais livres que executam o serviço.
- Reservas usam lock transacional no Postgres (`pg_advisory_xact_lock`), então dois clientes nunca pegam o mesmo profissional no mesmo horário.
- Datas e horários são tratados no fuso `America/Sao_Paulo`; o cliente pode agendar até 60 dias à frente.
- Cancelar no admin libera o horário na hora.

## Idiomas (PT · EN · ES)

O site inteiro (admin, página de agendamento, cancelamento e PDFs) funciona em português, inglês e espanhol. O seletor **PT · EN · ES** fica no menu lateral do admin, no login/cadastro e no topo da página de agendamento; a escolha fica salva no aparelho. Sem escolha salva, vale o idioma do navegador (português se não for inglês nem espanhol).

- O texto em português é a própria chave: `t('Salvar perfil')` (ou `tr(...)` quando há negrito/elementos no meio). Ver `frontend/src/lib/i18n.tsx`.
- **Texto novo na tela?** Escreva em português com `t('...')` e adicione a linha `'texto': ['inglês', 'espanhol']` em `frontend/src/lib/translations.ts`. Os testes falham se faltar tradução.
- As mensagens de erro da API continuam em português no servidor e são traduzidas no navegador (as conhecidas estão no fim de `translations.ts`).
- Moeda continua em reais (R$) e o fuso em `America/Sao_Paulo`; só a escrita de datas e números muda.

## Deploy: migrações do banco

Na Vercel, o build da API roda `npm run vercel-build` (`backend/scripts/vercel-build.mjs`). No deploy de **produção**, as migrações pendentes são aplicadas no banco **antes** do código novo entrar no ar; se a migração falhar, o build falha e a versão anterior continua publicada. Nos deploys de **preview** (branches e PRs), as migrações são puladas: uma branch não aprovada nunca mexe no banco, e o preview compila mesmo sem `DATABASE_URL`.

- A variável `DATABASE_URL` da API na Vercel precisa estar no ambiente **Production**, disponível no build (padrão da Vercel), e ser a URL **direta** do Neon (sem `-pooler` no host).
- Em *Project Settings → Build and Deployment*, o **Build Command** não pode estar sobrescrito (a Vercel só usa o `vercel-build` quando o campo está no padrão).
- Para aplicar à mão: `cd backend` e `npm run migrate:neon` (usa `backend/.env.neon`).

## Assinatura e pagamentos (Stripe)

O estabelecimento assina o Kliq em **Assinatura** (`/admin/assinatura`): Standard ou Pro, mensal ou anual, com **Pix, cartão de crédito, Apple Pay ou Google Pay**. O valor é calculado no backend (`backend/src/billing/plans.ts`); o navegador só escolhe plano, período e forma de pagamento. O número do cartão é digitado nos campos da Stripe e nunca passa pelo Kliq.

| Forma | Como cobra |
| --- | --- |
| Mensal no cartão / carteira | Assinatura da Stripe: renova sozinha todo mês; dá para cancelar ou retomar a renovação na tela |
| Anual (qualquer forma) | Cobrança única que libera 12 meses (sem parcelamento por enquanto) |
| Pix (mensal ou anual) | QR code + copia e cola; a tela confere sozinha quando o pagamento cai. No mensal, paga-se um Pix novo a cada mês |

O acesso vale até o fim do período pago + `BILLING_GRACE_DAYS` (padrão 3) de tolerância. O bloqueio das telas por plano só liga com `VITE_BILLING_ENFORCED=true` no frontend.

**Configuração**

- `backend/.env`: `STRIPE_SECRET_KEY` (sk_test_… em dev) e `STRIPE_WEBHOOK_SECRET` (whsec_…). Sem a chave secreta, a cobrança fica desligada e o resto do Kliq funciona normalmente.
- `frontend/.env`: `VITE_STRIPE_PUBLISHABLE_KEY` (pk_test_… em dev). Teste e produção nunca se misturam: pk_test com sk_test, pk_live com sk_live.
- Os produtos/preços mensais são criados na Stripe automaticamente na primeira assinatura (lookup key `kliq_<plano>_monthly`).
- **Webhook** (`POST /api/billing/webhook`): em dev, rode `stripe listen --forward-to localhost:3000/api/billing/webhook` e use o `whsec_` que ele mostrar. Em produção, crie o endpoint no painel da Stripe com os eventos `payment_intent.succeeded`, `payment_intent.payment_failed`, `payment_intent.canceled`, `invoice.paid`, `customer.subscription.updated` e `customer.subscription.deleted`. Sem webhook, a tela ainda confirma o pagamento consultando a Stripe, mas as **renovações mensais** só chegam por ele.
- **Apple Pay** só aparece em HTTPS, num domínio registrado em *Settings → Payment methods → Apple Pay* da Stripe (não funciona em `localhost`). O Google Pay aparece no Chrome com um cartão salvo.
- Em modo teste: cartão `4242 4242 4242 4242` (aprovado), `4000 0025 0000 3155` (pede 3D Secure), `4000 0000 0000 9995` (recusado). O Pix de teste tem o link "Simular o pagamento".

## Testes e CI

Os dois apps exigem **no mínimo 80% de cobertura** (linhas, branches, funções e statements); abaixo disso o comando falha.

```bash
npm --prefix backend run test:cov    # Jest + Supertest: testes de integração da API num Postgres real
npm --prefix frontend run test:cov   # Vitest + Testing Library: telas, componentes e libs
```

- **Backend** (`backend/test/`): sobe a API inteira e testa os endpoints contra um banco de verdade. Localmente usa um Postgres embutido temporário na porta 5434 (não toca no banco do `npm run dev`); no CI usa o serviço Postgres do GitHub Actions (`DATABASE_URL_TEST`).
- **Frontend** (`frontend/src/**/*.test.tsx`): renderiza as telas com a API simulada (`src/test/utils.tsx`) e interage como o usuário.

**GitHub Actions** (`.github/workflows/ci.yml`) roda em todo pull request e em todo push na `main`:

1. Backend: build + testes com cobertura (Postgres 16 como serviço)
2. Frontend: testes com cobertura + build (checagem de tipos e PWA)
3. Docker: build da imagem da API (o mesmo `Dockerfile` usado no deploy)

Os relatórios de cobertura e o `dist` do frontend ficam como artefatos da execução por 7 dias.

## Padrão de marca: abertura e entradas

**Abertura (`frontend/src/components/brand/BrandIntro.tsx` + `brand-intro.css`)** — padrão para todos os produtos Kliq:

1. As quatro peças do símbolo se encaixam; o lettering "kli" é desenhado.
2. O "q" aparece flutuando fora da palavra, se aproxima, recua e dispara até encaixar.
3. No encontro: brilho verde, anel, faíscas e "clique!" em cima do "q".
4. O nome do produto sobe embaixo do logotipo; depois, a assinatura.
5. Cortina noite + lima sobe revelando a página (≈3,4 s no total).

```tsx
<BrandIntro product="manager" onReveal={() => setReady(true)} onDone={() => setShowIntro(false)} />
```

Para outro produto basta copiar a pasta `brand/` e trocar `product`. No kliq manager, ela roda ao entrar no admin (uma vez por sessão do navegador).

**Entradas de página (`index.css`)** — fade + subida curta, em sequência:

- `page-enter is-ready` no container: cada bloco da página entra um depois do outro (o admin usa isso em toda troca de tela).
- `stagger` em listas/grades de cards; `--stagger-base` atrasa o início.
- `enter-down` (cabeçalhos), `enter-right` (painéis laterais), `nav-enter` (itens da sidebar).

Assim como no site da Kliq, abertura e entradas continuam ativas com "reduzir movimento" ligado no sistema: são curtas e rodam uma vez só, sem loops.

## PWA

O `vite-plugin-pwa` já gera manifest e service worker no `npm --prefix frontend run build` (em dev fica desligado). Para instalar como app, basta servir o build em HTTPS no deploy.

## API (resumo)

| Método | Rota | Auth |
| --- | --- | --- |
| POST | `/api/auth/register`, `/api/auth/login` | — |
| GET/PATCH | `/api/establishment` | JWT |
| PUT | `/api/establishment/hours` | JWT |
| GET/POST/PUT/DELETE | `/api/services` | JWT |
| GET/POST/PUT/DELETE | `/api/professionals` | JWT |
| GET/POST/PUT/DELETE | `/api/products` · `POST /api/products/:id/sales` · `POST /api/products/:id/restock` · `GET /api/products/sales` · `DELETE /api/products/sales/:id` | JWT |
| GET | `/api/reports?months=1..6` | JWT |
| GET | `/api/billing/status` · POST `/api/billing/checkout` · POST `/api/billing/payments/:id/sync` · POST `/api/billing/auto-renew/cancel` e `/resume` | JWT |
| POST | `/api/billing/webhook` (assinatura `stripe-signature`) | — |
| GET/POST | `/api/appointments` · `PATCH /api/appointments/:id/cancel` · `GET /api/appointments/slots` | JWT |
| GET | `/api/public/:slug` · `/api/public/:slug/slots` | — |
| POST | `/api/public/:slug/appointments` | — |
