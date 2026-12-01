<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/d3613b25-7d67-4a91-8846-0f26caf9ee4f

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

---

## Publicar no Cloudflare Workers (versão de teste isolado)

O que foi adicionado (o `server.ts` do Express continua igual, para uso local/AI Studio):

- `worker/index.ts` — o Worker: rotas `/api/health`, `/api/catalog`, `/api/catalog/:codigo` e `/api/chat` (mesmas regras do servidor, incluindo rate limit por IP e proteções de confidencialidade). O resto das URLs entrega o site (pasta `dist`).
- `worker/gemini.ts` — chama o Gemini por `fetch` (sem o SDK do Google, que não precisa ir para o Worker).
- `worker/genai-shim.ts` — substituto mínimo do SDK, ligado pelo `alias` do `wrangler.jsonc`.
- `wrangler.jsonc` — configuração do Worker. **O campo `name` precisa ser igual ao nome do Worker criado no painel da Cloudflare.**
- `worker/worker.test.ts` — testes do Worker (`npm test`).
- `src/domain/perfumeMatcher.ts` — otimização de desempenho (caches e poda segura); os resultados são idênticos (testado contra a versão anterior).

### Passo a passo

1. Primeiro valide localmente: `npm install`, `npm run lint`, `npm test` e `npm run build`. Este pacote ainda não inclui `package-lock.json`; gere-o com `npm install`.
2. Suba estes arquivos somente na branch `cloudflare-worker-test` (a `main` fica intacta).
3. No Worker, em **Settings → Build**: Build command `npm run build` e Deploy command `npx wrangler deploy`.
4. Em **Settings → Variables and Secrets**, crie o **secret** `GEMINI_API_KEY_NEW` com a sua chave do Gemini.
5. Faça o deploy e abra `https://SEU-WORKER.workers.dev/api/health` (deve responder `{"ok":true,...}`) e depois converse com o consultor.
6. No painel do Worker, aba **Metrics/Observability**, confira o **tempo de CPU** e se aparece "Exceeded CPU Time Limits" (erro 1102). O plano grátis permite 10 ms de CPU por requisição.

### Teste local (opcional)

Copie `.dev.vars.example` para `.dev.vars`, coloque a chave e rode `npm run cf:dev`.
Atualização para disparar o deploy de teste na Cloudflare.

<!-- Cloudflare test deployment trigger: 2026-12-01 -->
