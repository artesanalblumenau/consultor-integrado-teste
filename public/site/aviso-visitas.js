// Aviso de quem abriu ?contar=nao ou ?contar=sim (Luciano 01/01/2027). Só é baixado nessa hora.
(function () {
  var textos = {
    nao: 'Pronto! Este navegador não conta mais nas visitas.',
    sim: 'Pronto! Este navegador voltou a contar nas visitas.',
    erro: 'Este navegador não deixou guardar. As visitas continuam contando.',
  };
  var a = document.createElement('div');
  a.id = 'abAvisoVisitas';
  a.setAttribute('role', 'status');
  a.textContent = textos[document.currentScript.dataset.r] || textos.erro;
  a.style.cssText = 'position:fixed;left:50%;top:40%;transform:translate(-50%,-50%);z-index:99999;width:max-content;max-width:86vw;box-sizing:border-box;padding:20px 26px;border-radius:16px;border:2px solid #e5bd67;background:#14181f;color:#fff;font:600 18px/1.45 sans-serif;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.6)';
  document.body.appendChild(a);
  setTimeout(function () { a.remove(); }, 9000);
})();
