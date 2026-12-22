// Tema livre (Luciano 22/12/2026): um tema que ele monta sozinho, trocando imagens (GitHub) e textos (planilha).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { avisoLivre, listaLivre, PECAS_LIVRE, pecaLivre } from './temaLivre';
import { BANNER_STANDARD, bannerTargetName } from './bannerNames';

const raiz = new URL('../../', import.meta.url);
const ler = (f: string) => fs.readFileSync(new URL(f, raiz), 'utf8');
const html = ler('public/site/index.html');
const GS = ler('mensagens-do-site/mensagens-do-site.gs');
const bloco = (id: string) => { const a = `<script id="${id}">`, i = html.indexOf(a); return html.slice(i + a.length, html.indexOf('</script>', i)); };
const MOTOR = bloco('ab-temas-motor');
const LIVRE = bloco('ab-livre');

test('Tema livre: o nome do arquivo vale com maiúscula, acento e "celular"; nome desconhecido não entra', () => {
  assert.equal(pecaLivre('Fundo.PNG'), 'fundo');
  assert.equal(pecaLivre('fundo celular.jpg'), 'fundo-mobile');
  assert.equal(pecaLivre('fundo-mobile.webp'), 'fundo-mobile');
  assert.equal(pecaLivre('Rodapé (1).png'), 'rodape');
  assert.equal(pecaLivre('enfeite.jpeg'), 'enfeite');
  for (const x of ['README.md', 'textura.webp', 'lista.json', 'foto.png', 'fundo.gif', 'fundo enfeite.png']) assert.equal(pecaLivre(x), null, x);
  assert.deepEqual(listaLivre(['README.md', 'Fundo.png', 'fundo.webp', 'enfeite.png', 'exemplo', 'textura.webp']), { fundo: 'fundo.webp', enfeite: 'enfeite.png' });
  assert.deepEqual(listaLivre(['README.md', 'textura.webp']), {});
});

test('Tema livre: avisa tamanho fora do padrão, imagem pequena e figura sem transparência', () => {
  assert.equal(avisoLivre('fundo', 2048, 832, false), null);
  assert.match(avisoLivre('fundo', 1536, 1024, false)!, /2048 × 832.*em cima e embaixo/);
  assert.match(avisoLivre('fundo-mobile', 500, 460, false)!, /embaçada/);
  assert.equal(avisoLivre('enfeite', 1024, 1024, true), null);
  assert.match(avisoLivre('rodape', 1024, 1024, false)!, /não é transparente/);
});

const comando = (janela: any, dados: any, link = '') => {
  janela.location = { search: link ? `?tema=${link}` : '' };
  janela.localStorage ??= { v: {} as any, getItem(k: string) { return this.v[k] ?? null; }, setItem(k: string, x: string) { this.v[k] = x; }, removeItem(k: string) { delete this.v[k]; } };
  vm.runInNewContext(MOTOR, { window: janela, document: {}, URLSearchParams, setTimeout, clearTimeout, Date, JSON, Array, String,
    fetch: async () => { if (!dados) throw new Error('fora'); return { ok: true, json: async () => dados }; } });
  return new Promise<any>((ok) => janela.abTemas.quandoDecidir(() => ok(janela.abTemas)));
};
const LINHA = { tema: 'Tema livre', inicio: '01/01/2020', fim: '31/12/2090', situacao: 'ATIVO', faixa: 'Minha faixa', faixaCelular: '', textoFoto: 'Aniversário da loja | 5 anos' };

test('Tema livre: liga nas datas da linha "Tema livre" e leva a cor, o texto e a faixa da planilha', async () => {
  const t = await comando({}, { temaControle: 'AUTOMÁTICO', temas: [LINHA], temaLivreCor: 'Azul' });
  assert.equal(t.ligado('tema-livre'), true);
  assert.equal(t.corLivre(), 'azul-marinho');
  assert.equal(t.frases('tema-livre').faixa, 'Minha faixa');
  assert.equal(t.textoDaFoto('tema-livre', 'x', '', ''), '<p class="x"><b>Aniversário da loja</b><span>5 anos</span></p>');
  const fora = await comando({}, { temaControle: 'AUTOMÁTICO', temas: [{ ...LINHA, situacao: 'DESATIVADO' }] });
  assert.equal(fora.ligado('tema-livre'), false);
});

test('Tema livre: a prévia ?tema=livre espera a planilha (mostra o que ele acabou de escrever); os outros links continuam na hora', async () => {
  const janela: any = {};
  await comando(janela, { temaControle: 'AUTOMÁTICO', temas: [{ ...LINHA, textoFoto: 'Antigo' }], temaLivreCor: 'Vinho' });
  const t = await comando(janela, { temaControle: 'AUTOMÁTICO', temas: [{ ...LINHA, textoFoto: 'Novo' }], temaLivreCor: 'Verde' }, 'livre');
  assert.equal(t.ligado('tema-livre'), true);
  assert.equal(t.resultado().fonte, 'link');
  assert.equal(t.corLivre(), 'verde');
  assert.match(t.textoDaFoto('tema-livre', 'x', '', ''), /Novo/);
  assert.match(MOTOR, /if \(pedidoNoLink && temaDoLink\(pedidoNoLink\) !== "tema-livre"\) fechar\(guardado\(\)\);/);
});

test('Tema livre: o exemplo só aparece na prévia e sem imagem nenhuma; cliente nunca vê', () => {
  assert.match(LIVRE, /if \(PREVIA && !Object\.keys\(img\)\.length\) \{ img = EXEMPLO\.imagens;/);
  assert.equal(LIVRE.split('EXEMPLO.').length - 1, 3);
  assert.match(LIVRE, /window\.abTemas\.ligado\("tema-livre"\) !== true\) return;/);
  for (const f of ['fundo', 'fundo-mobile', 'enfeite']) assert.ok(fs.existsSync(new URL(`public/site/imagens/temas/livre/exemplo/${f}.webp`, raiz)), f);
  assert.ok(fs.existsSync(new URL('public/site/imagens/temas/dia-das-maes/presente-rodape.webp', raiz)));
});

test('Tema livre: foto só entra depois de abrir, para fora da tela, respeita "menos movimento" e só mexe com transform/opacity', () => {
  assert.match(LIVRE, /foto\.onload = function/);
  assert.match(LIVRE, /abl-parada \*\{animation-play-state:paused!important\}/);
  assert.match(LIVRE, /prefers-reduced-motion:reduce\)\{#abl-cena \*\{animation:none!important\}#abl-cena \.abl-cai\{display:none\}/);
  assert.match(LIVRE, /body\.ab-search-active #abl-cena,body\.ab-info-view-active #abl-cena/);
  for (const q of LIVRE.match(/@keyframes [^{]+\{.*?\}\}/g)!) assert.doesNotMatch(q.replace(/transform|opacity/g, ''), /(top|left|width|height|margin|background|filter):/);
});

test('Tema livre: cores e caixinhas da planilha são as mesmas da página', () => {
  const ctx: any = {};
  vm.runInNewContext(`${GS.match(/const CORES_LIVRE = [^;]+;/)![0]}${GS.match(/const ENFEITES_DA_LISTA = \[[\s\S]*?\n\];/)![0]}; saida = { c: CORES_LIVRE, e: ENFEITES_DA_LISTA };`, ctx);
  const cores = [...MOTOR.match(/var CORES = \{([\s\S]*?)\};/)![1].matchAll(/([\w-]+)"?: \[/g)].map((m) => m[1]);
  assert.deepEqual([...ctx.saida.c].map((x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ /g, '-')).sort(), cores.sort());
  const ids = [...ctx.saida.e].filter((e: string[]) => e[0] === 'Tema livre').map((e: string[]) => e[2]);
  assert.deepEqual(ids, [...LIVRE.matchAll(/tem\("([^"]+)"\)/g)].map((m) => m[1]));
  assert.match(GS, /resposta\.temaLivreCor = temasDaAba\.corLivre;/);
});

test('Tema livre: a aba "Medidas do Tema livre" da planilha mostra as mesmas medidas do site', () => {
  // Luciano 22/12 20h17: "vai ter algum lugar que vai me dizer o fundo é tanto, fundo mobile tanto?"
  const ctx: any = {};
  vm.runInNewContext(`${GS.match(/const MEDIDAS_LIVRE = \[[\s\S]*?\n\];/)![0]}; saida = MEDIDAS_LIVRE;`, ctx);
  const linhas: string[][] = JSON.parse(JSON.stringify(ctx.saida));
  const certas = [
    ...Object.entries(PECAS_LIVRE).map(([n, p]) => [n, `${p.largura} x ${p.altura}`, p.transparente ? 'TRANSPARENTE' : 'Normal']),
    ['livre', `${BANNER_STANDARD.desktop.width} x ${BANNER_STANDARD.desktop.height}`, 'Normal'],
    ['livre-mobile', `${BANNER_STANDARD.mobile.width} x ${BANNER_STANDARD.mobile.height}`, 'Normal'],
  ];
  assert.deepEqual(linhas.map((l) => l.slice(0, 3)), certas);
  linhas.forEach((l) => assert.equal(l.length, 6));
  const nota = ler('public/site/imagens/temas/livre/README.md');
  for (const p of Object.values(PECAS_LIVRE)) assert.ok(nota.includes(`${p.largura} × ${p.altura}`));
});

test('Tema livre: banner programado livre.webp entra nas datas dele, sem confundir com os outros', () => {
  assert.equal(bannerTargetName('livre-mobile.png')?.target, 'livre-mobile.webp');
  const escolher = vm.runInNewContext(`${html.match(/\/\*ab-banners-escolher:inicio\*\/([\s\S]*?)\/\*ab-banners-escolher:fim\*\//)![1]}; escolher`);
  const datas = { livre: { pc: 'livre.webp', celular: 'livre.webp' }, maes: { pc: 'maes.webp', celular: 'maes.webp' } };
  assert.equal(escolher({ normais: {}, datas }, ['tema-livre'])[0].pc, 'livre.webp');
  assert.equal(escolher({ normais: {}, datas }, ['dia-das-maes'])[0].pc, 'maes.webp');
});

test('Tema livre: a publicação grava a lista e o ajudante só mexe na pasta do tema', () => {
  assert.match(ler('vite.config.ts'), /JSON\.stringify\(listaLivre\(/);
  const yml = ler('.github/workflows/tema-livre-automatico.yml');
  assert.match(yml, /paths: \['public\/site\/imagens\/temas\/livre\/\*'\]/);
  assert.doesNotMatch(yml, /site\/banners/);
});

let sharp: any = null;
try { sharp = (await import('sharp' as string)).default; } catch { /* sem sharp neste ambiente */ }
test('Tema livre: o ajudante converte, corta a sobra transparente, apaga o original e não toca em arquivo desconhecido', { skip: !sharp }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'livre-'));
  await sharp({ create: { width: 3000, height: 1219, channels: 3, background: '#884422' } }).png().toFile(path.join(dir, 'Fundo.PNG'));
  const bola = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect x="400" y="450" width="200" height="100" fill="red"/></svg>');
  await sharp(bola).png().toFile(path.join(dir, 'enfeite.png'));
  fs.writeFileSync(path.join(dir, 'foto.png'), 'x');
  fs.writeFileSync(path.join(dir, 'textura.webp'), 'x');
  fs.writeFileSync(path.join(dir, 'rodape.png'), 'defeito');
  const cmd = path.resolve('node_modules/.bin/tsx');
  const saida = execFileSync(cmd, [new URL('scripts/organizar-tema-livre.ts', raiz).pathname, dir], { env: { ...process.env, GITHUB_STEP_SUMMARY: '' } }).toString();
  assert.deepEqual(fs.readdirSync(dir).sort(), ['enfeite.webp', 'foto.png', 'fundo.webp', 'rodape.png', 'textura.webp']);
  const f = await sharp(path.join(dir, 'fundo.webp')).metadata(), e = await sharp(path.join(dir, 'enfeite.webp')).metadata();
  assert.equal(f.width, 2048);
  assert.ok(e.width === 200 && e.height === 100, `${e.width}x${e.height}`);
  assert.doesNotMatch(saida, /textura/);
  assert.match(saida, /foto\.png: nome que o site não conhece/);
  assert.match(saida, /rodape: não consegui abrir/);
  fs.rmSync(dir, { recursive: true });
});
