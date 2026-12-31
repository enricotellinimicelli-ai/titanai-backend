# Fontes

Consulta em **31/12/2026**, por busca web. O acesso direto a `docs.x.ai`, `api.x.ai` e `ff.garena.com` estava bloqueado no ambiente de desenvolvimento, então o conteúdo abaixo veio dos resultados da busca, não da leitura completa das páginas.

## 1. Informações de fonte oficial (vistas via busca)

| Informação | Fonte |
| --- | --- |
| Saída estruturada na Responses API: `text.format` com `type: "json_schema"`, `schema`, `strict: true` | https://docs.x.ai/docs/guides/structured-outputs |
| Ferramentas: item `function_call`, resposta com `function_call_output` e o mesmo `call_id` | https://docs.x.ai/docs/guides/function-calling |
| Chat Completions é chamada de "legacy" em relação à Responses API | https://docs.x.ai/developers/model-capabilities/text/comparison |
| Campos `max_output_tokens` e `store` na Responses API | https://docs.x.ai/docs/api-reference |
| 401 = chave ausente ou inválida; 403 = sem permissão ou bloqueio | https://docs.x.ai/docs/key-information/debugging |
| 429 = limite de requisições, com recomendação de espera progressiva | https://docs.x.ai/docs/key-information/consumption-and-rate-limits |
| Preços por 1M de tokens (entrada/saída, prompts < 200k): grok-4.7 US$ 2/6; grok-4.3 US$ 1,25/2,50; grok-4.20-0309 (reasoning e non-reasoning) US$ 1,25/2,50 | https://docs.x.ai/developers/models |

**Não confirmado:** palavras-chave de JSON Schema aceitas, efeito exato de `store: false`, código de erro para falta de créditos, se o modelo sugerido aceita ferramentas e saída estruturada na mesma chamada. As páginas de modelos mostravam versões divergentes; confira a tabela antes de escolher `XAI_MODEL`.

## 2. Informações de terceiros

| Informação | Fonte | Uso |
| --- | --- | --- |
| Moto G55 5G: 6,49″, 2400×1080, 120 Hz | https://www.gsmarena.com/motorola_moto_g55-13278.php, notebookcheck.net | Ficha do aparelho |
| Guia para a escala 0–200: geral 175, ponto vermelho 150, 2x 130, 4x 110, sniper 60, olhadinha 65–80 | Resultado de busca de guias de 2026 (ar-pay.com, talkesport.com e outros; a busca não atribuiu o trecho a uma página específica) | Só as proporções entre miras |
| Vários guias ainda usam 0–100 | sportskeeda.com e outros | Aviso ao jogador |
| Mudanças de armas nas versões OB53 a OB56 (UMP, XM8, M1014, Woodpecker, M1887) | freefiremania.com.br, booyahsensi.online, freefirehub.com | Nenhum número usado; só confirma que as armas continuam no jogo |

## 3. Observado em testes

Nada sobre o comportamento do Free Fire. Só o software foi testado.

## 4. Valores heurísticos do projeto

Pontos de partida, pesos, passos e limites. Lista completa em METHODOLOGY.md.

## 5. Informado pelo jogador

Sensibilidade atual, resultados das sessões, relatos e dados do aparelho.

## Pendências de pesquisa

- Notas de atualização oficiais da Garena: escala, nomes das miras, opções de precisão e catálogo de armas.
- Categoria e tipo de disparo de cada arma, hoje baseados em conhecimento geral.
- Fichas dos demais aparelhos. Os modelos sem ficha aparecem só pelo nome.
