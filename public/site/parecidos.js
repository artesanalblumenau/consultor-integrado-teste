/* "Ver parecidos" na janela do perfume (Luciano 29/12/2026). O botão fica na linha do título "Notas olfativas" (não aumenta
   a janela); só quando a pessoa toca é que os 3 parecidos entram no lugar das informações, com "Voltar".
   Quem decide é a planilha PEFUMES (família e notas), sem IA. Testes: src/domain/verParecidos.test.ts */
(function (raiz) {
  'use strict';
  var QUANTOS = 3, MINIMO_EM_COMUM = 2, MINIMO_DE_PONTOS = 0.12;
  function limpo(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function notasDe(p) {
    var vistas = {};
    return String(p.notas || '').replace(/\s+/g, ' ')
      .replace(/(?:\bas\s+)?(?:\bnotas?\s+de\s+)?\b(?:topo|cora[cç][aã]o|fundo)\s*(?:(?:s[aã]o|é|e)\s*)?:/gi, ';')
      .split(/[,;.]|\s+e\s+/i).map(function (n) { return n.trim(); })
      .filter(function (n) { var c = limpo(n); if (c.length < 3 || vistas[c]) return false; vistas[c] = true; return true; });
  }
  // "Cedro da Virgínia" conta como cedro e "Absoluto de Fava Tonka" como fava tonka; "Pimenta Rosa" não conta como rosa.
  var chaves = {}; // cada nota é "limpa" uma vez só: o botão do card pergunta por vários perfumes de uma vez
  function chave(n) { return chaves[n] || (chaves[n] = limpo(n).replace(/^(?:absoluto|acorde|oleo|essencia|extrato) d[eao] /, '')); }
  function mesmaNota(a, b) {
    var x = chave(a), y = chave(b);
    return x === y || x.indexOf(y + ' ') === 0 || y.indexOf(x + ' ') === 0;
  }
  // Para o cliente ler: "Baunilha" quando um tem Baunilha e o outro Baunilha de Bourbon; sem repetir.
  function nomesEmComum(comum, minhas) {
    var ja = {};
    return comum.map(function (x) {
      var y = minhas.filter(function (m) { return limpo(m) === limpo(x); })[0] || minhas.filter(function (m) { return mesmaNota(x, m); })[0];
      return y.length < x.length ? y : x;
    }).filter(function (n) { var c = limpo(n); if (ja[c]) return false; ja[c] = true; return true; });
  }
  function podeMostrar(p) { return !!(p && p.codigo && !p.emFalta && !p.emBreve && !p.emTestes && !p.emProducao && (p.tem60ml || p.tem100ml)); }
  // Feminino: femininos e unissex; masculino: masculinos e unissex; unissex: só unissex. Nunca o gênero oposto.
  function generoCombina(deste, outro) { var a = limpo(deste), b = limpo(outro); return a === b || (b === 'unissex' && a !== 'unissex'); }
  // Contas que valem para a lista inteira: feitas uma vez por lista. Os cards perguntam por vários perfumes de uma vez, e a
  // resposta de cada um fica guardada (celular simples não pode engasgar).
  var pronta = null;
  function prepararLista(todos) {
    if (pronta && pronta.todos === todos && pronta.quantos === todos.length) return pronta;
    var quantasVezes = {}, fichas = new Map(), pesos = {}, irmas = {}, todasAsNotas = {};
    todos.forEach(function (p) { notasDe(p).forEach(function (x) { var c = limpo(x); quantasVezes[c] = (quantasVezes[c] || 0) + 1; todasAsNotas[x] = true; }); });
    // Nota rara em comum vale mais do que nota que quase todos têm (almíscar, baunilha).
    var peso = function (x) { return pesos[x] || (pesos[x] = Math.log(1 + todos.length / (quantasVezes[limpo(x)] || 1))); };
    var soma = function (l) { return l.reduce(function (s, x) { return s + peso(x); }, 0); };
    var ficha = function (p) {
      var f = fichas.get(p);
      if (!f) { var n = notasDe(p); fichas.set(p, f = { notas: n, soma: soma(n), familia: limpo(p.familia).split(' '), nome: limpo(p.inspiracao), pode: podeMostrar(p) }); }
      return f;
    };
    // Todas as notas da planilha que contam como a mesma nota x (cedro: "Cedro", "Cedro da Virgínia"...).
    var mesmas = function (x) { return irmas[x] || (irmas[x] = Object.keys(todasAsNotas).filter(function (y) { return mesmaNota(x, y); })); };
    return (pronta = { todos: todos, quantos: todos.length, peso: peso, soma: soma, ficha: ficha, mesmas: mesmas, respostas: new Map() });
  }
  function escolher(perfume, todos) {
    if (!perfume) return [];
    var lista = prepararLista(todos);
    if (!lista.respostas.has(perfume)) lista.respostas.set(perfume, calcular(perfume, lista));
    return lista.respostas.get(perfume);
  }
  function calcular(perfume, lista) {
    var peso = lista.peso, soma = lista.soma, eu = lista.ficha(perfume), minhas = eu.notas, familia = eu.familia, tenho = {};
    minhas.forEach(function (x) { lista.mesmas(x).forEach(function (y) { tenho[y] = true; }); });
    var ordem = lista.todos.filter(function (p) {
      var f = lista.ficha(p);
      return f.pode && p !== perfume && p.codigo !== perfume.codigo && f.nome !== eu.nome && generoCombina(perfume.genero, p.genero);
    }).map(function (p) {
      var ele = lista.ficha(p), comum = ele.notas.filter(function (x) { return tenho[x]; });
      if (comum.length < MINIMO_EM_COMUM) return null;
      var emComum = soma(comum), palavras = ele.familia.filter(function (x) { return familia.indexOf(x) >= 0; }).length;
      var pontos = emComum / (Math.max(eu.soma + ele.soma - emComum, ele.soma) || 1) + 0.25 * palavras / ((familia.length + ele.familia.length - palavras) || 1);
      return { perfume: p, comum: comum, pontos: pontos };
    }).filter(function (r) { return r && r.pontos >= MINIMO_DE_PONTOS; })
      .sort(function (a, b) { return b.pontos - a.pontos || String(a.perfume.codigo).localeCompare(String(b.perfume.codigo)); });
    // Os melhores primeiro. "Jasmim" e "Jasmim Sambac" contam como UMA nota em comum: com menos de 2, não é parecido.
    var escolhidos = [];
    for (var i = 0; i < ordem.length && escolhidos.length < QUANTOS; i++) {
      var nomes = nomesEmComum(ordem[i].comum.sort(function (a, b) { return peso(b) - peso(a); }), minhas);
      if (nomes.length >= MINIMO_EM_COMUM) escolhidos.push({ perfume: ordem[i].perfume, pontos: ordem[i].pontos, emComum: nomes });
    }
    return escolhidos;
  }
  if (typeof document === 'undefined') { raiz.abParecidosRegras = { escolher: escolher, notasDe: notasDe }; return; }

  // Liga e desliga (Luciano 01/01/2027: "se começar a ter reclamação, eu vou lá e tiro"): MENSAGENS DO SITE, Página1, linha
  // "Ver parecidos". Só DESATIVADO esconde; sem a linha ou planilha fora = como estava. O aparelho guarda, para já abrir escondido.
  var CHAVE = 'abParecidosDesligado', corpo = document.documentElement;
  function marcar(desligado) { corpo.classList.toggle('abp2-desligado', desligado); }
  function decidir(dados) {
    if (!dados) return;
    var desligado = dados.statusParecidos === 'desativado';
    marcar(desligado);
    try { if (desligado) localStorage.setItem(CHAVE, '1'); else localStorage.removeItem(CHAVE); } catch (e) { /* segue sem guardar */ }
  }
  try { marcar(localStorage.getItem(CHAVE) === '1'); } catch (e) { /* segue ligado */ }
  raiz.addEventListener('ab-planilha', function (e) { decidir(e.detail); });
  decidir(raiz.abPlanilha); // a planilha pode ter respondido antes deste arquivo

  var painel = document.getElementById('perfumeModalPanel');
  var notasBox = document.getElementById('perfumeModalNotes');
  if (!painel || !notasBox) return;
  var partes = painel.querySelector('.ab-janela-partes'), atual = null, achados = [], veioDaLista = false, veioDoCard = false;
  var seguro = function (t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };

  var botao = document.createElement('button');
  botao.type = 'button'; botao.id = 'abVerParecidos'; botao.className = 'abp2-botao'; botao.textContent = 'Ver parecidos'; botao.hidden = true;
  notasBox.parentElement.classList.add('abp2-lugar');
  notasBox.parentElement.appendChild(botao);
  var tela = document.createElement('div');
  tela.id = 'abParecidos'; tela.className = 'abp2-tela'; tela.hidden = true;
  painel.appendChild(tela);

  function mostrarPerfume() { tela.hidden = true; tela.innerHTML = ''; partes.hidden = false; partes.style.display = ''; painel.classList.remove('abp2-aberta'); }
  function cartao(r) {
    var p = r.perfume, fotos = getPerfumeImageCandidates(p), foto = getPerfumeImage(p);
    return '<button type="button" class="abp2-card perfume-image-trigger" data-parecido="1" data-image-src="' + seguro(foto) + '" data-image-title="' + seguro(p.inspiracao) +
      '" data-image-gender="' + seguro(p.genero) + '" data-image-code="' + seguro(p.codigo) + '" data-perfume-index="' + allPerfumes.indexOf(p) + '">' +
      '<span class="abp2-foto">' + (foto ? '<img src="' + seguro(foto) + '" data-image-candidates="' + seguro(JSON.stringify(fotos)) + '" data-image-candidate-index="0" alt="">' : '') + '</span>' +
      '<span class="abp2-texto"><span class="abp2-codigo">' + seguro(p.codigo) + ' · ' + seguro(p.genero) + '</span>' +
      '<strong>' + seguro(p.inspiracao) + '</strong><span class="abp2-familia">' + seguro(p.familia) + '</span>' +
      '<span class="abp2-comum"><b>Em comum:</b> ' + seguro(r.emComum.slice(0, 5).join(', ')) + '</span></span></button>';
  }
  botao.addEventListener('click', function () { veioDoCard = false; abrirLista(); });
  function abrirLista() {
    if (!atual || !achados.length) return;
    tela.innerHTML = '<button type="button" class="abp2-voltar" data-parecidos-voltar>‹ Voltar</button>' +
      '<h2>Parecidos com <span>' + seguro(atual.inspiracao) + '</span></h2>' +
      '<p class="abp2-explica">Escolhidos pela família olfativa e pelas notas em comum com o perfume que você está vendo. Se você gosta dele, talvez goste destes também. São parecidos, não iguais: cada um tem o seu próprio cheiro.</p>' +
      '<div class="abp2-lista">' + achados.map(cartao).join('') + '</div>';
    partes.hidden = true; partes.style.display = 'none'; tela.hidden = false; painel.classList.add('abp2-aberta'); painel.scrollTop = 0;
    tela.querySelector('[data-parecidos-voltar]').focus({ preventScroll: true });
  }
  tela.addEventListener('click', function (e) {
    if (!e.target.closest('[data-parecidos-voltar]')) return;
    // Aberto direto pelo card ("Ver parecidos"): Voltar volta para a loja, que é de onde a pessoa veio.
    if (veioDoCard) document.getElementById('closePerfumeImageModal').click();
    else { mostrarPerfume(); painel.scrollTop = 0; botao.focus({ preventScroll: true }); }
  });

  // Fechou um perfume aberto pelos parecidos: a loja mostra o card dele, para escolher o tamanho e pedir.
  function irAoCard(codigo) {
    var achar = function () { return Array.from(document.querySelectorAll('#perfumesListContainer [data-image-code]')).find(function (el) { return el.getAttribute('data-image-code') === codigo; }); };
    if (!achar()) {
      currentFilter = 'todos'; currentArabicGender = 'todos';
      clearSearch();
      raiz.abFeaturedPerfumeCode = codigo;
      visiblePerfumeCount = PERFUMES_PER_BATCH;
      renderFilteredPerfumes();
    }
    setTimeout(function () {
      var el = achar(), card = el && el.closest('.mobile-card-image-balance');
      if (!card) return;
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      card.classList.add('ab-top5-target-highlight');
      setTimeout(function () { card.classList.remove('ab-top5-target-highlight'); }, 2200);
    }, 120);
  }
  document.addEventListener('click', function (e) {
    var link = e.target.closest('.catalog-similar-link');
    if (!link) return;
    var codigo = link.getAttribute('data-similar-code');
    var foto = Array.from(document.querySelectorAll('#perfumesListContainer .perfume-image-trigger')).find(function (el) { return el.getAttribute('data-image-code') === codigo; });
    if (!foto) return;
    foto.click();
    veioDoCard = true;
    abrirLista();
  });
  raiz.abParecidos = {
    // Na frente (Luciano 29/12: dentro da janela "ficou muito escondido"). 'linha' = ao lado do Compartilhar (640 px ou mais);
    // 'foto' = embaixo da foto, no espaço vazio do card do celular. O CSS mostra só um dos dois.
    botaoDoCard: function (perfume, lugar) {
      var tem = false;
      try { tem = escolher(perfume, allPerfumes).length > 0; } catch (e) { tem = false; }
      return tem ? '<button type="button" class="catalog-similar-link abp2-no-card abp2-na-' + lugar + '" data-similar-code="' + seguro(perfume.codigo) + '" title="Ver perfumes com notas parecidas">Ver parecidos</button>' : '';
    },
    abriu: function (perfume, quemAbriu) {
      veioDaLista = !!(quemAbriu && quemAbriu.hasAttribute('data-parecido'));
      veioDoCard = false; atual = perfume; achados = [];
      try { achados = escolher(perfume, allPerfumes); } catch (e) { achados = []; }
      botao.hidden = !achados.length;
      mostrarPerfume();
    },
    fechou: function () {
      var codigo = veioDaLista && atual && String(atual.codigo || '');
      veioDaLista = false; veioDoCard = false; mostrarPerfume();
      if (codigo) irAoCard(codigo);
    }
  };
})(typeof window === 'undefined' ? globalThis : window);
