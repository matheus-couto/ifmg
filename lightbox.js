/* Visualizador de imagens em tela cheia (global: Lb.abre(lista, indice, opcoes)).
   item: { bucket (padrão 'prints'), path, titulo, sub }  •  opcoes.painel(item, elemento) desenha um painel extra (ex.: avaliação). */
(function (w) {
  var lista = [], i = 0, box, op = {};
  function $(id) { return document.getElementById(id); }
  function monta() {
    box = document.createElement('div'); box.className = 'lb'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Visualizador de imagens');
    box.innerHTML = '<div class="lb-top"><div class="lb-cap"><b id="lbT"></b><span id="lbS"></span></div><a class="btn sec mini" id="lbBaixa" download>Baixar</a><a class="btn sec mini" id="lbAbre" target="_blank" rel="noopener">Abrir em nova aba</a><button class="btn mini" id="lbFecha" type="button">Fechar</button></div><button class="lb-nav ant" id="lbAnt" type="button" aria-label="Anterior">‹</button><div class="lb-img"><img id="lbImg" alt="Imagem"><p id="lbMsg"></p></div><button class="lb-nav prox" id="lbProx" type="button" aria-label="Próximo">›</button><div class="lb-extra" id="lbExtra" hidden></div><div class="lb-pos" id="lbPos"></div>';
    document.body.appendChild(box);
    $('lbFecha').addEventListener('click', fecha); $('lbAnt').addEventListener('click', function () { vai(-1); }); $('lbProx').addEventListener('click', function () { vai(1); });
    box.addEventListener('click', function (e) { if (e.target === box || e.target.className === 'lb-img') fecha(); });
    document.addEventListener('keydown', function (e) {
      if (box.hidden) return; var t = e.target && e.target.tagName;
      if (e.key === 'Escape') fecha(); else if (t !== 'TEXTAREA' && t !== 'INPUT') { if (e.key === 'ArrowLeft') vai(-1); else if (e.key === 'ArrowRight') vai(1); }
    });
  }
  function fecha() { box.hidden = true; document.body.style.overflow = ''; if (op.aoFechar) op.aoFechar(); }
  function vai(d) { if (lista.length < 2) return; i = (i + d + lista.length) % lista.length; mostra(); }
  function mostra() {
    var it = lista[i]; $('lbT').textContent = it.titulo || ''; $('lbS').textContent = it.sub || ''; $('lbPos').textContent = (i + 1) + ' de ' + lista.length;
    $('lbAnt').hidden = $('lbProx').hidden = lista.length < 2; $('lbImg').removeAttribute('src'); $('lbMsg').textContent = 'Carregando…';
    var ex = $('lbExtra'); ex.innerHTML = ''; ex.hidden = !op.painel; if (op.painel) op.painel(it, ex, i);
    var meu = i; API.url(it.bucket || 'prints', it.path).then(function (u) {
      if (meu !== i) return; $('lbImg').src = u; $('lbMsg').textContent = ''; $('lbAbre').href = u;
      $('lbBaixa').href = u + (u.indexOf('?') < 0 ? '?' : '&') + 'download=' + encodeURIComponent(API.slug((it.titulo || 'imagem') + '-' + (it.sub || '')) + '.jpg');
    }).catch(function () { $('lbMsg').textContent = 'Não foi possível abrir esta imagem.'; });
  }
  w.Lb = {
    abre: function (l, n, opcoes) { if (!box) monta(); lista = l; op = opcoes || {}; i = Math.max(0, Math.min(n || 0, l.length - 1)); box.hidden = false; document.body.style.overflow = 'hidden'; mostra(); $('lbFecha').focus(); },
    atual: function () { return lista[i]; }, indice: function () { return i; }, itens: function () { return lista; }, proximo: function () { vai(1); }
  };
})(window);
