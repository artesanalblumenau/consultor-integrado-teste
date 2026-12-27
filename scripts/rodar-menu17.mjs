// Roda o menu 17 da ADM AB (so leitura) contra a planilha e o site de verdade.
import fs from 'node:fs'; import vm from 'node:vm'; import { spawnSync } from 'node:child_process';
const gs = fs.readFileSync('scripts/adm-ab.gs.txt', 'utf8');
const ctx = { console, Utilities: { sleep: (ms) => spawnSync('sleep', [String(ms / 1000)]) }, UrlFetchApp: { fetch: (u) => { const r = spawnSync('curl', ['-sL', '--max-time', '60', '-w', '\n%{http_code}', u], { encoding: 'utf8' }); const i = r.stdout.lastIndexOf('\n'); return { getResponseCode: () => Number(r.stdout.slice(i + 1)), getContentText: () => r.stdout.slice(0, i) }; } } };
vm.createContext(ctx); vm.runInContext(gs, ctx);
const a = Date.now(); const ls = ctx.conferirFrete_(); for (const t of ls.painel) console.log("L17 PAINEL", t.nome, t.veio.length, "de", t.total, "| faltou:", t.faltou.join(", ")); for (const l of ls) console.log('L17', l.nivel, '|', l.teste, '|', l.detalhe, '|', l.fazer); console.log('L17 tempo', (Date.now() - a) / 1000);
