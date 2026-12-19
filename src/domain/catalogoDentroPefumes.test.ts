import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DEFAULT_APPS_SCRIPT_CATALOG_URL } from './realCatalog.ts';

// Luciano 19/12: o script que entrega a lista de perfumes passou para DENTRO da planilha PEFUMES
// (conta da Artesanal). O antigo, solto na conta luc.bnu, fica umas semanas de reserva e depois é desligado.
const NOVO = 'https://script.google.com/macros/s/AKfycbwbLE6xVmi_JHqb_HMYpisXcCViAUtUbzJYmDrbbT8R4qWTImVhHqoTTYNkTAnekV1C/exec';
const ANTIGO = 'AKfycbxBbWss8ATylnQ8Ugnnk1ajCS1AoSy4Yle2LN9B0iqCOL1xWwck_kbz4chpt61RX_Yo';
const ler = (p: string) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

test('Catálogo: o servidor usa o script de dentro da PEFUMES', () => {
  assert.equal(DEFAULT_APPS_SCRIPT_CATALOG_URL, NOVO);
});

test('Catálogo: a página do site usa o mesmo endereço do servidor', () => {
  const html = ler('../../public/site/index.html');
  const m = html.match(/const APPS_SCRIPT_URL = "([^"]+)"/);
  assert.ok(m, 'APPS_SCRIPT_URL não encontrado na página');
  assert.equal(m[1], NOVO);
});

test('Catálogo: Rotinas de Notas lê o mesmo endereço', () => {
  assert.match(ler('../../rotinas/rotinas-de-notas.gs'), new RegExp("CATALOGO_URL = '" + NOVO.replace(/[.\/]/g, '\\$&') + "'"));
});

test('Catálogo: o endereço antigo (luc.bnu) não é mais usado pelo site nem pelo servidor', () => {
  assert.ok(!ler('../../public/site/index.html').includes(ANTIGO));
  assert.ok(!ler('./realCatalog.ts').includes(ANTIGO));
  assert.ok(!ler('../../rotinas/rotinas-de-notas.gs').includes(ANTIGO));
});
