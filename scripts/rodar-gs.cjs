// Imita o Google Apps Script (UrlFetchApp, MailApp, Session, Utilities) para testar o vigia_consultor.gs.
const fs = require('fs'); const { execFileSync } = require('child_process'); const vm = require('vm');
const UrlFetchApp = { fetch(url, o) {
  const args = ['-s', '-o', '/tmp/body', '-w', '%{http_code}', '-X', (o.method || 'get').toUpperCase(), '--max-time', '45'];
  if (o.contentType) args.push('-H', 'Content-Type: ' + o.contentType);
  for (const [k, v] of Object.entries(o.headers || {})) args.push('-H', `${k}: ${v}`);
  if (o.payload) args.push('--data-binary', o.payload);
  args.push(url);
  const code = Number(execFileSync('curl', args).toString());
  const text = fs.readFileSync('/tmp/body', 'utf8');
  return { getResponseCode: () => code, getContentText: () => text };
} };
const MailApp = { sendEmail(para, assunto, corpo) { console.log('=== E-MAIL para ' + para + ' ===\nAssunto: ' + assunto + '\n' + corpo + '\n=== fim ==='); } };
const Session = { getEffectiveUser: () => ({ getEmail: () => 'dono@exemplo.com' }) };
const Utilities = { formatDate: (d) => d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) };
const ctx = vm.createContext({ UrlFetchApp, MailApp, Session, Utilities, console, JSON, Date, Math, String });
vm.runInContext(fs.readFileSync(process.argv[2], 'utf8') + '\n;' + process.argv[3] + '();', ctx);
