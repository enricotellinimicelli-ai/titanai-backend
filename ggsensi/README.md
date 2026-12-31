# GGSENSI

Sensibilidade personalizada para Free Fire e Free Fire MAX: motor matemático determinístico, calibração por testes e assistente GGSENSI AI com Grok (xAI).

## Rodar

Requer Node 22.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Funciona sem nenhuma chave. Sem Grok, o assistente usa regras locais e avisa. Sem Supabase, login e comunidade aparecem como não ativados.

## Ativar o Grok

1. Crie uma chave em https://console.x.ai e defina ali também um limite de gastos.
2. Escolha em https://docs.x.ai/developers/models um modelo com *function calling* e *structured outputs*.
3. Preencha `XAI_API_KEY` e `XAI_MODEL` e reinicie. Trocar de modelo é só trocar a variável.

Prefira um modelo sem raciocínio: os tokens de raciocínio também contam no limite de 1000 e podem cortar a resposta.

### Controles

| Variável | Padrão | Efeito |
| --- | --- | --- |
| `AI_ENABLED` | `true` | `false` desliga a IA |
| `AI_DAILY_LIMIT` | 10 | usos por jogador por dia; falhas não contam |
| `AI_MAX_OUTPUT_TOKENS` | 1000 | por chamada |
| `AI_MONTHLY_BUDGET_USD` | 5 | teto mensal estimado; ao chegar nele, nenhuma chamada sai |
| `AI_TIMEOUT_MS` | 20000 | tempo máximo por chamada |
| `AI_PRICE_INPUT_PER_MTOK`, `AI_PRICE_OUTPUT_PER_MTOK` | tabela em `lib/ai/grokClient.ts` | preços para o orçamento; modelos fora da tabela usam US$ 4/12 |

**Sem Supabase, limite diário e orçamento ficam na memória de cada instância.** Na Vercel podem existir várias instâncias, e elas reiniciam. Antes de abrir ao público, configure o Supabase ou use o limite de gastos da xAI como trava.

## Supabase (login, comunidade e limites duráveis)

1. Crie um projeto e execute `supabase/migrations/0001_init.sql` no SQL Editor.
2. Preencha `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` (secreta).
3. Em Authentication → URL Configuration, adicione `https://SEU-DOMINIO/auth/callback`.
4. Google: crie um cliente OAuth no Google Cloud com o redirecionamento mostrado pelo Supabase e cole ID e segredo em Authentication → Providers.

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
