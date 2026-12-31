# Progresso — 31/12/2026

## Pronto

Gerador em 7 etapas, motor 1.0.0, modos individual e combinado, relato em linguagem natural, calibração progressiva, teste de puxada, histórico (comparar, importar, exportar, gráficos), compartilhamento (texto, PNG, QR, link), HUD, performance, detecção do aparelho, menu lateral, GGSENSI AI (Groq ou Grok, e regras locais), login, comunidade, ranking, PWA offline, pt-BR/en/es.

## Testes executados

| Conjunto | Resultado |
| --- | --- |
| `npm run typecheck`, `npm run lint` | sem erros |
| Vitest: motor, traduções, rotas de IA, banco | 74 de 74 |
| Playwright (Chromium): cenários, 18 rotas em 320, 412, 768 e 1366 px, offline | 23 de 23 |
| Lighthouse local, celular simulado | desempenho 84–90, acessibilidade 100, boas práticas 100, SEO 100 |

- **Groq real** (`openai/gpt-oss-120b`): chat, leitura de relato e análise funcionaram, de 0,3 a 1 s por resposta.
- **Publicado** em https://ggsensi.vercel.app em 31/12/2026: as páginas principais responderam 200 e o Chromium abriu início, gerador e assistente sem erros; a IA (Groq) foi ativada depois e testada no ar. O envio é feito pela CLI, sem ligação automática com o GitHub.
- As rotas de IA também foram testadas contra um servidor simulado no formato da Responses API.
- O banco foi testado com a migração real em Postgres (PGlite), com papéis do Supabase simulados.

## Não testado

- Chamada real à xAI (sem chave).
- Projeto Supabase real: login Google, link por e-mail, telas da comunidade com dados.
- Safari iOS, Samsung Internet, Firefox e Edge; aparelhos físicos.

## Pendências

1. **LCP de 3,2 a 4,1 s** na simulação de celular lento; a meta é 2,5 s. INP não foi medido.
2. Testar com uma chave real da xAI.
3. Confirmar com a Garena a escala, os nomes de menus e a PARAFAL.
4. Preencher fichas dos aparelhos; só o Moto G55 5G tem especificação com fonte.
5. Validação experimental dos pesos e passos (METHODOLOGY.md).
6. A CSP usa `'unsafe-inline'` em scripts, exigência das páginas estáticas do Next sem nonce.
7. Moderação: 5 denúncias ocultam a publicação; reverter exige acesso ao banco.
