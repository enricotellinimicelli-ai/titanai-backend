# Fontes

Consulta em **31/12/2026**. As páginas da seção 1 foram lidas diretamente; as da seção 2 vieram de resultados de busca.

## 1. Informações oficialmente verificadas

**xAI** (`docs.x.ai` redireciona para `docs.grok.com`)

| Informação | Página em https://docs.grok.com/developers |
| --- | --- |
| Preços por 1M de tokens, prompts < 200k: grok-4.7, 4.6 e 4.5 US$ 2/6; grok-4.3 e grok-4.20-0309 US$ 1,25/2,50 | /models |
| grok-4.20-0309-non-reasoning e grok-4.3 aceitam function calling e structured outputs | /models/grok-4.20-0309-non-reasoning, /models/grok-4.3 |
| Structured outputs podem ser combinados com ferramentas; palavras-chave de JSON Schema aceitas | /model-capabilities/text/structured-outputs |
| `function_call` e `function_call_output` com o mesmo `call_id` | /tools/function-calling |
| `max_output_tokens` não vale para raciocínio nem chamadas de função; `store` controla o armazenamento; `cost_in_usd_ticks` (10¹⁰ = US$ 1) | /rest-api-reference/inference/responses |
| Só o grok-4.3 aceita raciocínio `none` | /model-capabilities/text/reasoning |
| Chat Completions é "legacy" | /model-capabilities/text/comparison |
| Códigos 400, 401, 403, 404, 422, 429 | /debugging |

Verificado em chamada real: `api.grok.com` e `api.x.ai` respondem em `/v1/responses`, e uma chave errada recebe HTTP 400. **Não documentado:** a resposta para falta de créditos; o código a reconhece pelo texto do erro.

**Groq**

| Informação | Fonte |
| --- | --- |
| 10 chamadas/min, 100/dia, 8 mil tokens/min, 200 mil/dia para gpt-oss-120b | https://console.groq.com/docs/rate-limits; 100/dia e 8 mil/min confirmados nos cabeçalhos da API |
| JSON estruturado não funciona junto com ferramentas | https://console.groq.com/docs/structured-outputs; confirmado com erro 400 real |
| Conteúdo não é guardado por padrão; pode ficar até 30 dias por falha ou suspeita de abuso | https://console.groq.com/docs/your-data |

**Aparelhos**

| Informação | Fonte |
| --- | --- |
| Nome comercial a partir do código do modelo (13.445 códigos, lista de 30/12/2026) | https://storage.googleapis.com/play_public/supported_devices.csv, do Google. Atualize com `npm run devices` |
| Memória informada pelo navegador é arredondada e tem limites | https://developer.mozilla.org/docs/Web/API/Navigator/deviceMemory (via busca) |
| Tamanho em pontos e polegadas dos iPhones | https://useyourloaf.com/blog/iphone-17-screen-sizes/ (terceiro, via busca) |

| Polegadas de 29 modelos além do Moto G55 | Link de cada um em `data/devices/index.ts`; lidas em trechos de busca, sem abrir as páginas |

A lista do Google não traz polegadas. Sem ficha conferida, o jogador mede a tela com um cartão (85,60 × 53,98 mm, ISO/IEC 7810).

**Garena** (https://ff.garena.com/en/weapons/)

- Nome e categoria de 25 das 26 armas do catálogo. A **PARAFAL não foi encontrada**: a lista de fuzis mostra só os 12 primeiros.
- XM8 e M500 vêm com mira 2x. FAMAS dispara 3 tiros por vez. M500 é de longa distância; Desert Eagle funciona também de longe.
- O site não informa a escala de sensibilidade nem a fórmula.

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

- Escala 0–200 (o dono do projeto confirmou no jogo em 31/12/2026; falta fonte da Garena), nomes das miras e opções de precisão em fonte oficial da Garena.
- PARAFAL e o tipo de disparo das armas que a Garena não descreve.
- Fichas dos demais aparelhos. Os modelos sem ficha aparecem só pelo nome.
