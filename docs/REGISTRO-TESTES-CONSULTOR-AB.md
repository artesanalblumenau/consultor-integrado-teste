# Registro de testes — Consultor Olfativo AB

Este arquivo mantém o histórico dos testes executados no Worker de integração. Registrar data, branch/versão, comando, resultado observado e pendências. Não marcar testes como aprovados sem evidência.

## Execução 2026-12-01 — Espião da cadeia de modelos

- Data/hora informada no registro: 01/12/2026, aproximadamente 01:48 (horário exibido na captura do PowerShell).
- Ambiente: antigo Worker de teste, que virou o site oficial em 18/12/2026: `https://catalogo.artesanalblumenau.workers.dev` (desde 28/12/2026 também `https://www.artesanalblumenau.com.br`)
- Branch: `consultor-integrado-teste`
- Versão ativa mostrada pelo Cloudflare antes da execução: `3d99e803` (deploy Ready).
- Script: `espiao-cadeia.mjs` (cópia local do Espião; executado com URL do Worker).
- Resultado final exibido: `scenarios: 11`, `failed: 3`.

### Resultado observado

| Cenário | HTTP | Modelo | Resultado do teste |
|---|---:|---|---|
| health | 200 | — | OK |
| normal | 200 | gemini-3.5-flash-lite | OK |
| primario-fora | 200 | gemini-3.5-flash-lite | OK |
| primario-504 | 200 | gemini-3.5-flash-lite | OK |
| primario-429-minuto | 200 | gemini-3.5-flash-lite | OK |
| primario-429-diario | 200 | gemini-3.5-flash-lite | OK |
| primario-modelo-inexistente | 200 | gemini-3.5-flash-lite | OK |
| primario-sem-permissao | 200 | gemini-3.5-flash-lite | OK |
| google-fora | 503 | — | FALHOU: não houve fallback bem-sucedido para o Workers AI |
| google-timeout | 504 | — | FALHOU: não houve fallback bem-sucedido para o Workers AI |
| tudo-fora | 503 | — | Resposta de indisponibilidade esperada quando todos os provedores falham |
| gemma-alucina | 503 | — | FALHOU: o cenário não chegou a retornar a resposta segura com orientação para WhatsApp |

### Leitura do resultado

- Os cenários de falha isolada do modelo primário foram atendidos pelo Gemini secundário.
- Nesta execução, o Espião não recebeu 429 por excesso de mensagens.
- A cadeia ainda não demonstrou fallback funcional para Workers AI quando o Google fica indisponível.
- O cenário `tudo-fora` retornou 503, comportamento esperado para indisponibilidade total.
- O cenário `gemma-alucina` também retornou 503, portanto a proteção de resposta/catálogo do Gemma ainda não foi validada.

### Próximas verificações

1. Investigar por que a cadeia não chega ao Workers AI nos cenários `google-fora` e `google-timeout`.
2. Corrigir e repetir `gemma-alucina`, verificando a resposta segura e a chamada para WhatsApp.
3. Reexecutar o Espião e acrescentar testes reais de duas sessões de navegador independentes em paralelo.
4. Manter produção intocada; repetir somente no Worker de teste.

### Evidência

Resultado transcrito da captura de tela do PowerShell enviada na conversa em 01/12/2026. O resumo do script informou `failed: 3`. A captura não exibe o corpo completo das respostas nem os logs internos do Worker; esses detalhes permanecem pendentes de diagnóstico.

## Correção identificada — pedido natural de recomendação (01/12/2026)

- Evidência: captura do chat de teste com a mensagem do cliente "gostaria de perfume masculino doce".
- Comportamento observado: o AB respondeu genericamente que separou três opções, mas não exibiu os produtos.
- Causa identificada no código: `isRecommendationRequest()` reconhecia "quero perfume", "procuro perfume" e "gostaria de encontrar perfume", mas não reconhecia a formulação comum "gostaria de perfume". Assim, o fluxo determinístico que seleciona produtos disponíveis do catálogo não era acionado.
- Correção enviada para a branch `consultor-integrado-teste`: ampliar o reconhecimento para "gostaria de [um] perfume" e "gostaria de encontrar [um] perfume".
- Testes automatizados acrescentados: `gostaria de perfume masculino doce` e `gostaria de um perfume masculino doce` devem ser reconhecidos como pedidos de recomendação.
- Commits: `2a3d890` (regra) e `4328768` (testes).
- Status: código atualizado no GitHub; aguardando build/deploy e validação visual no Worker. Não marcar como aprovado até confirmar que os cards/opções aparecem no chat.
