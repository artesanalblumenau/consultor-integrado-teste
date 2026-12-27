import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {createHash} from 'crypto';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {bannerList, prepararPaginaDosBanners} from './src/domain/bannerNames';
import {listaLivre} from './src/domain/temaLivre';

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
