import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Mascote na página "Agendamento presencial" (pedido do dono, 06/12): ao lado do texto no
// computador, acima do texto no celular, com entrada suave (respeita "reduzir movimento").
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const FILE = new URL('../../public/site/imagens/informacoes/mascote-agendamento.webp', import.meta.url);

test('arquivo do mascote de agendamento: .webp leve com transparência', () => {
  const bytes = fs.readFileSync(FILE);
  assert.equal(bytes.subarray(8, 12).toString('ascii'), 'WEBP');
  assert.ok(bytes.length < 150 * 1024, `pesado demais: ${bytes.length}`);
});

test('a página de agendamento mostra o mascote ao lado do quadro de texto', () => {
  const agendamento = html.match(/agendamento:\{title:'Agendamento presencial'[^\n]*/)?.[0] ?? '';
  assert.match(agendamento, /class="ab-info-with-mascot"/);
  assert.match(agendamento, /<img class="ab-info-mascot" src="\/site\/imagens\/informacoes\/mascote-agendamento\.webp" alt="[^"]+"/);
  assert.match(agendamento, /Agendar pelo WhatsApp/, 'o botão do WhatsApp continua');
});

test('computador: lado a lado; celular: mascote acima do texto; animação respeita "reduzir movimento"', () => {
  assert.match(html, /\.ab-info-with-mascot\{display:grid;grid-template-columns:minmax\(0,1fr\) /);
  assert.match(html, /@media \(max-width:720px\)\{\.ab-info-with-mascot\{grid-template-columns:1fr\}\.ab-info-mascot\{order:-1/);
  assert.match(html, /@media \(prefers-reduced-motion:reduce\)\{\.ab-info-mascot\{animation:none/);
});

test('as outras páginas de Informações não mudam', () => {
  for (const key of ['comprar', 'entrega', 'duvidas', 'sobre-loja', 'frascos']) {
    const line = html.match(new RegExp(`'?${key}'?:\\{title:[^\\n]*`))?.[0] ?? '';
    assert.ok(line, key);
    assert.doesNotMatch(line, /ab-info-mascot/, key);
  }
});
