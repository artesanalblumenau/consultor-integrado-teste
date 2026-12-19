/* TEMA DE CARNAVAL (rascunho para PRÉVIA, 19/12/2026) — mesma ideia do tema de Natal:
   faixa no topo, confete caindo, serpentina embaixo do menu e máscara no canto de cada card. */
(function () {
  var css = [
    "#ab-carnaval-faixa{position:relative;z-index:41;text-align:center;padding:9px 14px;font-family:'Cinzel',Georgia,serif;font-weight:600;",
    "font-size:11.5px;letter-spacing:.24em;text-transform:uppercase;color:#FFE9A8;text-shadow:0 1px 2px rgba(0,0,0,.6);",
    "border-bottom:1px solid rgba(197,160,89,.75);",
    "background:radial-gradient(circle at 6% 40%,#ff2e88 0 2px,transparent 3px),radial-gradient(circle at 14% 70%,#ffd23f 0 2px,transparent 3px),",
    "radial-gradient(circle at 23% 30%,#00c48c 0 2px,transparent 3px),radial-gradient(circle at 77% 65%,#2ec4ff 0 2px,transparent 3px),",
    "radial-gradient(circle at 86% 35%,#ff2e88 0 2px,transparent 3px),radial-gradient(circle at 94% 70%,#ffd23f 0 2px,transparent 3px),",
    "linear-gradient(90deg,#160827 0%,#3b0d4f 35%,#4a0f3a 65%,#160827 100%)}",
    "@media(max-width:639px){#ab-carnaval-faixa{font-size:9.5px;letter-spacing:.14em;padding:7px 10px}}",
    "#ab-carnaval-confete{position:fixed;inset:0;pointer-events:none;z-index:54}",
    ".ab-carnaval-on header{position:relative}",
    ".ab-carnaval-on header::after{content:'';position:absolute;left:0;right:0;bottom:-7px;height:14px;pointer-events:none;z-index:3;",
    "background:url(\"SERPENTINA\") 0 0/120px 14px repeat-x}",
    ".ab-carnaval-on #perfumesListContainer>*{position:relative}",
    ".ab-carnaval-on #perfumesListContainer>*::after{content:'';position:absolute;top:-14px;right:16px;width:62px;height:40px;",
    "background:url(\"MASCARA\") center/contain no-repeat;pointer-events:none;z-index:3;filter:drop-shadow(0 3px 3px rgba(0,0,0,.45))}",
    ".ab-carnaval-on .filter-btn.bg-brand-gold{box-shadow:0 0 0 1px rgba(223,192,131,.6),0 4px 20px rgba(123,47,247,.55)}"
  ].join("");
  var serp = "data:image/svg+xml," + encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 14'>" +
    "<path d='M0 7 C10 0 20 0 30 7 S50 14 60 7 S80 0 90 7 S110 14 120 7' stroke='#ff2e88' stroke-width='2.2' fill='none'/>" +
    "<path d='M0 9 C10 2 20 2 30 9 S50 16 60 9 S80 2 90 9 S110 16 120 9' stroke='#ffd23f' stroke-width='1.6' fill='none' opacity='.9'/>" +
    "<path d='M0 5 C10 12 20 12 30 5 S50 -2 60 5 S80 12 90 5 S110 -2 120 5' stroke='#2ec4ff' stroke-width='1.4' fill='none' opacity='.85'/></svg>");
  var masc = "data:image/svg+xml," + encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 124 80'>" +
    "<defs><linearGradient id='o' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#f6dc96'/><stop offset='1' stop-color='#b8893a'/></linearGradient>" +
    "<linearGradient id='r' x1='0' y1='0' x2='1' y2='0'><stop offset='0' stop-color='#6a1bb5'/><stop offset='1' stop-color='#c2186b'/></linearGradient></defs>" +
    "<path d='M88 30 C92 10 104 2 118 2 C108 10 104 20 100 32Z' fill='#00c48c'/>" +
    "<path d='M84 32 C84 14 92 4 104 0 C98 12 96 22 94 34Z' fill='#ffd23f'/>" +
    "<path d='M80 34 C76 18 80 6 88 0 C88 14 90 24 90 36Z' fill='#ff2e88'/>" +
    "<path d='M8 40 C10 28 30 24 46 30 C54 33 58 36 62 36 C66 36 70 33 78 30 C94 24 114 28 116 40 C118 56 100 70 84 66 C74 64 68 56 62 56 C56 56 50 64 40 66 C24 70 6 56 8 40Z' fill='url(#r)' stroke='url(#o)' stroke-width='3'/>" +
    "<path d='M24 44 C30 36 42 36 48 44 C42 50 30 50 24 44Z' fill='#160827'/>" +
    "<path d='M76 44 C82 36 94 36 100 44 C94 50 82 50 76 44Z' fill='#160827'/>" +
    "<circle cx='62' cy='46' r='3' fill='#ffd23f'/><circle cx='16' cy='52' r='2' fill='#fff3c4'/><circle cx='108' cy='52' r='2' fill='#fff3c4'/></svg>");
  var st = document.createElement("style");
  st.textContent = css.replace("SERPENTINA", serp).replace("MASCARA", masc);
  document.head.appendChild(st);
  document.documentElement.classList.add("ab-carnaval-on");
  var f = document.createElement("div");
  f.id = "ab-carnaval-faixa"; f.textContent = "✦ Carnaval Artesanal ✦ Perfumes para brilhar na folia ✦";
  document.body.insertBefore(f, document.body.firstChild);
  var c = document.createElement("canvas"); c.id = "ab-carnaval-confete";
  c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
  var g = c.getContext("2d"), cores = ["#ff2e88", "#ffd23f", "#00c48c", "#2ec4ff", "#b06bff", "#f6dc96"];
  var n = innerWidth < 640 ? 45 : 90;
  for (var i = 0; i < n; i++) {
    g.save(); g.translate(Math.random() * c.width, Math.random() * c.height); g.rotate(Math.random() * 6.28);
    g.fillStyle = cores[i % cores.length]; g.globalAlpha = .85;
    if (i % 3 === 0) { g.beginPath(); g.arc(0, 0, 3, 0, 6.28); g.fill(); } else g.fillRect(-4, -2, 8, 4);
    g.restore();
  }
})();
/* Elementos que passam (para a PRÉVIA ficam parados no meio da passagem). */
window.abCarnaval = (function () {
  var cel = innerWidth < 640;
  var st = document.createElement("style");
  st.textContent = [
    ".abc-voo{position:fixed;z-index:46;pointer-events:none;filter:drop-shadow(0 8px 12px rgba(0,0,0,.5))}",
    ".abc-trio{position:fixed;bottom:8px;z-index:46;pointer-events:none;filter:drop-shadow(0 8px 14px rgba(0,0,0,.55))}",
    ".abc-trio .abc-masc{position:absolute;border-radius:50%}",
    ".abc-nota{position:absolute;font:700 22px/1 Georgia,serif;color:#ffd23f;text-shadow:0 2px 4px rgba(0,0,0,.6)}",
    ".abc-burst{position:absolute;pointer-events:none;z-index:60}"
  ].join("");
  document.head.appendChild(st);
  var mascaraGrande = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 124 80' width='100%'>" +
    "<defs><linearGradient id='o2' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#f6dc96'/><stop offset='1' stop-color='#b8893a'/></linearGradient>" +
    "<linearGradient id='r2' x1='0' y1='0' x2='1' y2='0'><stop offset='0' stop-color='#6a1bb5'/><stop offset='1' stop-color='#c2186b'/></linearGradient></defs>" +
    "<path d='M88 30 C92 10 104 2 118 2 C108 10 104 20 100 32Z' fill='#00c48c'/><path d='M84 32 C84 14 92 4 104 0 C98 12 96 22 94 34Z' fill='#ffd23f'/>" +
    "<path d='M80 34 C76 18 80 6 88 0 C88 14 90 24 90 36Z' fill='#ff2e88'/>" +
    "<path d='M8 40 C10 28 30 24 46 30 C54 33 58 36 62 36 C66 36 70 33 78 30 C94 24 114 28 116 40 C118 56 100 70 84 66 C74 64 68 56 62 56 C56 56 50 64 40 66 C24 70 6 56 8 40Z' fill='url(#r2)' stroke='url(#o2)' stroke-width='3'/>" +
    "<path d='M24 44 C30 36 42 36 48 44 C42 50 30 50 24 44Z' fill='#160827'/><path d='M76 44 C82 36 94 36 100 44 C94 50 82 50 76 44Z' fill='#160827'/>" +
    "<path d='M8 44 C-2 52 -2 66 6 74' stroke='#f6dc96' stroke-width='2' fill='none'/><circle cx='6' cy='74' r='3' fill='#f6dc96'/>" +
    "<circle cx='62' cy='46' r='3' fill='#ffd23f'/></svg>";
  function mascara(xPct, yPx) {
    var w = cel ? 120 : 190;
    var d = document.createElement("div"); d.className = "abc-voo";
    d.style.cssText = "left:" + xPct + "%;top:" + yPx + "px;width:" + w + "px;transform:rotate(-8deg)";
    d.innerHTML = mascaraGrande; document.body.appendChild(d);
    // rastro de confete atrás
    var cores = ["#ff2e88", "#ffd23f", "#00c48c", "#2ec4ff", "#b06bff"];
    for (var i = 0; i < 26; i++) {
      var s = document.createElement("div"); s.className = "abc-voo";
      var dx = -(20 + i * (cel ? 6 : 10)), dy = (Math.random() - .3) * 40 + i * 1.5;
      s.style.cssText = "left:calc(" + xPct + "% + " + dx + "px);top:" + (yPx + w * .3 + dy) + "px;width:" + (i % 3 ? 8 : 6) + "px;height:" + (i % 3 ? 4 : 6) + "px;" +
        "background:" + cores[i % 5] + ";border-radius:" + (i % 3 ? "1px" : "50%") + ";opacity:" + (1 - i / 30) + ";transform:rotate(" + (i * 37) + "deg)";
      document.body.appendChild(s);
    }
  }
  function trio(xPct, mascoteSrc) {
    var w = cel ? 230 : 340;
    var d = document.createElement("div"); d.className = "abc-trio";
    d.style.cssText = "left:" + xPct + "%;width:" + w + "px;height:" + (w * .78) + "px";
    d.innerHTML =
      "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 340 160' style='position:absolute;left:0;bottom:0;width:100%'>" +
      "<defs><linearGradient id='tb' x1='0' y1='0' x2='1' y2='0'><stop offset='0' stop-color='#4a12a0'/><stop offset='1' stop-color='#b0125e'/></linearGradient>" +
      "<linearGradient id='tg' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#f6dc96'/><stop offset='1' stop-color='#b8893a'/></linearGradient></defs>" +
      "<rect x='10' y='40' width='250' height='88' rx='10' fill='url(#tb)' stroke='url(#tg)' stroke-width='3'/>" +
      "<path d='M260 70 L300 70 L326 98 L326 128 L260 128Z' fill='#7b1fa2' stroke='url(#tg)' stroke-width='3'/>" +
      "<path d='M270 78 L296 78 L314 98 L270 98Z' fill='#bfe6ff' opacity='.85'/>" +
      "<rect x='24' y='54' width='40' height='60' rx='6' fill='#160827'/><circle cx='44' cy='72' r='11' fill='#2b1240' stroke='#f6dc96' stroke-width='2'/><circle cx='44' cy='100' r='7' fill='#2b1240' stroke='#f6dc96' stroke-width='2'/>" +
      "<rect x='206' y='54' width='40' height='60' rx='6' fill='#160827'/><circle cx='226' cy='72' r='11' fill='#2b1240' stroke='#f6dc96' stroke-width='2'/><circle cx='226' cy='100' r='7' fill='#2b1240' stroke='#f6dc96' stroke-width='2'/>" +
      "<text x='135' y='96' text-anchor='middle' font-family='Cinzel,Georgia,serif' font-weight='700' font-size='30' fill='url(#tg)'>AB</text>" +
      "<text x='135' y='116' text-anchor='middle' font-family='Georgia,serif' font-size='11' fill='#FFE9A8' letter-spacing='2'>BLOCO DA ARTESANAL</text>" +
      "<path d='M10 44 Q40 30 70 44 T130 44 T190 44 T250 44' stroke='#ffd23f' stroke-width='3' fill='none'/>" +
      "<circle cx='30' cy='37' r='4' fill='#ff2e88'/><circle cx='90' cy='37' r='4' fill='#00c48c'/><circle cx='150' cy='37' r='4' fill='#2ec4ff'/><circle cx='210' cy='37' r='4' fill='#ffd23f'/>" +
      "<circle cx='70' cy='134' r='18' fill='#111' stroke='#f6dc96' stroke-width='3'/><circle cx='70' cy='134' r='6' fill='#f6dc96'/>" +
      "<circle cx='200' cy='134' r='18' fill='#111' stroke='#f6dc96' stroke-width='3'/><circle cx='200' cy='134' r='6' fill='#f6dc96'/>" +
      "<circle cx='296' cy='134' r='18' fill='#111' stroke='#f6dc96' stroke-width='3'/><circle cx='296' cy='134' r='6' fill='#f6dc96'/></svg>" +
      "<img class='abc-masc' src='" + mascoteSrc + "' style='left:" + (w * .27) + "px;bottom:" + (w * .36) + "px;width:" + (w * .36) + "px'>" +
      "<span class='abc-nota' style='left:" + (w * .08) + "px;bottom:" + (w * .62) + "px'>♪</span>" +
      "<span class='abc-nota' style='left:" + (w * .7) + "px;bottom:" + (w * .66) + "px;font-size:28px'>♫</span>" +
      "<span class='abc-nota' style='left:" + (w * .82) + "px;bottom:" + (w * .5) + "px;color:#ff2e88'>♪</span>";
    document.body.appendChild(d);
  }
  function estouro(el) {
    var r = el.getBoundingClientRect(), cores = ["#ff2e88", "#ffd23f", "#00c48c", "#2ec4ff", "#b06bff", "#f6dc96"];
    var cx = r.left + r.width / 2 + scrollX, cy = r.top + r.height / 2 + scrollY;
    for (var i = 0; i < 34; i++) {
      var a = (i / 34) * 6.28, dist = 30 + (i % 4) * 16;
      var s = document.createElement("div"); s.className = "abc-burst";
      s.style.cssText = "left:" + (cx + Math.cos(a) * dist) + "px;top:" + (cy + Math.sin(a) * dist * .8) + "px;width:" + (i % 3 ? 9 : 6) + "px;height:" + (i % 3 ? 4 : 6) + "px;" +
        "background:" + cores[i % 6] + ";border-radius:" + (i % 3 ? "1px" : "50%") + ";transform:rotate(" + (i * 29) + "deg)";
      document.body.appendChild(s);
    }
  }
  return { mascara: mascara, trio: trio, estouro: estouro };
})();
