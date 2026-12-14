/* Tema claro/escuro: segue o aparelho na primeira visita e lembra a escolha. */
(function () {
  var K = 'aula-tema', r = document.documentElement;
  function lê() { try { return localStorage.getItem(K); } catch (e) { return null; } }
  function sistema() { return window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro'; }
  function aplica(t) {
    if (t === 'escuro') r.setAttribute('data-tema', 'escuro'); else r.removeAttribute('data-tema');
    var m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', t === 'escuro' ? '#0B1211' : '#0F6B63');
    document.querySelectorAll('.tm').forEach(function (b) {
      b.setAttribute('aria-pressed', t === 'escuro');
      b.innerHTML = (t === 'escuro' ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg><span>Claro</span>' : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg><span>Escuro</span>');
      b.title = t === 'escuro' ? 'Mudar para o tema claro' : 'Mudar para o tema escuro';
    });
  }
  var atual = lê() || sistema();
  aplica(atual);
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.top .w').forEach(function (w) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'tm'; w.appendChild(b);
      b.addEventListener('click', function () {
        atual = atual === 'escuro' ? 'claro' : 'escuro';
        try { localStorage.setItem(K, atual); } catch (e) {}
        aplica(atual);
      });
    });
    aplica(atual);
  });
})();
