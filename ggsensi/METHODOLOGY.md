# Metodologia — algoritmo 1.0.0

O motor é determinístico: `compute(estado)` é uma função pura. Não há números aleatórios, e a IA nunca define um valor.

## Cálculo

```
S(c)   = clamp(base(c) + preferência(c) + correções(c), 0, 200)
S(i,c) = o mesmo, com as correções da arma i
```

| Parcela | Origem | Limite | Quando é ignorada |
| --- | --- | --- | --- |
| base | sensi atual → sensi aprovada → heurística | 0–200 | nunca |
| preferência | escolha do jogador; só na geral | ±4 pontos | preferência automática, base heurística ou já existe teste |
| correções | relatos e sessões | ±8 por ajuste | sem evidência |

Não existe "ajuste de contexto" numérico: nenhuma justificativa verificável foi encontrada para RAM, Hz, FPS, modelo ou película. Nível, estilo, modo, distância e quantidade de dedos também não mudam números; entram em treino, HUD e no contexto da IA.

## Valores iniciais (heurísticos)

- Geral: baixa 100, média 140, alta 175, muito alta 190.
- Automático: puxada curta 175, longa 140, outras 158. Lógica: para o mesmo deslocamento da mira, percurso do dedo e sensibilidade são inversos.
- Demais miras: proporção sobre a geral de 150/175, 130/175, 110/175, 60/175 e 70/175 (guia não oficial, ver SOURCES.md).

## Várias armas

```
S(c) = Σ peso_i · relevância_i,c · S_i,c / Σ peso_i · relevância_i,c
```

- `peso_i` = importância (1–5), dobrada na prioritária, normalizada para somar 1.
- `relevância` por categoria em `data/weapons/index.ts`. A mira escolhida vale 1 e as outras da mesma arma, metade.
- XM8 e M500 têm mira 2x embutida segundo a Garena: sem escolha do jogador, contam na 2x (1) e na geral. Que o jogo aplique a elas a sensibilidade 2x é suposição nossa.
- Só entram armas com evidência naquela mira. Uma arma relatada como boa tem correção zero explícita e segura a média.
- Denominador zero mantém a base. Diferença de 4 pontos ou mais entre armas gera aviso com alternativas.

## Relatos

Cada frase é separada por arma. Primeiro passo: peito +4, devagar +3, pesada +3, pescoço +2, passa da cabeça −4, rápida −3, leve −3, tremendo −2. Rajada, erro de perto ou de longe e "ruim" não têm direção, então o sistema pergunta. Relatos opostos para a mesma arma e mira não alteram nada.

## Calibração

`erro = (abaixo − acima) / válidas`; `dispersão = √((abaixo+acima)/válidas − erro²)`; intervalo de Wilson de 95% para a taxa na cabeça.

| Situação | Decisão |
| --- | --- |
| menos de 8 válidas | não conclui |
| travamento ou atraso relatado | não ajusta |
| sessão comparável ≥ 15 pontos percentuais melhor com outro valor | sugere voltar |
| ≥ 25% abaixo **e** ≥ 25% acima | inconsistente |
| ≥ 40% lateral | não é sensibilidade |
| \|erro\| < 0,2 | mantém |
| outra distância com erro oposto no mesmo valor | conflito |
| terceira inversão seguida | para |
| \|erro\| < 0,4 / < 0,7 / ≥ 0,7 | 2 / 5 / 8 pontos |

O passo cai pela metade, de forma cumulativa, com menos de 18 válidas, melhora em relação à sessão anterior, 60% ou mais na cabeça ou mudança de direção. Mínimo de 1 ponto.

## Fundamentação

Inicial (sem dados) → parcial (algum relato ou sessão) → testada (3 sessões comparáveis e 50 tentativas válidas) → validada (o jogador aprovou).

## Papel da IA (Groq ou Grok)

1. **Relato** (`/api/ai/recalibrate`): a IA converte texto em `{arma, mira, problema}`; o motor calcula.
2. **Conversa** (`/api/ai/chat`): a IA chama `simulate_adjustment`, que executa o motor, e explica o resultado.
3. **Análise** (`/api/ai/analyze`): a IA comenta perfil, armas, histórico, DPI, HUD e treino.

Toda saída passa por Zod. Números que não estão no contexto, no resultado do motor ou na mensagem do jogador bloqueiam o texto. Limite conhecido: um número existente, mas atribuído à mira errada, não é detectado; por isso só o cartão do motor pode ser aplicado.

## Limitações

- A sensibilidade da mira AWM só vale para snipers, e snipers não usam ponto vermelho, 2x ou 4x. É suposição nossa. Um relato com mira incompatível não move nada.
- A Garena não publica a fórmula da sensibilidade.
- Pesos, passos e limites são escolhas de projeto sem validação experimental.
- Erros também vêm de treino, rede, recuo e aparelho.
- O teste de puxada mede o movimento no navegador, não no jogo.

## Validação futura

1. Fixar aparelho, arma, mira e distância; variar uma sensibilidade por vez.
2. Pelo menos 3 blocos de 30 tentativas por valor, em ordem alternada.
3. Comparar taxas com intervalo de confiança, por jogador.
4. Só então revisar passos e pesos, e subir `ALGORITHM_VERSION`.
