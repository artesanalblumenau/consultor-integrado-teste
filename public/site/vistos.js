/* "Vistos por você" (Luciano 29/12/2026): fileira baixinha com os últimos perfumes que a própria pessoa abriu, embaixo de
   "Os mais vistos". Sem cadastro: a lista (só códigos) fica no aparelho dela. Testes: src/domain/vistosPorVoce.test.ts */
(function (raiz) {
  'use strict';
  var CHAVE = 'abVistosPorVoce', QUANTOS = 6, MINIMO = 2;
  function guardar(lista, codigo) {
    codigo = String(codigo || '').trim();
    if (!codigo) return lista;
    return [codigo].concat(lista.filter(function (c) { return c !== codigo; })).slice(0, 12);
  }
  // Só o que está na loja hoje (escondido na planilha não volta); menos de 2 = não mostra nada.
  function paraMostrar(lista, perfumes) {
    var achados = lista.map(function (c) { return perfumes.find(function (p) { return String(p.codigo || '').trim() === c; }); }).filter(Boolean).slice(0, QUANTOS);
    return achados.length >= MINIMO ? achados : [];
  }
  if (typeof document === 'undefined') { raiz.abVistosRegras = { guardar: guardar, paraMostrar: paraMostrar }; return; }

  var secao = document.getElementById('abVistosPorVoce');
  if (!secao) return;
  var naMemoria = [];
  function ler() {
    try { var l = JSON.parse(localStorage.getItem(CHAVE) || '[]'); return Array.isArray(l) ? l.filter(function (c) { return typeof c === 'string'; }) : []; }
    catch (e) { return naMemoria; }
  }
  function gravar(lista) { naMemoria = lista; try { localStorage.setItem(CHAVE, JSON.stringify(lista)); } catch (e) {} }
  var seguro = function (t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  function cartao(p) {
    var foto = getPerfumeImage(p);
    // data-parecido: aberto fora do card; ao fechar, a loja vai até o card dele, para escolher o tamanho e pedir.
    return '<button type="button" class="abvs-item perfume-image-trigger" data-parecido="1" data-image-src="' + seguro(foto) + '" data-image-title="' + seguro(p.inspiracao) +
      '" data-image-gender="' + seguro(p.genero) + '" data-image-code="' + seguro(p.codigo) + '" data-perfume-index="' + allPerfumes.indexOf(p) + '" aria-label="Ver de novo ' + seguro(p.inspiracao) + '">' +
      '<span class="abvs-foto">' + (foto ? '<img src="' + seguro(foto) + '" data-image-candidates="' + seguro(JSON.stringify(getPerfumeImageCandidates(p))) + '" data-image-candidate-index="0" alt="">' : '') + '</span>' +
      '<span class="abvs-texto"><span class="abvs-codigo">' + seguro(p.codigo) + '</span><span class="abvs-nome">' + seguro(p.inspiracao) + '</span></span></button>';
  }
  // A fileira entra ou sai acima do que a pessoa está olhando: a página não pode pular.
  function semPular(mudar) {
    var ref = document.getElementById('catalogo'), raizDaPagina = document.documentElement, antes = ref ? ref.getBoundingClientRect().top : 0;
    raizDaPagina.style.overflowAnchor = 'none';
    mudar();
    var andou = ref ? ref.getBoundingClientRect().top - antes : 0;
    if (andou && antes < window.innerHeight * .4) window.scrollBy({ top: andou, behavior: 'instant' });
    requestAnimationFrame(function () { raizDaPagina.style.overflowAnchor = ''; });
  }
  function desenhar() {
    var lista = [];
    try { lista = paraMostrar(ler(), allPerfumes); } catch (e) { lista = []; }
    semPular(function () {
      secao.innerHTML = lista.length ? '<div class="abvs-alto"><h2>Vistos por você</h2><button type="button" class="abvs-limpar" data-vistos-limpar>Limpar</button></div><div class="abvs-fila">' + lista.map(cartao).join('') + '</div>' : '';
      secao.hidden = !lista.length;
    });
  }
  secao.addEventListener('click', function (e) { if (e.target.closest('[data-vistos-limpar]')) { gravar([]); desenhar(); } });
  raiz.abVistos = {
    abriu: function (perfume) { if (perfume && perfume.codigo) { gravar(guardar(ler(), perfume.codigo)); mudou = true; } },
    fechou: function () { if (mudou) { mudou = false; desenhar(); } }
  };
  var mudou = false, tentativas = 0;
  (function esperarPerfumes() {
    if (typeof allPerfumes !== 'undefined' && allPerfumes.length) desenhar();
    else if (tentativas++ < 150) setTimeout(esperarPerfumes, 400);
  })();
})(typeof window === 'undefined' ? globalThis : window);
