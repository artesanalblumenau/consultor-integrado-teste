import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  organizePerfumeImages,
  perfumeImageTarget,
  protectedPerfumeImagePaths,
} from './perfumeImageAutomation';
import { LOCAL_CATALOG_IMAGE_MAPS } from './localCatalogImageMaps';

// Fotos de perfume à prova de erro (pedido do dono, 07/12): o dono sobe .png/.jpg pelo site do
// GitHub em public/site/imagens/<masculinos|femininos|unissex>/ e o ajudante converte para .webp
// com o MESMO nome e apaga o original — o dono não precisa se preocupar com o formato.
const workflow = fs.readFileSync(
  new URL('../../.github/workflows/imagens-perfumes-automaticas.yml', import.meta.url),
  'utf8',
);

test('fotos de perfume: .png/.jpg/.jpeg nas 3 pastas viram .webp com o mesmo nome', () => {
  assert.equal(perfumeImageTarget('public/site/imagens/unissex/II Padrino.png'), 'public/site/imagens/unissex/II Padrino.webp');
  assert.equal(perfumeImageTarget('public/site/imagens/masculinos/ABM090.JPG'), 'public/site/imagens/masculinos/ABM090.webp');
  assert.equal(perfumeImageTarget('public/site/imagens/femininos/Cedar-Chic.jpeg'), 'public/site/imagens/femininos/Cedar-Chic.webp');
});

test('fotos de perfume: não mexe no que não é foto de perfume', () => {
  assert.equal(perfumeImageTarget('public/site/imagens/unissex/Cedar-Chic.webp'), null);
  assert.equal(perfumeImageTarget('public/site/imagens/informacoes/frasco-60ml-medidas.png'), null);
  assert.equal(perfumeImageTarget('public/site/imagens/mascote-ab-bracos-cruzados.png'), null);
  assert.equal(perfumeImageTarget('public/site/banners/1.png'), null);
  assert.equal(perfumeImageTarget('public/site/imagens/femininos/indice_imagens.csv'), null);
  assert.equal(perfumeImageTarget('public/site/imagens/unissex/sub/x.png'), null);
});

test('fotos de perfume: arquivos que o mapa fixo aponta (ex.: ABM070_Oud_Wood.png) ficam protegidos', () => {
  const prot = protectedPerfumeImagePaths(LOCAL_CATALOG_IMAGE_MAPS);
  assert.ok(prot.has('public/site/imagens/masculinos/ABM070_Oud_Wood.png'));
  assert.ok(prot.has('public/site/imagens/femininos/ABF099_Nerolia_Vetiver.png'));
});

function tempRepo(files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fotos-perfume-'));
  for (const [rel, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), content);
  }
  return root;
}

const fakeConvert = async (file: string) => Buffer.from(`webp de ${path.basename(file)}`);

test('ajudante: converte só o que o dono acabou de subir, apaga o original e substitui o .webp antigo', async () => {
  const root = tempRepo({
    'public/site/imagens/unissex/II Padrino.png': 'png novo',
    'public/site/imagens/unissex/Cedar-Chic.jpg': 'jpg novo',
    'public/site/imagens/unissex/Cedar-Chic.webp': 'webp antigo',
    'public/site/imagens/masculinos/Antigo.png': 'png de antes (não foi subido agora)',
  });
  const report = await organizePerfumeImages({
    root,
    changed: ['public/site/imagens/unissex/II Padrino.png', 'public/site/imagens/unissex/Cedar-Chic.jpg'],
    protectedPaths: new Set(),
    convert: fakeConvert,
  });
  const u = (f: string) => path.join(root, 'public/site/imagens/unissex', f);
  assert.equal(fs.readFileSync(u('II Padrino.webp'), 'utf8'), 'webp de II Padrino.png');
  assert.equal(fs.existsSync(u('II Padrino.png')), false);
  assert.equal(fs.readFileSync(u('Cedar-Chic.webp'), 'utf8'), 'webp de Cedar-Chic.jpg');
  assert.equal(fs.existsSync(u('Cedar-Chic.jpg')), false);
  assert.ok(fs.existsSync(path.join(root, 'public/site/imagens/masculinos/Antigo.png')), 'arquivo antigo não é tocado');
  assert.equal(report.changed, true);
  assert.match(report.lines.join('\n'), /II Padrino\.png → II Padrino\.webp/);
  assert.match(report.lines.join('\n'), /substituiu a foto antiga/);
});

test('ajudante: foto protegida pelo mapa e arquivo com defeito não são apagados', async () => {
  const root = tempRepo({
    'public/site/imagens/masculinos/ABM070_Oud_Wood.png': 'png do mapa',
    'public/site/imagens/femininos/Quebrada.png': 'não é imagem',
  });
  const report = await organizePerfumeImages({
    root,
    changed: ['public/site/imagens/masculinos/ABM070_Oud_Wood.png', 'public/site/imagens/femininos/Quebrada.png'],
    protectedPaths: new Set(['public/site/imagens/masculinos/ABM070_Oud_Wood.png']),
    convert: async (file) => {
      if (file.includes('Quebrada')) throw new Error('defeito');
      return fakeConvert(file);
    },
  });
  assert.ok(fs.existsSync(path.join(root, 'public/site/imagens/masculinos/ABM070_Oud_Wood.png')));
  assert.equal(fs.existsSync(path.join(root, 'public/site/imagens/masculinos/ABM070_Oud_Wood.webp')), false);
  assert.ok(fs.existsSync(path.join(root, 'public/site/imagens/femininos/Quebrada.png')));
  assert.equal(report.changed, false);
  assert.match(report.lines.join('\n'), /não consegui abrir/);
});

test('ajudante no GitHub: acorda só com as 3 pastas de fotos e republica o site depois de converter', () => {
  assert.match(workflow, /public\/site\/imagens\/masculinos\/\*\*/);
  assert.match(workflow, /public\/site\/imagens\/femininos\/\*\*/);
  assert.match(workflow, /public\/site\/imagens\/unissex\/\*\*/);
  assert.match(workflow, /scripts\/organizar-imagens-perfumes\.ts/);
  // O commit do ajudante não publica sozinho; ele chama a publicação para o .webp novo entrar no ar.
  assert.match(workflow, /deploy-cloudflare-test\.yml\/dispatches/);
  assert.match(workflow, /git pull --rebase --autostash/);
  assert.match(workflow, /fetch-depth: 0/);
  assert.doesNotMatch(workflow, /--force|push -f/);
});
