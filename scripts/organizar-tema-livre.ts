// Ajudante do TEMA LIVRE. Roda no GitHub (workflow "Tema livre automático") quando o Luciano sobe uma imagem em
// public/site/imagens/temas/livre: converte para fundo.webp, fundo-mobile.webp, enfeite.webp ou rodape.webp, deixa leve,
// apaga o original e avisa o que está fora do padrão.
// Uso: ARQUIVOS_ALTERADOS="<lista>" npx tsx scripts/organizar-tema-livre.ts [pasta]
import fs from 'node:fs';
import path from 'node:path';
import { avisoLivre, PECAS_LIVRE, pecaLivre, type PecaLivre } from '../src/domain/temaLivre';

// sharp só é instalado no GitHub pelo workflow (não é dependência do site); por isso o import dinâmico.
const sharpModule: string = 'sharp';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sharp: any = (await import(sharpModule)).default;

const pasta = path.resolve(process.argv[2] ?? 'public/site/imagens/temas/livre');
const PESO_MAXIMO = 350 * 1024;
const relato: string[] = [];
const enviados = new Set((process.env.ARQUIVOS_ALTERADOS ?? '').split('\n').map((f) => path.basename(f.trim())).filter(Boolean));

const grupos = new Map<PecaLivre, string[]>();
for (const a of fs.readdirSync(pasta).sort()) {
  if (!fs.statSync(path.join(pasta, a)).isFile() || a === 'LEIA-ME.md' || a === 'textura.webp') continue; // textura = fundo do site, não é dele
  const p = pecaLivre(a);
  if (p) grupos.set(p, [...(grupos.get(p) ?? []), a]);
  else relato.push(`❓ ${a}: nome que o site não conhece (use fundo, fundo-mobile, enfeite ou rodape). Não mexi.`);
}

for (const [peca, arquivos] of grupos) {
  const alvo = `${peca}.webp`;
  const padrao = PECAS_LIVRE[peca];
  const escolhido = arquivos.find((f) => enviados.has(f) && f !== alvo) ?? arquivos.find((f) => enviados.has(f)) ??
    arquivos.find((f) => f !== alvo) ?? alvo;
  const origem = path.join(pasta, escolhido);
  try {
    const meta = await sharp(origem).metadata();
    const transparente = meta.hasAlpha ? !(await sharp(origem).stats()).isOpaque : false;
    const aviso = avisoLivre(peca, meta.width ?? 0, meta.height ?? 0, transparente);
    if (aviso) relato.push(`⚠️ ${peca} (${padrao.onde}): ${aviso}`);
    const grande = (meta.width ?? 0) > padrao.largura || (padrao.transparente && (meta.height ?? 0) > padrao.altura);
    if (escolhido === alvo && arquivos.length === 1 && !grande && fs.statSync(origem).size <= PESO_MAXIMO) continue;
    let img = sharp(origem).rotate();
    // Figura recortada: tira a sobra transparente em volta, para ela aparecer do tamanho certo.
    if (padrao.transparente && transparente) img = sharp(await img.trim().png().toBuffer());
    img = img.resize(padrao.transparente ? { width: padrao.largura, height: padrao.altura, fit: 'inside', withoutEnlargement: true }
      : { width: padrao.largura, withoutEnlargement: true });
    const pronto: Buffer = await img.webp({ quality: 82 }).toBuffer();
    fs.writeFileSync(path.join(pasta, `${alvo}.tmp`), pronto);
    for (const f of arquivos) fs.rmSync(path.join(pasta, f));
    fs.renameSync(path.join(pasta, `${alvo}.tmp`), path.join(pasta, alvo));
    relato.push(`✅ ${peca}: ${escolhido} → ${alvo} (${Math.round(pronto.length / 1024)} KB)`);
  } catch {
    relato.push(`❌ ${peca}: não consegui abrir ${escolhido} (arquivo com defeito?). Nada foi apagado.`);
  }
}
if (!grupos.has('fundo') && !grupos.has('fundo-mobile')) relato.push('ℹ️ Sem a imagem "fundo", o tema fica só com a cor, a faixa e os enfeites.');

const texto = relato.length ? relato.join('\n') : 'As imagens do Tema livre já estavam certas.';
console.log(texto);
if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Tema livre\n\n${texto.split('\n').map((l) => `- ${l}`).join('\n')}\n`);
}
