// Tarefa 16 (Luciano): o endereço de teste não existe mais desde 18/12/2026; manual, registro e scripts usam o oficial.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const ler = (f: string) => fs.readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');

test('manual da Fidelidade, registro de testes e scripts usam o endereço oficial', () => {
  for (const f of ['fidelidade/MANUAL-FIDELIDADE.md', 'docs/REGISTRO-TESTES-CONSULTOR-AB.md', 'fidelidade/fidelidade-google.gs', 'administrativo/adm-ab.gs', 'rotinas/vigia-do-consultor.gs']) {
    assert.doesNotMatch(ler(f), /consultor-integrado-teste\.artesanalblumenau/, f);
    assert.match(ler(f), /catalogo\.artesanalblumenau\.workers\.dev/, f);
  }
});
