import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {createHash} from 'crypto';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {bannerList, prepararPaginaDosBanners} from './src/domain/bannerNames';
import {listaLivre} from './src/domain/temaLivre';
import {montarReserva} from './src/domain/listaReserva';
import {CORES_DAS_FOTOS, linhasSemNome, prepararPaginaDaVitrine} from './src/domain/vitrineAb';
import {corPrincipal} from './src/domain/corDoFrasco';
import {DEFAULT_APPS_SCRIPT_CATALOG_URL, parseSheetRowsToCatalog} from './src/domain/realCatalog';

/** Plano B (ADM AB, menu 20): administrativo/vitrine.json. */
const frascoAB = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'administrativo/vitrine.json'), 'utf8')).frascoAB === true;

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Lista dos banners que existem na pasta (6 a 10 e os das datas comemorativas), lida pela página
      // (bloco ab-banners-programados): sem ela a página teria de adivinhar arquivos que não existem.
      {
        name: 'lista-de-banners',
        apply: 'build',
        closeBundle(error?: Error): void {
          const pasta = path.resolve(__dirname, 'dist/site/banners');
          if (error || !fs.existsSync(pasta)) return;
          const arquivos = fs.readdirSync(pasta).filter((f) => f !== 'lista.json');
          fs.writeFileSync(path.join(pasta, 'lista.json'), JSON.stringify(bannerList(arquivos)));
          // A mesma lista vai dentro da página, e o número que tem banner novo sai dela: assim o antigo nunca aparece antes.
          const pagina = path.resolve(__dirname, 'dist/site/index.html');
          const versao = (f: string) => createHash('sha1').update(fs.readFileSync(path.join(pasta, f))).digest('hex').slice(0, 8);
          fs.writeFileSync(pagina, prepararPaginaDosBanners(fs.readFileSync(pagina, 'utf8'), arquivos, versao).html);
        },
      },
      // "Gerador" dos perfumes: a cada publicação guarda a lista de agora. Planilha fora na hora → fica a cópia do git; nunca derruba a publicação.
      {
        name: 'gerador-dos-perfumes',
        apply: 'build',
        async closeBundle(error?: Error): Promise<void> {
          const arquivo = path.resolve(__dirname, 'dist/site/reserva/perfumes.json');
          if (error || !fs.existsSync(arquivo)) return;
          for (let vez = 0; vez < 3; vez++) {
            try {
              const r = await fetch(DEFAULT_APPS_SCRIPT_CATALOG_URL, {signal: AbortSignal.timeout(20000)});
              const reserva = r.ok ? montarReserva(await r.json(), new Date()) : null;
              if (!reserva) throw new Error('a planilha não mandou a lista');
              fs.writeFileSync(arquivo, JSON.stringify(reserva));
              console.log(`[gerador] lista guardada: ${reserva.linhas.length - 1} linhas`);
              return;
            } catch (e) { console.warn(`[gerador] tentativa ${vez + 1}: ${e instanceof Error ? e.message : e}`); }
          }
          console.warn('[gerador] ficou a cópia guardada no git');
        },
      },
      // Perfume novo com foto: a cor do rótulo do frasco AB sai da própria foto (src/domain/corDoFrasco.ts). Não conseguiu = cor da família.
      {
        name: 'cores-dos-rotulos',
        apply: 'build',
        closeBundle: {
          order: 'post',
          sequential: true,
          async handler(error?: Error): Promise<void> {
            const site = path.resolve(__dirname, 'dist/site');
            if (error || !fs.existsSync(site)) return;
            try {
              const {linhas} = JSON.parse(fs.readFileSync(path.join(site, 'reserva/perfumes.json'), 'utf8'));
              const novos = parseSheetRowsToCatalog(linhas, {byCode: {}, unisexByName: {}}).products.filter((p) => p.code && !(p.code.toUpperCase() in CORES_DAS_FOTOS));
              if (!novos.length) return;
              const {default: sharp} = await import('sharp');
              const cores: Record<string, string> = {};
              for (const p of novos) {
                const arquivo = [p.image, ...(p.imageCandidates ?? [])].map((u) => path.join(__dirname, 'dist', decodeURIComponent(String(u ?? '').split('?')[0]))).find((a) => /\.(webp|png|jpe?g)$/i.test(a) && fs.existsSync(a));
                if (!arquivo) continue;
                const {data, info} = await sharp(arquivo).ensureAlpha().resize({height: 140}).raw().toBuffer({resolveWithObject: true});
                const cor = corPrincipal(data, info.width, info.height);
                if (cor) cores[p.code!.toUpperCase()] = cor;
              }
              if (!Object.keys(cores).length) return;
              Object.assign(CORES_DAS_FOTOS, cores);
              fs.writeFileSync(path.resolve(__dirname, 'src/domain/coresNovas.json'), JSON.stringify(cores) + '\n');
              console.log(`[cores] rótulos novos: ${Object.keys(cores).join(', ')}`);
            } catch (e) { console.warn(`[cores] ficou a cor da família: ${e instanceof Error ? e.message : e}`); }
          },
        },
      },
      // Plano B ligado: nenhum nome nem foto de outra marca vai para a internet, nem por trás da página. Vem DEPOIS do gerador:
      // a lista completa passa para dentro do servidor (server/reservaPrivada.json) e a pública fica só com os códigos.
      {
        name: 'vitrine-frasco-ab',
        apply: 'build',
        closeBundle: {
          order: 'post',
          sequential: true,
          handler(error?: Error): void {
            const site = path.resolve(__dirname, 'dist/site');
            const privada = path.resolve(__dirname, 'server/reservaPrivada.json');
            if (error || !fs.existsSync(site)) return;
            if (!frascoAB) return;
            const publica = path.join(site, 'reserva/perfumes.json');
            const lista = JSON.parse(fs.readFileSync(publica, 'utf8'));
            fs.writeFileSync(privada, JSON.stringify(lista));
            fs.writeFileSync(publica, JSON.stringify({quando: lista.quando, linhas: linhasSemNome(lista.linhas)}));
            for (const pasta of ['masculinos', 'femininos', 'unissex']) fs.rmSync(path.join(site, 'imagens', pasta), {recursive: true, force: true});
            const pagina = path.join(site, 'index.html');
            fs.writeFileSync(pagina, prepararPaginaDaVitrine(fs.readFileSync(pagina, 'utf8'), true));
            console.log('[vitrine] PLANO B LIGADO: fotos e nomes fora da publicação');
          },
        },
      },
      // Qual versão do GitHub está no ar (Luciano 28/12: a Cloudflare perdeu a ligação com o GitHub e ninguém avisou).
      // A ADM AB (menus 1, 5, 9 e 19) e o Vigia comparam com o GitHub.
      {
        name: 'versao-no-ar',
        apply: 'build',
        closeBundle(error?: Error): void {
          const pasta = path.resolve(__dirname, 'dist/site');
          if (error || !fs.existsSync(pasta)) return;
          fs.writeFileSync(path.join(pasta, 'versao.json'), JSON.stringify({versao: process.env.WORKERS_CI_COMMIT_SHA || '', quando: new Date().toISOString()}));
        },
      },
      // O que existe na pasta do Tema livre (imagens que o Luciano sobe), lido pelo bloco ab-livre da página.
      {
        name: 'lista-do-tema-livre',
        apply: 'build',
        closeBundle(error?: Error): void {
          const pasta = path.resolve(__dirname, 'dist/site/imagens/temas/livre');
          if (error || !fs.existsSync(pasta)) return;
          fs.writeFileSync(path.join(pasta, 'lista.json'), JSON.stringify(listaLivre(fs.readdirSync(pasta))));
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
