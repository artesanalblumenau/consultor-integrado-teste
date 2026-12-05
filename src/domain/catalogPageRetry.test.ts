import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Página do catálogo (05/12): em 04/12 às 19h20 a planilha falhou uma vez e a página mostrou
// "0 fragrâncias" até recarregar. Agora tenta até 3 vezes (espera 1,5 s e 3 s) antes de mostrar erro.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

type Loader = () => Promise<unknown[]>;
type Retry = (load: Loader, wait: (ms: number) => Promise<void>, now?: () => number) => Promise<unknown[]>;
function retryFn(): Retry {
  const m = html.match(/\/\*ab-planilha-novas-tentativas:inicio\*\/([\s\S]*?)\/\*ab-planilha-novas-tentativas:fim\*\//);
  assert.ok(m, 'função de novas tentativas não encontrada no index.html');
  return new Function(`${m[1]}; return abCarregarPlanilhaComNovasTentativas;`)();
}

function scripted(results: Array<'falha' | 'ok'>) {
  let calls = 0;
  const load: Loader = async () => {
    const r = results[calls++];
    if (r !== 'ok') throw new Error('falha simulada da planilha');
    return [['Código'], ['ABM001']];
  };
  return { load, calls: () => calls };
}

test('planilha falha 1 vez → tenta de novo e carrega (sem "0 fragrâncias")', async () => {
  const waits: number[] = [];
  const s = scripted(['falha', 'ok']);
  const rows = await retryFn()(s.load, async (ms) => { waits.push(ms); });
  assert.equal(rows.length, 2);
  assert.equal(s.calls(), 2);
  assert.deepEqual(waits, [1500]);
});

test('planilha falha 2 vezes → a 3ª tentativa carrega', async () => {
  const waits: number[] = [];
  const s = scripted(['falha', 'falha', 'ok']);
  await retryFn()(s.load, async (ms) => { waits.push(ms); });
  assert.equal(s.calls(), 3);
  assert.deepEqual(waits, [1500, 3000]);
});

test('planilha falha 3 vezes → desiste e mostra o erro de sempre (com o botão Tentar novamente)', async () => {
  const s = scripted(['falha', 'falha', 'falha']);
  await assert.rejects(retryFn()(s.load, async () => {}));
  assert.equal(s.calls(), 3);
});

test('se já passou do tempo (ex.: tentativas que esperaram 20 s), não tenta mais', async () => {
  let clock = 0;
  const load: Loader = async () => { clock += 20000; throw new Error('tempo esgotado'); };
  let calls = 0;
  const counted: Loader = () => { calls++; return load(); };
  await assert.rejects(retryFn()(counted, async () => {}, () => clock));
  assert.equal(calls, 2, 'para antes de passar de ~25 s no total');
});

test('planilha certa na 1ª vez → uma chamada só, sem esperar', async () => {
  const waits: number[] = [];
  const s = scripted(['ok']);
  await retryFn()(s.load, async (ms) => { waits.push(ms); });
  assert.equal(s.calls(), 1);
  assert.deepEqual(waits, []);
});

test('a página usa as novas tentativas ao carregar a planilha', () => {
  assert.match(html, /await abCarregarPlanilhaComNovasTentativas\(loadGoogleSheetRows,/);
});
