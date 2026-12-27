// So LE: titulos da PEFUMES, palavras usadas nas colunas de escolha e quais colunas ja tem caixa seletora. Nao mostra conteudo de outras planilhas.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const U = 'https://script.google.com/macros/s/AKfycbwbLE6xVmi_JHqb_HMYpisXcCViAUtUbzJYmDrbbT8R4qWTImVhHqoTTYNkTAnekV1C/exec';
const d = await (await fetch(U)).json();
d[0].forEach((h, i) => { const m = {}; d.slice(1).forEach((l) => { if (String(l[1] || l[0]).trim()) m[l[i]] = (m[l[i]] || 0) + 1; }); const k = Object.keys(m); console.log('RES', i, JSON.stringify(h), k.length <= 14 ? JSON.stringify(m) : k.length + ' valores diferentes'); });
for (const [n, id, g] of [['PEFUMES', '1ju4dgAVoEcqjLhkr345CR-2NxXu1zD1RCzfRPxVGgmo', '&gid=43334183'], ['Avaliacoes', '1Mtr4oSgt7LHdmry7gQASHL6YUcgi4KV3a_jzV3gr_h8', '']]) {
  const r = await fetch(`https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx${g}`); const b = Buffer.from(await r.arrayBuffer());
  if (b.subarray(0, 2).toString() !== 'PK') { console.log('RES', n, 'nao da para ler as caixas daqui', r.status); continue; }
  fs.writeFileSync('/tmp/x.xlsx', b); execSync('rm -rf /tmp/x && mkdir /tmp/x && cd /tmp/x && unzip -q ../x.xlsx');
  console.log('RES', n, 'abas', (fs.readFileSync('/tmp/x/xl/workbook.xml', 'utf8').match(/<sheet [^>]*name="[^"]*"/g) || []).map((s) => s.match(/name="([^"]*)"/)[1]).join(', '));
  for (const f of fs.readdirSync('/tmp/x/xl/worksheets').filter((f) => f.endsWith('.xml'))) console.log('RES', n, f, (fs.readFileSync('/tmp/x/xl/worksheets/' + f, 'utf8').match(/<dataValidation [\s\S]*?<\/dataValidation>/g) || ['sem caixa seletora']).map((s) => s.slice(0, 260)).join(' || '));
}
