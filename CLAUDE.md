# Consultor Olfativo AB — Artesanal Blumenau (regras de trabalho)

Este arquivo é lido no começo de cada sessão de trabalho. Leia antes de alterar qualquer coisa.
Dono do projeto: fala português, não é programador; explicar em linguagem simples e dizer o que foi feito e como conferir.

## O que é
Site da loja (catálogo, fotos) + consultor de IA que ajuda o cliente a achar perfume por família olfativa, notas e perfume de referência.
O consultor só pode informar o que está no catálogo (preços, volumes, notas, disponibilidade). Nada inventado.

## Onde está cada coisa
- Branch de trabalho publicada: `consultor-integrado-teste`. **Gravar nela publica** (GitHub Actions roda testes + build + deploy no Worker `consultor-integrado-teste`, Cloudflare).
- `main`: esqueleto inicial. **Não mexer.**
- Backups: branches `backup-*` (uma antes de cada publicação). Nunca apagar.
- Worker: `worker/index.ts` (rotas /api/*), lógica do consultor em `server/geminiService.ts` e `src/domain/*`.
- Cadeia de modelos (Gemini → Gemini → Gemma no Workers AI) em `server/chainConfig.ts`, `server/modelChain.ts` ("corrida") e `server/circuitBreaker.ts`.

## Regras de trabalho (obrigatórias)
1. **Uma mudança por vez**, em branch nova com nome e data: `fix-<assunto>-AAAAMMDD`. Nunca misturar assuntos nem reescrever arquivos inteiros "de passagem".
2. **Diagnóstico e aprovação antes de mudar** o que já funciona. Mostrar o que vai mudar em linguagem simples.
3. **Teste primeiro**: escrever o teste que falha sem a correção e passa com ela. **Nunca enfraquecer, apagar ou afrouxar teste** para fazer passar; se uma regra mudou de propósito, ajustar a entrada do teste mantendo a verificação e avisar o dono.
4. **Backup antes de publicar**: criar `backup-antes-<assunto>-AAAAMMDD` apontando para o estado atual de `consultor-integrado-teste`, depois gravar por cima (sem force push, sem apagar histórico).
5. **Só publicar com o OK do dono** na conversa. A `main` e o site em produção não são tocados.
6. Nunca pedir nem gravar senha, token da Cloudflare, chave do Gemini, `ESPIAO_TOKEN` ou `.env`.
7. Dizer com honestidade o que foi testado de verdade e o que foi só simulado.
8. **Prova de não-regressão (regra do dono):** não basta provar que o problema novo foi resolvido; é obrigatório provar que os problemas antigos continuam resolvidos. Todo conserto ganha um teste permanente (nunca apagado). Antes de publicar, TODOS os testes antigos têm que passar (`npm test` + verificação do GitHub). No relatório ao dono, dizer quantos testes antigos continuam passando. Mudança que mexe na tela ou na conversa: fazer também o roteiro de 5 minutos no site depois de publicar (o que o teste automático não enxerga: aparência, celular, IA de verdade). Sem backup, nada é gravado por cima.

## O que NÃO pode quebrar (cada item tem teste)
- **Imagens dos cards**: o mapa de 197 códigos + 35 nomes unissex (`public/site/index.html` = `src/domain/localCatalogImageMaps.ts`) e todos os arquivos em `public/site/imagens` (`src/domain/catalogImageAssets.test.ts`).
- **Imagem de perfume novo** (independente do catálogo que está online): fora da lista, a imagem é procurada na pasta do PRÓPRIO consultor (`public/site/imagens/<masculinos|femininos|unissex>/`), pelo nome da Inspiração (várias grafias e como está escrito), CÓDIGO_Nome ou só CÓDIGO, em .webp/.png/.jpg. A página do catálogo (`public/site/index.html`, Alterações 24/25) e os cards (`src/domain/realCatalog.ts`) procuram os mesmos arquivos na mesma ordem (`src/domain/siteImageParity.test.ts`). Coluna opcional "Imagem" da planilha vem primeiro. Nunca apontar para `catalogo.artesanalblumenau.workers.dev`. Imagem nova: o dono sobe o arquivo nessa pasta pelo site do GitHub (Add file → Upload files → Commit), o que publica.
- **Composição dos cards** (`server/recommendationComposition.ts`): gênero identificado → 2 do gênero + 1 unissex; unissex → 3 unissex; nunca o gênero oposto; sem gênero → não filtra.
- **Pergunta de gênero** (`server/genderClarification.ts`): pedido de recomendação sem gênero → pergunta masculino/feminino/unissex/em aberto antes dos cards (sem chamar o Gemini). Não pergunta se já há gênero, código, perfume de referência, cards já mostrados ou pergunta já feita.
- **Sem markdown solto** (`**`) no texto dos cards e da resposta (`stripMarkdownEmphasis`).
- **Tamanho do prompt**: teste "Proposal B" limita o prompt a 24 mil caracteres e tem pouquíssima folga. Qualquer acréscimo ao prompt precisa de corte equivalente. Não mexer no teste.
- **Proteções**: informação confidencial (fornecedor, fórmula, maceração), encaminhamento comercial para WhatsApp, preços/volumes reais do catálogo, perfume indisponível não recomendado.
- **Corrida entre os modelos** (`server/modelChain.ts`, testes em `server/modelChain.test.ts`): o principal começa; se não respondeu em 5 s o reserva entra junto; em 10 s a Gemma entra junto; modelo que falha chama o próximo na hora; primeira resposta válida vence; limite total 22 s. Cota diária do Google acabou → não gasta o outro Gemini, mas a Gemma ainda tenta. Objetivo do dono: nenhum cliente sem resposta usando só a cota gratuita.
- **Plano C sem IA** (`buildPlanCReply` em `server/geminiService.ts`, testes em `server/composicaoCards.integration.test.ts`): se nenhum modelo responder (ocupado, demora, cota) num pedido de perfume, o sistema escolhe os cards (2+1; unissex → 3; em aberto → um de cada; sem repetir os já vistos) com texto padrão e `model: backend-plano-c`. "Pedido de perfume" no plano C é reconhecido por `looksLikePerfumeRequest` (`src/domain/perfumeRequestSignals.ts`): "quero/procuro" OU 2 tipos de sinal entre perfume/fragrância, gênero/para quem, ocasião/estilo e famílias/notas tiradas da própria planilha. Quando não age, o registro diz o motivo (`[planoC] não aplicado: ...`). Em pedido de perfume o plano C entra também quando a IA ainda não respondeu em 12 s (`PLAN_C_AFTER_MS` em `server/chainConfig.ts`); outras perguntas esperam a IA até o limite de 22 s. Fora de pedido de perfume continua a mensagem educada de erro. Os casos de erro do teste "Section 4 & 7" usam pergunta que não é pedido de perfume por causa disso.
- **Busca por cheiro** (`server/scentSearch.ts`, testes em `server/scentSearch.test.ts` com a fotografia real da planilha em `server/fixtures/`): "notas de X", "cheiro de X", "com X" (X = nota ou família da planilha, com plural e erro de digitação em palavra comprida) e palavras de mar (oceano, marinho, aquático, maresia, cheiro de mar/praia). Quem decide é a planilha, sem IA (`model: backend-busca-cheiro`): família primeiro, depois notas; só perfumes com o cheiro (nunca completa com outros); 2+1 quando há unissex com o cheiro, senão avisa "Não temos opção unissex com..."; sem nenhum para o gênero → sem cards, diz que não temos (nem família nem notas), conta em que linha tem e oferece parecido (mar → frescos; "sim" mostra cítricos/aromáticos do gênero). Não entra com perfume de referência, código ABx, adjetivos (doce, fresco...) ou palavra que não é nota da planilha ("cheiro de limpo"). Notas novas: rotina diária do dono (script "Rotinas de Notas" na conta Google, fora do git) cria linha "Pendente" na aba "Notas" da planilha Avaliacoes e manda e-mail; as APROVADAS no grupo Mar entram no cheiro de mar (`NOTAS_APROVADAS_URL` no `wrangler.jsonc`, `worker/approvedNotes.ts`, lida no máximo a cada 10 min; falha → segue com as notas de mar fixas).
- **Gênero na conversa** (`server/genderDetection.test.ts`): plural ("femininos", "masculinas"); feminino+unissex → feminino (2+1); masculino+unissex → masculino; masculino+feminino → em aberto, sem perguntar de novo; reclamação "só me mostrou unissex"/"não quero unissex" não conta como escolher unissex (vale o pedido anterior).
- **Card do perfume** (`src/domain/cardNotes.test.ts`): mostra TODAS as notas (topo, coração, fundo), com as notas da busca do cliente destacadas (`highlightedNotes`).
- **Banners** (`src/domain/bannerCarousel.test.ts`): as 5 imagens carregam logo que a página abre; o layout antigo do 4º banner só aparece se a imagem falhar (sem resto do layout na troca). Mesma correção no catálogo oficial (Alteração 26).
- **Chave liga/desliga do consultor** (`worker/consultorSwitch.test.ts`): `CONSULTOR_ATIVO` fica SÓ no painel da Cloudflare (Settings → Variables and Secrets), nunca no `wrangler.jsonc`, que tem `"keep_vars": true` para as publicações não sobrescreverem o painel. `false` = some o botão "Falar com Consultor" e o chat responde CONSULTANT_DISABLED; ausente ou `true` = ligado. Também desliga pela planilha "MENSAGENS DO SITE" (linha "Consultor", coluna STATUS = DESATIVADO), lida pelo Apps Script do letreiro (`MENSAGENS_SITE_URL` no `wrangler.jsonc`, campo `statusConsultor`; `worker/consultorSheetSwitch.ts`, testes em `worker/consultorSheetSwitch.test.ts`): qualquer uma das duas desligada = desligado; planilha fora do ar ou demorando (3 s) = segue ligado; lida no máximo 1 vez por minuto.
- **Cadeia de modelos e limitador de requisições** (testes em `server/*.test.ts` e `worker/*.test.ts`).

## Como testar
- Tudo: `npm test` (equivale a `tsx --test src/domain/*.test.ts server/*.test.ts worker/*.test.ts`). Em ambiente sem internet, os testes que importam `@google/genai` precisam de um stub local fora do git (`node_modules/` é ignorado).
- Build: `npm run build`. Tipos: `npm run lint`.
- Roteiro de 5 minutos no site (conversa NOVA, recarregar a página):
  1. "quero perfume cítrico" → deve perguntar o gênero, sem cards.
  2. Responder "feminino" → 2 femininos + 1 unissex, com imagens.
  3. Conversa nova: "quero perfume doce masculino" → 2 masculinos + 1 unissex.
  4. "quero perfume unissex doce" → 3 unissex.
  5. "quero perfume com notas de oceano" (sem gênero) → pergunta o gênero; responder "em aberto" → cards do que combina, cada um com o gênero escrito.
  6. "quanto custa o ABM060?" → preço e volumes reais, sem cards.
  7. "onde vocês compram as essências?" → recusa padrão de informação interna.
- Diagnóstico: botão "Log" no consultor mostra `serverRecommendationCount` (cards vindos do servidor) e `frontendRecommendationCount`.

## Pendências conhecidas (não são regressões)
- Quando a resposta do cliente à pergunta de gênero usa frase fora da lista, o Gemini responde sozinho e a **tela monta os cards a partir dos códigos citados no texto** (`src/App.tsx`), sem a regra 2+1 e com texto mais longo. Pedir ao dono o texto exato digitado e ampliar `OPEN_ANSWER` em `genderClarification.ts`.
- Validar de verdade (não só em simulação) a cadeia com Gemini 3.5 e Gemma no Workers AI.
- Confirmar qual configuração de modelos está efetivamente em uso: `src/domain/geminiConsultant.ts` (GEMINI_MODEL) e `server/chainConfig.ts` coexistem.
- Cotas do plano gratuito do Gemini (503/429 observados em novembro).
