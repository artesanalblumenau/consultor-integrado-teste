// Ano do rodapé automático (Luciano 18/12/2026): "© 2026 Artesanal Blumenau" troca sozinho para o ano atual
// (pela data do aparelho do cliente). O 2026 escrito fica de reserva se o script não rodar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

test('rodapé: o ano fica num campo próprio, com 2026 de reserva', () => {
  assert.match(html, /© <span id="ab-ano-rodape">2026<\/span> Artesanal Blumenau\. Todos os direitos reservados\./);
});

test('rodapé: o script troca para o ano atual (ex.: 2027)', () => {
  const fonte = html.match(/<script id="ab-ano-script">([\s\S]*?)<\/script>/)?.[1] ?? '';
  assert.ok(fonte, 'script do ano não encontrado');
  const campo = { textContent: '2026' };
  const RealDate = Date;
  class Data2027 extends RealDate { constructor() { super('2027-01-01T03:00:00Z'); } }
  vm.runInNewContext(fonte, { document: { getElementById: (id: string) => (id === 'ab-ano-rodape' ? campo : null) }, Date: Data2027 });
  assert.equal(campo.textContent, '2027');
});
