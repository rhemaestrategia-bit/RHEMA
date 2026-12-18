# Rhema · Plataforma da agência

Painel de gestão da Rhema e app do cliente, com Next.js, Supabase e Vercel.

## O que já funciona (fase 1)

- **Painel da Rhema** (`/painel`):
  - Minha semana: pendências, agenda e avisos.
  - Produção por etapas.
  - Clientes e contratos: marcas ou escolas, grade semanal e geração das tarefas do mês.
  - Agenda.
  - Financeiro: mensalidades, fechamento por demanda da agência parceira e equipe e pagamentos.
  - Catálogo de serviços e configurações (Pix e WhatsApp).
- **Área do editor** (`/editor`): tarefas, pasta do Drive, link do arquivo editado, "Marcar como pronto" e ficha da marca.
- **App do cliente** (`/app`): Início, Agenda e Financeiro, com Pix copia e cola e QR Code já com o valor, e comprovante pelo WhatsApp.
- **Aprovação pelo link** (`/aprovar/...`): Aprovar ou Pedir ajuste, sem login.
- **Acesso do cliente por código**: o link `/acesso/CODIGO` já entra direto.
- **Notificações** no celular e no computador (push) e avisos dentro do app.

## Como colocar no ar

### 1. Banco de dados (Supabase)

1. No projeto do Supabase, abra **SQL Editor → New query**.
2. Cole todo o arquivo `supabase/schema.sql` e clique em **Run**. Pode rodar de novo quando houver atualização: o arquivo não apaga dados.
3. Abra **Authentication → URL Configuration**:
   - **Site URL**: o endereço da Vercel, por exemplo `https://rhema.vercel.app`.
   - **Redirect URLs**: adicione `https://SEU-ENDERECO/auth/callback`.
4. Abra **Project Settings → API** e deixe esta tela aberta. Os valores dela vão no passo 2.

### 2. Hospedagem (Vercel)

1. Clique em **Add New → Project** e importe o repositório `RHEMA`.
2. Em **Environment Variables**, cadastre:

   | Nome | Onde pegar |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase → API → Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → API → `anon` `public` |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase → API → `service_role` (secreta: nunca compartilhe) |
   | `SESSION_SECRET` | Invente uma frase longa qualquer |

3. Clique em **Deploy**.

### 3. Primeiro acesso

1. Abra `https://SEU-ENDERECO/login` e entre com o seu e-mail. **O primeiro e-mail que entra vira o admin.**
2. Em **Configurações**, cadastre a chave Pix, o nome do recebedor e o WhatsApp da Rhema.
3. Em **Catálogo**, cadastre os serviços. Em **Financeiro → Equipe e pagamentos**, convide os editores.
4. Cadastre os clientes. Na ficha de cada um, o botão **"Enviar acesso no WhatsApp"** manda o link de entrada.

O link de acesso que chega por e-mail precisa ser aberto no mesmo navegador em que foi pedido.

## Fluxo de uma peça

1. **Roteiro → Gravação → Edição.** O editor recebe uma notificação quando é atribuído.
2. O editor clica em **Marcar como pronto**. A peça vai para **Revisão interna** e você recebe uma notificação.
3. Você move a peça para **Aprovação do cliente**. O cliente recebe uma notificação, e você também pode mandar o link pelo WhatsApp.
4. O cliente **aprova** (a peça vai para Agendado) ou **pede ajuste** (você e o editor recebem uma notificação).
5. A peça conta para o pagamento do editor no mês em que foi aprovada.

## Próximas etapas

- Pastas automáticas no Drive e agendamento pelo Google Agenda.
- CRM, metas e visão do negócio.
- Métricas das redes e relatórios.
- IA.

Rodar no computador: `npm install`, copie `.env.example` para `.env.local` e preencha os valores, depois `npm run dev`.
