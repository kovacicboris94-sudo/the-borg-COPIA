/* =====================================================================
   TEMA 2030 dei menu (src/tema-2030.css)
   - accende il tema mettendo la classe t30 su <html> (subito, prima che si veda la pagina);
     ?tema=classico nell'indirizzo lo spegne (serve per le foto prima/dopo e per tornare indietro);
   - i minigiochi aggiungono il loro stile alla pagina quando partono: il foglio del tema
     viene spostato in fondo ogni volta, cosi' a parita' di regola vince sempre il tema.
   ===================================================================== */
(function () {
  'use strict';
  var classico = false;
  try { classico = /[?&]tema=classico\b/.test(location.search); } catch (e) { /* ok */ }
  var html = document.documentElement;
  if (!classico) html.classList.add('t30');
  var TEMA = window.TEMA_2030 = {
    attivo: function () { return html.classList.contains('t30'); },
    accendi: function (si) { html.classList.toggle('t30', si !== false); },
    // rimette il foglio del tema dopo tutti gli altri stili della testa della pagina
    inFondo: function () {
      var st = document.getElementById('tema-2030'), testa = document.head;
      if (!st || !testa) return false;
      var stili = testa.querySelectorAll('style,link[rel="stylesheet"]');
      if (stili[stili.length - 1] === st) return false;
      testa.appendChild(st);
      return true;
    }
  };
  function guarda() {
    if (!document.head || !window.MutationObserver) return;
    TEMA.inFondo();
    new MutationObserver(function (cambi) {
      for (var i = 0; i < cambi.length; i++) {
        var aggiunti = cambi[i].addedNodes;
        for (var j = 0; j < aggiunti.length; j++) {
          var n = aggiunti[j];
          if (n.id !== 'tema-2030' && (n.nodeName === 'STYLE' || n.nodeName === 'LINK')) { TEMA.inFondo(); return; }
        }
      }
    }).observe(document.head, { childList: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', guarda); else guarda();
})();
