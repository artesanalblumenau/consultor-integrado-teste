import test from 'node:test';
import assert from 'node:assert/strict';
import { createCatalogService } from './catalogService.ts';

// Teste de carga de 17/12 14h16 (ADM AB do Luciano): na conversa completa, a 1ª mensagem começou a ler
// o catálogo (servidor recém-ligado, sem cópia guardada). A 2ª mensagem ("feminino") chegou e ficou
// esperando ESSA leitura, que falhou 29 ms depois: o cliente recebeu "dificuldade técnica para consultar
// o catálogo" sem o site nem tentar por conta própria. Agora quem pegou carona numa leitura que falhou
// tenta mais uma vez sozinho antes de mostrar o erro.
const ROWS = [
  ['Código', 'Marca', 'Inspiração', 'Gênero', 'Árabe', 'Família', 'Notas', 'Tem 60ml', 'Tem 100ml', 'Preco 60ml', 'Preco 100ml', 'Novidade', 'Disponibilidade', 'Visivel'],
  ['ABM060', 'Giorgio Armani', 'Acqua di Giò Parfum', 'Masculino', '', 'Cítrico Aromático', 'As notas de topo são: Bergamota.', 'SIM', '', '92', '', '', '', ''],
];

function servico(falharAte: number) {
  let calls = 0;
  let soltar!: () => void;
  const portao = new Promise<void>((r) => { soltar = r; });
  const service = createCatalogService({
    sleep: async () => {},
    fetchRows: async () => {
      calls += 1;
      if (calls === 1) await portao; // a 1ª leitura demora: dá tempo do 2º pedido pegar carona
      if (calls <= falharAte) throw new Error('Apps Script 503');
      return ROWS;
    },
  });
  return { service, soltar, chamadas: () => calls };
}

test('catálogo: pedido que pegou carona numa leitura que falhou tenta de novo e recebe o catálogo', async () => {
  const { service, soltar, chamadas } = servico(3); // as 3 tentativas da 1ª leitura falham; a próxima funciona
  const primeira = service.getSnapshot();
  primeira.catch(() => {});
  await new Promise((r) => setTimeout(r, 5));
  const segunda = service.getSnapshot(); // chega enquanto a 1ª leitura ainda está no ar
  soltar();
  await assert.rejects(primeira, (e: unknown) => (e as { code?: string }).code === 'CATALOG_UNAVAILABLE');
  const snap = await segunda;
  assert.equal(snap.availableProducts[0].code, 'ABM060');
  assert.equal(chamadas(), 4);
});

test('catálogo: se continuar falhando, a carona tenta só UMA rodada a mais e mostra o erro (sem ficar preso)', async () => {
  const { service, soltar, chamadas } = servico(Infinity);
  const primeira = service.getSnapshot();
  primeira.catch(() => {});
  await new Promise((r) => setTimeout(r, 5));
  const segunda = service.getSnapshot();
  soltar();
  await assert.rejects(primeira, (e: unknown) => (e as { code?: string }).code === 'CATALOG_UNAVAILABLE');
  await assert.rejects(segunda, (e: unknown) => (e as { code?: string }).code === 'CATALOG_UNAVAILABLE' && /^CATALOG_UNAVAILABLE: Apps Script 503$/.test((e as Error).message));
  assert.equal(chamadas(), 6); // 3 da 1ª leitura + 3 da nova tentativa
});
