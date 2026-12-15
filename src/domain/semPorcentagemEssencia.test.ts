import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Decisão do Luciano (15/12): a porcentagem de essência (25%) não aparece em lugar nenhum do site,
// para quem quer copiar não ter a receita "de mão beijada". O cliente continua sabendo que a
// concentração é alta (na faixa do Parfum) pelo Caderno de Perguntas.
// Antes: o título de reserva da aba ("... • 25% Essência") aparecia no Google, na prévia do link do
// WhatsApp e enquanto a planilha MENSAGENS DO SITE não respondia; e o card de perfume sem notas
// mostrava "Acordes olfativos selecionados a 25% de concentração.".
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

// Tira estilos (gradientes usam "25%") para olhar só o texto que alguém pode ler.
const semEstilos = html
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/style="[^"]*"/gi, ' ');

test('título de reserva da aba é "Artesanal Blumenau", sem porcentagem', () => {
  assert.match(html, /<title>Artesanal Blumenau<\/title>/);
  assert.match(html, /const TITULO_PADRAO = "Artesanal Blumenau";/);
});

test('texto de reserva do card sem notas não fala de porcentagem', () => {
  assert.match(html, /"Acordes olfativos selecionados\."/);
});

test('nenhum texto do site mostra porcentagem de essência ou de concentração', () => {
  assert.doesNotMatch(semEstilos, /\d+\s*%\s*(de\s+)?(ess[eê]ncia|concentra)/i);
  assert.doesNotMatch(semEstilos, /(ess[eê]ncia|concentra[cç][aã]o)[^<"]{0,20}\d+\s*%/i);
});
