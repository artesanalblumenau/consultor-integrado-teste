(function(){
  var URL_VELAS='https://script.google.com/macros/s/AKfycbyLcwnq06EvKDzObAkE4VNID9PUc_8YkIX20yCx-qu2LlQGUf83biTrnyY-PNHiaPdsug/exec';
  var GUARDA='abVelas', dados=null, tamanho='', aberta='', naTela=false;
  var previa=/[?&]velas=previa(&|$)/.test(location.search);
  var conteudo=document.getElementById('abInfoTopicContent'), voltar=document.getElementById('abInfoBackText');
  if(!conteudo) return;
  function esc(v){return String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
  function reais(n){return Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});}
  function limpar(d){
    if(!d||!Array.isArray(d.velas)||d.erro) return null;
    var velas=d.velas.filter(function(v){return v&&/^ABV\d{3}$/.test(v.codigo)&&v.aroma&&v.tamanho&&Number(v.valor)>0;});
    return {ativo:d.ativo===true&&velas.length>0,velas:velas,textos:d.textos&&typeof d.textos==='object'?d.textos:{}};
  }
  function foto(v){return '/site/imagens/velas/'+v.codigo+'.webp';}
  function linkPedir(v){
    var texto='Olá! Gostaria de pedir a Vela Aromática '+v.aroma+' ('+v.codigo+'), '+v.tamanho+', '+reais(v.valor)+'.';
    return 'https://wa.me/'+(window.abWhatsappLoja?window.abWhatsappLoja():'5547999321202')+'?text='+encodeURIComponent(texto);
  }
  function botoes(v){return '<div class="abw-botoes"><a class="abw-pedir" href="'+esc(linkPedir(v))+'" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-whatsapp"></i>PEDIR</a><button type="button" class="abw-add" data-vela-add="'+v.codigo+'"><i class="fa-solid fa-cart-plus"></i><span>ADICIONAR</span></button></div>';}
  function tamanhoTexto(v){return esc(v.tamanho)+(v.embalagem?' · '+esc(v.embalagem):'');}
  // Aviso da cor (Luciano 28/12): a lata branca, preta ou colorida vai conforme o estoque; a de vidro é sempre igual. Texto na aba Textos; vazio = não aparece.
  function ehLata(v){return /lata/i.test(v.embalagem||'');}
  function avisoCor(){return dados.textos.avisoCor?'<p class="abw-aviso"><i class="fa-solid fa-circle-info" aria-hidden="true"></i><span>'+esc(dados.textos.avisoCor)+'</span></p>':'';}
  function card(v){return '<article class="abw-card"><button type="button" class="abw-foto" data-vela-ver="'+v.codigo+'" aria-label="Ver detalhes da vela '+esc(v.aroma)+'"><img src="'+foto(v)+'" alt="Vela aromática '+esc(v.aroma)+'" width="1200" height="900" loading="lazy" decoding="async"></button><div class="abw-dados"><span class="abw-codigo">'+v.codigo+'</span><h3 class="abw-nome gold-gradient-text">'+esc(v.aroma)+'</h3><span class="abw-tam">'+tamanhoTexto(v)+'</span>'+(ehLata(v)&&dados.textos.avisoCor?'<span class="abw-cor">Cor da lata conforme o estoque</span>':'')+'<button type="button" class="abw-mais" data-vela-ver="'+v.codigo+'">Ver detalhes</button><span class="abw-preco">'+reais(v.valor)+'</span>'+botoes(v)+'</div></article>';}
  function lista(){
    var tamanhos=dados.velas.map(function(v){return v.tamanho;}).filter(function(t,i,l){return l.indexOf(t)===i;}).sort(function(a,b){return parseInt(a,10)-parseInt(b,10);});
    if(tamanhos.indexOf(tamanho)<0) tamanho='';
    var chips=tamanhos.length>1?'<div class="abw-tamanhos" role="group" aria-label="Tamanho da vela">'+['' ].concat(tamanhos).map(function(t){return '<button type="button" data-vela-tamanho="'+esc(t)+'" aria-pressed="'+(t===tamanho)+'">'+(t?esc(t):'Todas')+'</button>';}).join('')+'</div>':'';
    var mostradas=dados.velas.filter(function(v){return !tamanho||v.tamanho===tamanho;});
    return '<span class="ab-info-kicker">Artesanal Blumenau</span><h1 class="ab-info-title">Velas aromáticas</h1>'+chips+(mostradas.some(ehLata)?avisoCor():'')+'<div class="abw-grade">'+mostradas.map(card).join('')+'</div>';
  }
  function ficha(v){
    var t=dados.textos,notas=[['Topo',v.topo],['Corpo',v.corpo],['Fundo',v.fundo]].filter(function(n){return n[1];});
    var infos=[['Tempo de queima',v.queima],['Composição',t.composicao]].filter(function(n){return n[1];});
    var linhas=function(l){return l.length?'<div class="abw-notas">'+l.map(function(n){return '<div><strong>'+n[0]+':</strong> '+esc(n[1])+'</div>';}).join('')+'</div>':'';};
    var uso=String(t.uso||'').split('\n').map(function(x){return x.trim();}).filter(Boolean);
    return '<div class="abw-ficha"><img src="'+foto(v)+'" alt="Vela aromática '+esc(v.aroma)+'" width="1200" height="900"><div><span class="abw-codigo">'+v.codigo+'</span><h1 class="ab-info-title gold-gradient-text">'+esc(v.aroma)+'</h1><span class="abw-tam">'+tamanhoTexto(v)+'</span>'+
      (v.descricao?'<p class="abw-texto">'+esc(v.descricao)+'</p>':'')+linhas(notas)+linhas(infos)+(ehLata(v)?avisoCor():'')+'<span class="abw-preco">'+reais(v.valor)+'</span>'+botoes(v)+'</div></div>'+
      (t.sobre?'<p class="abw-texto">'+esc(t.sobre)+'</p>':'')+
      (uso.length?'<details class="abw-uso"><summary>Como usar sua vela</summary><ul>'+uso.map(function(u){return '<li>'+esc(u)+'</li>';}).join('')+'</ul></details>':'');
  }
  function tela(sim){naTela=sim;if(!sim) aberta='';document.body.classList.toggle('ab-velas-tela',sim);}
  function achar(c){return dados&&dados.velas.filter(function(v){return v.codigo===c;})[0];}
  function mostrar(codigo){
    if(!dados||!dados.velas.length||!(dados.ativo||previa)) return;
    var v=codigo&&achar(codigo); aberta=v?v.codigo:''; tela(true);
    conteudo.innerHTML=v?ficha(v):lista();
    if(voltar) voltar.textContent=v?'Voltar às velas':'Voltar ao catálogo';
    document.body.classList.add('ab-info-view-active');
    history.replaceState(null,'',location.pathname+location.search+(v?'#velas-'+v.codigo:'#velas'));
    window.scrollTo(0,0);
  }
  // O botão "Voltar" é o mesmo das Informações: dentro de uma vela, volta para a lista.
  var voltarDeAntes=window.abInfoVoltar, fecharDeAntes=window.closeInfoTopic, abrirTopico=window.openInfoTopic, abrirCentral=window.openInfoHub;
  function sair(){tela(false);if(/^#velas/.test(location.hash)) history.replaceState(null,'',location.pathname+location.search);}
  window.abInfoVoltar=function(){if(naTela&&aberta) mostrar(''); else voltarDeAntes();};
  window.closeInfoTopic=function(){sair();fecharDeAntes();};
  window.openInfoTopic=function(k){tela(false);abrirTopico(k);};
  window.openInfoHub=function(){tela(false);abrirCentral();};
  conteudo.addEventListener('click',function(ev){
    var b=ev.target.closest('[data-vela-ver],[data-vela-add],[data-vela-tamanho]'); if(!b) return;
    if(b.hasAttribute('data-vela-ver')){mostrar(b.getAttribute('data-vela-ver'));return;}
    if(b.hasAttribute('data-vela-tamanho')){tamanho=b.getAttribute('data-vela-tamanho');conteudo.innerHTML=lista();return;}
    var v=achar(b.getAttribute('data-vela-add')); if(!v||!window.abAdicionarVela||!window.abAdicionarVela(v)) return;
    b.innerHTML='<i class="fa-solid fa-check"></i><span>ADICIONADO</span>';
    setTimeout(function(){if(b.isConnected) b.innerHTML='<i class="fa-solid fa-cart-plus"></i><span>ADICIONAR</span>';},1300);
  });
  function aplicar(d){
    dados=d; var ligado=!!d&&d.velas.length>0&&(d.ativo||previa);
    document.body.classList.toggle('ab-velas-on',ligado);
    if(naTela&&!ligado){window.closeInfoTopic();return;}
    var m=/^#velas(?:-(ABV\d{3}))?$/.exec(location.hash); if(ligado&&m&&!naTela) mostrar(m[1]);
  }
  window.abVelas={abrir:function(){tamanho='';mostrar('');},aplicar:function(d){d=limpar(d);if(d) aplicar(d);}};
  try{var g=limpar(JSON.parse(localStorage.getItem(GUARDA)||'null'));if(g) aplicar(g);}catch(e){}
  // Lê a planilha depois que a loja abriu, para não atrasar os perfumes. Planilha fora = última leitura boa.
  function ler(){fetch(URL_VELAS,{cache:'no-store'}).then(function(r){return r.json();}).then(function(j){var d=limpar(j);if(!d) return;try{localStorage.setItem(GUARDA,JSON.stringify(d));}catch(e){}aplicar(d);}).catch(function(){});}
  if(document.readyState==='complete') ler(); else window.addEventListener('load',ler);
})();
