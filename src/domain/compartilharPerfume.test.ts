import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Botão "Compartilhar" no card do catálogo (pedido do Luciano 16/12, ao mandar um perfume para um cliente):
// clica → abre o WhatsApp com o texto pronto (código, nome, gênero, família e notas) e o link do site;
// a pessoa escolhe o contato. Quem recebe e clica no link cai no site já com aquele perfume em destaque.
// Sem foto na pré-visualização e sem preço no texto (o preço fica no site, sempre atualizado). Só no site do consultor.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

function bloco(nome: string): string {
  const m = html.match(new RegExp(`\\/\\*${nome}:inicio\\*\\/([\\s\\S]*?)\\/\\*${nome}:fim\\*\\/`));
  assert.ok(m, `bloco ${nome} não encontrado`);
  return m[1];
}

function carregar() {
  const ctx: any = { URL, URLSearchParams, highlightSearchText: (v: string) => v };
  vm.runInNewContext(
    bloco('ab-notas-card') + '\n' + bloco('ab-compartilhar') +
      '\nthis.texto = abTextoCompartilhar; this.link = abLinkDoPerfume; this.wa = abLinkWhatsAppCompartilhar; this.codigo = abCodigoDoLink;',
    ctx,
  );
  return ctx;
}

const SITE = 'https://consultor-integrado-teste.exemplo.workers.dev/?tema=natal#novidades';
const perfume = {
  codigo: 'abm060', inspiracao: 'Sauvage', genero: 'Masculino', familia: 'Aromático Fougère',
  notas: 'As notas de topo são: Bergamota e Pimenta. As notas de coração são: Lavanda. As notas de fundo são: Ambroxan e Cedro.',
  preco60ml: 'R$ 92,00', preco100ml: 'R$ 130,00',
};

test('texto do compartilhar: código, nome, gênero, família, notas separadas e o link do perfume', () => {
  const { texto } = carregar();
  const t: string = texto(perfume, SITE);
  assert.match(t, /Artesanal Blumenau/);
  assert.match(t, /\*ABM060 - Inspirado no Sauvage\* \(Masculino\)/);
  assert.match(t, /Família: Aromático Fougère/);
  assert.match(t, /Topo: Bergamota e Pimenta/);
  assert.match(t, /Coração: Lavanda/);
  assert.match(t, /Fundo: Ambroxan e Cedro/);
  assert.match(t, /https:\/\/consultor-integrado-teste\.exemplo\.workers\.dev\/\?perfume=ABM060$/);
  assert.doesNotMatch(t, /R\$|92|130/, 'sem preço no texto (o site mostra o preço atualizado)');
  assert.doesNotMatch(t, /tema=natal|novidades/, 'o link não carrega o que estava aberto na tela de quem compartilhou');
});

test('notas sem topo/coração/fundo na planilha: vai o texto corrido em "Notas:"', () => {
  const { texto } = carregar();
  const t: string = texto({ ...perfume, notas: 'Bergamota, Pimenta Rosa e Ambroxan' }, SITE);
  assert.match(t, /Notas: Bergamota, Pimenta Rosa e Ambroxan/);
  assert.doesNotMatch(t, /Topo:/);
});

test('ABM017 sai com o nome do card (212 VIP BLACK)', () => {
  const { texto } = carregar();
  assert.match(texto({ ...perfume, codigo: 'ABM017', inspiracao: '212 VIP Black Men' }, SITE), /\*ABM017 - Inspirado no 212 VIP BLACK\*/);
});

test('WhatsApp abre SEM número (a pessoa escolhe o contato) e com o texto inteiro', () => {
  const { wa } = carregar();
  const l: string = wa('Olá\nlinha 2 & mais');
  assert.equal(l, 'https://wa.me/?text=' + encodeURIComponent('Olá\nlinha 2 & mais'));
  assert.doesNotMatch(l, /wa\.me\/\d/);
});

test('link recebido: só aceita código de perfume de verdade', () => {
  const { codigo } = carregar();
  assert.equal(codigo('?perfume=ABM060'), 'ABM060');
  assert.equal(codigo('?perfume=abf031&x=1'), 'ABF031');
  assert.equal(codigo('?perfume=<script>'), null);
  assert.equal(codigo('?perfume='), null);
  assert.equal(codigo(''), null);
});

test('card: todo perfume tem o botão Compartilhar (também em falta / em breve) e a página abre o perfume do link', () => {
  const card = html.slice(html.indexOf('container.innerHTML = visibleProducts.map'), html.indexOf("}).join('');", html.indexOf('container.innerHTML = visibleProducts.map')));
  assert.equal((card.match(/data-share-code=/g) || []).length, 1, 'um botão por card, fora do painel de tamanhos');
  const antesDoPainel = card.slice(0, card.indexOf('DISPONIBILIDADE / ESCOLHA DO TAMANHO'));
  assert.match(antesDoPainel, /data-share-code=/, 'o botão fica nas informações do card, então aparece em qualquer situação');
  assert.match(card, />Compartilhar</);
  assert.match(html, /abCodigoDoLink\(window\.location\.search\)/, 'ao abrir a página, lê o ?perfume= do link');
  assert.match(html, /closest\('\[data-share-code\]'\)/, 'o clique no botão abre o WhatsApp');
});
