// Visual da loja (public/site/index.html). Gera public/site/loja.css: npm run estilo-loja
const path = require('node:path');
module.exports = {
  content: [path.join(__dirname, '../public/site/index.html')],
  ...{
    theme: {
      extend: {
        colors: {
          brand: {
            black: '#080A0E',
            dark: '#0E1219',
            surface: '#151922',
            card: '#1A202C',
            border: '#2A3241',
            borderGold: '#4A3E1E',
            gold: '#C5A059',
            goldLight: '#DFC083',
            goldMuted: '#92763A',
            emerald: '#25D366',
            emeraldDark: '#128C7E'
          }
        },
        fontFamily: {
          serif: ['Cinzel', 'serif'],
          sans: ['Plus Jakarta Sans', 'sans-serif']
        }
      }
    }
  }
};
