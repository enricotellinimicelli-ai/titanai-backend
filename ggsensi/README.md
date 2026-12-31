# GGSENSI

Sensibilidade personalizada para Free Fire e Free Fire MAX: motor matemático determinístico, calibração por testes e assistente GGSENSI AI com IA (Groq ou Grok, da xAI).

## Rodar

Requer Node 22.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Funciona sem nenhuma chave. Sem IA, o assistente usa regras locais e avisa. Sem Supabase, login e comunidade aparecem como não ativados.

## Ativar a IA

Use **um** dos provedores. Com as duas chaves preenchidas, `AI_PROVIDER` (`groq` ou `xai`) decide.

### Groq (tem plano gratuito)

1. Crie uma chave em https://console.groq.com/keys.
2. Preencha `GROQ_API_KEY` e reinicie. O modelo padrão é `openai/gpt-oss-120b`.
3. Opcional: ative *Zero Data Retention* em https://console.groq.com/settings/data-controls.

Limite medido na conta de teste em 31/12/2026: **100 chamadas por dia e 8.000 tokens por minuto para o site inteiro**, não por jogador. Um relato no chat usa 2 chamadas; leitura de relato e análise usam 1. São cerca de 50 a 100 usos por dia; depois disso entram as regras locais. Com muitos jogadores, baixe `AI_DAILY_LIMIT`.

### Grok (xAI, pago)

1. Crie uma chave em https://console.x.ai e defina ali também um limite de gastos.
2. Escolha em https://docs.grok.com/developers/models (novo endereço de docs.x.ai) um modelo com *function calling* e *structured outputs*.
3. Preencha `XAI_API_KEY` e `XAI_MODEL` e reinicie. Trocar de modelo é só trocar a variável.

Sugestão de custo-benefício: `grok-4.20-0309-non-reasoning` (US$ 1,25 de entrada e 2,50 de saída por 1M de tokens em 31/12/2026). `AI_MAX_OUTPUT_TOKENS` **não** limita tokens de raciocínio, então modelos com raciocínio custam mais e variam. No `grok-4.3`, use `XAI_REASONING_EFFORT=none`.

### Controles

| Variável | Padrão | Efeito |
| --- | --- | --- |
| `AI_ENABLED` | `true` | `false` desliga a IA |
| `AI_DAILY_LIMIT` | 10 | usos por jogador por dia; falhas não contam |
| `AI_MAX_OUTPUT_TOKENS` | 1000 | por chamada |
| `AI_MONTHLY_BUDGET_USD` | 5 | teto mensal; usa o custo informado pela API. Com modelo de raciocínio, a última chamada pode passar um pouco |
| `AI_TIMEOUT_MS` | 20000 | tempo máximo por chamada |
| `AI_PRICE_INPUT_PER_MTOK`, `AI_PRICE_OUTPUT_PER_MTOK` | tabela em `lib/ai/grokClient.ts` | preços para o orçamento; modelos fora da tabela usam US$ 4/12 |

**Sem Supabase, limite diário e orçamento ficam na memória de cada instância.** Na Vercel podem existir várias instâncias, e elas reiniciam. Antes de abrir ao público, configure o Supabase ou use o limite de gastos da xAI como trava.

## Supabase (login, comunidade e limites duráveis)

1. Crie um projeto e execute `supabase/migrations/0001_init.sql` e depois `0002_moderation.sql` no SQL Editor.
2. Preencha `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` (secreta).
3. Em Authentication → URL Configuration, adicione `https://SEU-DOMINIO/auth/callback`.
4. Google: crie um cliente OAuth no Google Cloud com o redirecionamento mostrado pelo Supabase e cole ID e segredo em Authentication → Providers.

   Depois defina `NEXT_PUBLIC_GOOGLE_LOGIN=1`: sem isso o botão não aparece.
5. O link por e-mail exige um servidor SMTP próprio no Supabase; depois de configurá-lo, defina `NEXT_PUBLIC_EMAIL_LOGIN=1`.
6. Para moderar, entre no site uma vez e rode no SQL Editor: `insert into public.moderators (id) select id from auth.users where email = 'SEU-EMAIL';`. A fila aparece em Comunidade.

## Vercel

1. Importe o repositório e defina **Root Directory** como `ggsensi`.
2. Cadastre as variáveis de `.env.example`. Gere `APP_SECRET` com `openssl rand -hex 32`.
3. Publique. `NEXT_PUBLIC_APP_URL` deve ser o domínio final.

## Verificar

```bash
npm run typecheck && npm run lint && npm test
npm run build && npm run test:e2e
```

## Estrutura

- `lib/engine` motor · `lib/ai` Grok e regras locais · `lib/limits` cotas e orçamento
- `lib/storage` dados no aparelho · `data` armas e aparelhos · `locales` traduções
- `app/api` rotas do servidor · `supabase/migrations` banco

Para atualizar armas, edite `data/weapons/index.ts`; aparelhos, `data/devices/index.ts` (só preencha `spec` com fonte). Mudou uma regra do motor? Suba `ALGORITHM_VERSION` e atualize METHODOLOGY.md. Mudou um prompt? Suba `PROMPT_VERSION`.

## Escolhas técnicas

- **Sem Motion, Recharts e React Hook Form:** CSS, SVG e Zod cobrem o necessário com menos JavaScript no celular.
- **Cliente xAI próprio com `fetch`:** uma única rota HTTP; evita um SDK só para isso.
