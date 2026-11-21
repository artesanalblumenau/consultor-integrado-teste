import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GEMINI_MODEL,
  mapGeminiErrorToFriendlyResponse,
  validateChatApiRequest,
} from './src/domain/geminiConsultant.ts';
import { normalizeSearchableText } from './src/domain/realCatalog.ts';
import { getRealCatalogSnapshot } from './server/catalogService.ts';
import { generateABConsultantReply, tryFastBackendReply } from './server/geminiService.ts';
import { ChatRateLimiter, extractClientIp } from './server/rateLimiter.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SAFE_CODE_PARAM = /^[A-Za-z0-9_-]{2,32}$/;

const chatRateLimiter = new ChatRateLimiter();

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Minimal health check: never exposes secret variable names, internal model IDs, or private config
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      status: 'healthy',
    });
  });

  app.get('/api/catalog', async (req, res) => {
    try {
      const snapshot = await getRealCatalogSnapshot();
      const availableOnly = String(req.query.availableOnly ?? '').toLowerCase() === 'true';
      const familyParam =
        typeof req.query.family === 'string' ? req.query.family.trim().toLowerCase() : '';
      const genderParam =
        typeof req.query.gender === 'string' ? req.query.gender.trim().toLowerCase() : '';
      const queryParam =
        typeof req.query.q === 'string' ? normalizeSearchableText(req.query.q.slice(0, 120)) : '';

      let items = availableOnly ? snapshot.availableProducts : snapshot.products;
      if (familyParam && familyParam !== 'todos') {
        items = items.filter((item) => item.family === familyParam);
      }
      if (genderParam && genderParam !== 'todos') {
        items = items.filter(
          (item) =>
            item.genderProfile === genderParam ||
            normalizeSearchableText(item.genderLabel) === genderParam
        );
      }
      if (queryParam) {
        items = items.filter((item) => {
          const haystack = normalizeSearchableText(
            `${item.code ?? ''} ${item.name} ${item.referenceBrand ?? ''} ${item.familyLabel} ${item.notesText ?? ''}`
          );
          return haystack.includes(queryParam);
        });
      }

      res.json({
        products: items,
        stats: snapshot.stats,
        catalogUrl: snapshot.catalogUrl,
        fetchedAt: snapshot.fetchedAt,
      });
    } catch (error) {
      console.error(
        '[/api/catalog] Failed to load read-only catalog:',
        error instanceof Error ? error.message : String(error)
      );
      res.status(503).json({
        code: 'CATALOG_UNAVAILABLE',
        error:
          'Não foi possível consultar o catálogo atualizado da Artesanal Blumenau neste momento.',
      });
    }
  });

  app.get('/api/catalog/:codigo', async (req, res) => {
    const rawCode = String(req.params.codigo ?? '').trim();
    if (!SAFE_CODE_PARAM.test(rawCode)) {
      res.status(400).json({ error: 'Código de perfume inválido.' });
      return;
    }

    try {
      const snapshot = await getRealCatalogSnapshot();
      const upper = rawCode.toUpperCase();
      const found = snapshot.products.find(
        (item) => item.id.toUpperCase() === upper || item.code?.toUpperCase() === upper
      );
      if (!found) {
        res.status(404).json({ error: 'Perfume não encontrado no catálogo.' });
        return;
      }
      res.json({
        product: found,
        catalogUrl: snapshot.catalogUrl,
        fetchedAt: snapshot.fetchedAt,
      });
    } catch (error) {
      console.error(
        '[/api/catalog/:codigo] Failed to load read-only catalog:',
        error instanceof Error ? error.message : String(error)
      );
      res.status(503).json({
        code: 'CATALOG_UNAVAILABLE',
        error:
          'Não foi possível consultar o catálogo atualizado da Artesanal Blumenau neste momento.',
      });
    }
  });

  app.post('/api/chat', async (req, res) => {
    const validation = validateChatApiRequest(req.body);
    if (!validation.ok) {
      res.status(400).json(validation.error);
      return;
    }

    const clientIp = extractClientIp(req);
    const guard = chatRateLimiter.tryAcquire(clientIp, validation.data.message);
    if (!guard.ok) {
      const rateLimitErr = Object.assign(
        new Error(`INTERNAL_RATE_LIMITED (${guard.reason})`),
        {
          code: 'INTERNAL_RATE_LIMITED',
          status: 429,
          retryAfterSeconds: guard.retryAfterSeconds,
        }
      );
      const mapped = mapGeminiErrorToFriendlyResponse(rateLimitErr);
      res.setHeader('Retry-After', String(guard.retryAfterSeconds));
      res.status(mapped.status).json(mapped.body);
      return;
    }

    // Abort downstream Gemini work ONLY if the client genuinely disconnects before the response finishes
    const requestAbortController = new AbortController();
    const handleClientClose = () => {
      if (!res.writableEnded && !res.writableFinished) {
        requestAbortController.abort();
      }
    };
    res.on('close', handleClientClose);

    try {
      // Answer confidential refusals and exclusively commercial handoffs BEFORE loading catalog
      const fastReply = tryFastBackendReply(validation.data);
      if (fastReply) {
        if (!res.writableEnded) {
          res.json(fastReply);
        }
        return;
      }

      const catalog = await getRealCatalogSnapshot();
      if (requestAbortController.signal.aborted) {
        return;
      }
      const result = await generateABConsultantReply(validation.data, catalog, {
        signal: requestAbortController.signal,
      });
      if (!res.writableEnded) {
        res.json(result);
      }
    } catch (error) {
      if (requestAbortController.signal.aborted || res.writableEnded) {
        return;
      }
      const mapped = mapGeminiErrorToFriendlyResponse(error);
      const errStatus =
        typeof (error as { status?: unknown })?.status === 'number'
          ? (error as { status: number }).status
          : 'unknown';
      const errName = error instanceof Error ? error.name : 'Error';
      console.error(
        `[/api/chat] Request failed (code=${mapped.body.code}, upstreamStatus=${errStatus}, errorName=${errName}):`,
        error instanceof Error ? error.message : String(error)
      );
      if (mapped.body.retryAfterSeconds) {
        res.setHeader('Retry-After', String(mapped.body.retryAfterSeconds));
      }
      res.status(mapped.status).json(mapped.body);
    } finally {
      res.off('close', handleClientClose);
      guard.release();
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(
      `AB Consultor Olfativo server running at http://0.0.0.0:${port} (mode=${
        isProd ? 'production' : 'development'
      }, model=${GEMINI_MODEL})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start AB Consultor Olfativo server:', err);
  process.exit(1);
});
