// Casca do Fire TV: finge ser o AVPlay da Samsung (webapis.avplay) em cima do ExoPlayer
// (android/app/src/main/java/app/nyx/tv/AvPlayer.java). Injetado no index.html pelo scripts/apk.ts.
(function () {
  var native = window.NyxAvplay;
  if (!native) return;
  // TV box com Android 9 costuma ter a WebView 66, que não tem queueMicrotask (Chrome 71+):
  // o app parava no primeiro uso e o spinner da abertura girava para sempre.
  if (!window.queueMicrotask) {
    window.queueMicrotask = function (fn) {
      Promise.resolve()
        .then(fn)
        .catch(function (e) {
          setTimeout(function () {
            throw e;
          });
        });
    };
  }
  // A WebView da Amazon (v132, Fire OS 7) não inicia worker direto de file://: o pedido é abortado sem
  // erro e toda chamada de dados fica sem resposta. Criado de uma cópia em memória (blob:), funciona.
  window.NyxWorkerUrl = function (url) {
    if (url.indexOf('blob:') === 0) return url;
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, false);
    xhr.send();
    return URL.createObjectURL(new Blob([xhr.responseText], { type: 'text/javascript' }));
  };

  // Também é do Chrome 71: sem ela a tela de Ajustes quebra no "sincronizado há 2 h".
  if (window.Intl && !window.Intl.RelativeTimeFormat) {
    window.Intl.RelativeTimeFormat = function (locale) {
      var lang = String(locale).slice(0, 2);
      var words = {
        pt: { now: 'agora', past: 'há {n}', future: 'em {n}', day: ['dia', 'dias'] },
        es: { now: 'ahora', past: 'hace {n}', future: 'dentro de {n}', day: ['día', 'días'] },
        en: { now: 'now', past: '{n} ago', future: 'in {n}', day: ['day', 'days'] },
      };
      var w = words[lang] || words.en;
      this.format = function (value, unit) {
        if (!value) return w.now;
        var n = Math.abs(value);
        var amount = n + ' ' + (unit === 'minute' ? 'min' : unit === 'hour' ? 'h' : w.day[n === 1 ? 0 : 1]);
        return (value < 0 ? w.past : w.future).replace('{n}', amount);
      };
    };
  }

  // O teclado do Fire TV fecha e deixa o campo selecionado, e o app ignora as setas enquanto há um
  // campo selecionado. Com o teclado aberto as setas não chegam aqui: se chegou uma, ele já fechou.
  window.addEventListener(
    'keydown',
    function (e) {
      var el = document.activeElement;
      if (e.keyCode >= 37 && e.keyCode <= 40 && el && el.tagName === 'INPUT') el.blur();
    },
    true,
  );

  var session = 0;
  var listener = {};
  var onPrepared = null;
  var onFailed = null;
  var onSeeked = null;

  function forget() {
    session++;
    listener = {};
    onPrepared = onFailed = onSeeked = null;
  }

  window.webapis = {
    avplay: {
      open: function (url) {
        forget();
        native.open(session, url);
      },
      close: function () {
        forget();
        native.stop();
      },
      stop: function () {
        native.stop();
      },
      play: function () {
        native.play();
      },
      pause: function () {
        native.pause();
      },
      prepareAsync: function (ok, err) {
        onPrepared = ok;
        onFailed = err;
        native.prepare();
      },
      seekTo: function (ms, ok) {
        onSeeked = ok || null;
        native.seekTo(ms);
      },
      // o vídeo é sempre em tela cheia
      setDisplayRect: function () {},
      setDisplayMethod: function (mode) {
        native.setDisplayMethod(mode);
      },
      setListener: function (l) {
        listener = l;
      },
      setBufferingParam: function (option, unit, amount) {
        native.setBuffer(amount);
      },
      getCurrentTime: function () {
        return native.getCurrentTime();
      },
      getDuration: function () {
        return native.getDuration();
      },
      getState: function () {
        return native.getState();
      },
      getTotalTrackInfo: function () {
        return JSON.parse(native.getTotalTrackInfo());
      },
      getCurrentStreamInfo: function () {
        return JSON.parse(native.getCurrentStreamInfo());
      },
      setSelectTrack: function (type, index) {
        native.setSelectTrack(type, index);
      },
      setSilentSubtitle: function (silent) {
        native.setSilentSubtitle(silent);
      },
    },
  };

  // chamado pela MainActivity; `id` velho = vídeo que já foi trocado, ignora
  window.__nyx = {
    prepared: function (id) {
      if (id === session && onPrepared) onPrepared();
    },
    failed: function (id, msg) {
      if (id === session && onFailed) onFailed(msg);
    },
    seeked: function (id) {
      if (id !== session || !onSeeked) return;
      var ok = onSeeked;
      onSeeked = null;
      ok();
    },
    time: function (id, ms) {
      if (id === session && listener.oncurrentplaytime) listener.oncurrentplaytime(ms);
    },
    event: function (id, name, a, b) {
      if (id === session && listener[name]) listener[name](a, b);
    },
    key: function (type, code, repeat) {
      var e = new KeyboardEvent(type, { bubbles: true, cancelable: true, repeat: repeat });
      Object.defineProperty(e, 'keyCode', { value: code });
      (document.activeElement || document.body).dispatchEvent(e);
    },
  };

  window.close = function () {
    window.NyxShell.exit();
  };
})();
