// O Vigia novo consegue ler a ultima mudanca no GitHub? So leitura.
import fs from 'node:fs'; import vm from 'node:vm'; import { spawnSync } from 'node:child_process';
const ctx = { console, Session: {}, MailApp: {}, Utilities: { sleep() {}, formatDate: (d) => d.toISOString() }, UrlFetchApp: { fetch: (u) => { const r = spawnSync('curl', ['-sL', '-w', '\n%{http_code}', u], { encoding: 'utf8' }).stdout; const i = r.lastIndexOf('\n'); return { getContentText: () => r.slice(0, i), getResponseCode: () => +r.slice(i + 1) }; } } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync('scripts/vigia.gs.txt', 'utf8'), ctx);
console.log('ATOM antes do arquivo existir:', JSON.stringify(ctx.conferirPublicacao_()));
vm.runInContext("pedir_ = function () { return { body: { versao: 'b'.repeat(40) } }; };", ctx); console.log('ATOM versao velha:', JSON.stringify(ctx.conferirPublicacao_()));
