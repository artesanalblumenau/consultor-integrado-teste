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
