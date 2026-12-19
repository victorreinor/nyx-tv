// Casca da LG (webOS): só o que o <video> do navegador não resolve sozinho. Injetado no index.html por scripts/webos.ts.
(function () {
  // Worker criado de uma cópia em memória (blob:), como no Fire TV: não depende de a TV aceitar worker direto de file://.
  // Se a leitura síncrona do arquivo for recusada, devolve o endereço original e o app tenta do jeito normal.
  window.NyxWorkerUrl = function (url) {
    if (url.indexOf('blob:') === 0) return url;
    try {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', url, false);
      xhr.send();
      if (xhr.responseText) return URL.createObjectURL(new Blob([xhr.responseText], { type: 'text/javascript' }));
    } catch (e) {
      console.warn('[webos] worker direto: ' + e);
    }
    return url;
  };

  // Magic Remote (ponteiro): o app só entende teclas e o foco anda por índice, então o OK do ponteiro (um clique
  // de mouse) e a roda não faziam nada. Aqui o clique vira setas até o foco cobrir o ponto clicado, e então OK;
  // a roda vira ▲▼. Nenhuma tela muda: tudo passa pelo mesmo caminho das teclas do controle.
  function press(code) {
    var e = new KeyboardEvent('keydown', { bubbles: true, cancelable: true });
    Object.defineProperty(e, 'keyCode', { value: code });
    document.dispatchEvent(e);
  }
  function sleep(ms) {
    return new Promise(function (r) {
      setTimeout(r, ms);
    });
  }
  var walking = false;
  document.addEventListener(
    'click',
    function (e) {
      if (walking || e.isTrusted === false) return;
      walking = true;
      var x = e.clientX;
      var y = e.clientY;
      (async function () {
        var last = null;
        var stuck = 0;
        for (var step = 0; step < 80; step++) {
          var f = document.querySelector('.is-focused');
          if (!f) {
            press(13); // sem foco visível (ex.: player): OK
            return;
          }
          var r = f.getBoundingClientRect();
          // o foco aumenta o item (scale ~1,08): tolera uma folga pequena
          var pad = 6;
          if (x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad) {
            press(13);
            return;
          }
          if (f === last) {
            if (++stuck >= 2) return; // as setas não levam a lugar nenhum: clicou fora de algo clicável
          } else {
            stuck = 0;
          }
          last = f;
          if (y < r.top) press(38);
          else if (y > r.bottom) press(40);
          else if (x < r.left) press(37);
          else press(39);
          await sleep(40);
        }
      })().then(
        function () {
          walking = false;
        },
        function () {
          walking = false;
        },
      );
    },
    true,
  );

  var wheelAt = 0;
  document.addEventListener(
    'wheel',
    function (e) {
      var now = Date.now();
      if (now - wheelAt < 140 || !e.deltaY) return;
      wheelAt = now;
      press(e.deltaY > 0 ? 40 : 38);
    },
    true,
  );
})();
