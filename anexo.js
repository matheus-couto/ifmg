/* Botões de anexo: troca o campo de arquivo nativo por uma área clicável que também aceita arrastar e soltar. */
(function () {
  var ICONE = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>';
  function tam(b) { return b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function monta(inp) {
    if (inp.getAttribute('data-anexo')) return; inp.setAttribute('data-anexo', '1');
    var img = /image/.test(inp.accept || ''), multi = inp.multiple;
    var t1 = inp.getAttribute('data-rotulo') || (img ? (multi ? 'Escolher imagens' : 'Escolher imagem') : 'Escolher arquivo');
    var t2 = inp.getAttribute('data-dica') || (img ? 'ou arraste aqui' + (multi ? ' (até 3)' : '') : 'ou arraste aqui');
    var lab = document.createElement('label'); lab.className = 'drop'; lab.setAttribute('data-id', inp.id || '');
    inp.parentNode.insertBefore(lab, inp); lab.appendChild(inp); inp.classList.add('sr');
    var vis = document.createElement('span'); vis.className = 'drop-in';
    vis.innerHTML = '<span class="drop-ic">' + ICONE + '</span><span class="drop-tx"><b>' + esc(t1) + '</b><small>' + esc(t2) + '</small></span>';
    lab.appendChild(vis);
    var x = document.createElement('button'); x.type = 'button'; x.className = 'drop-x'; x.textContent = 'Remover'; x.hidden = true; if (!inp.hasAttribute('data-sem-remover')) lab.parentNode.insertBefore(x, lab.nextSibling);
    function atualiza() {
      var f = inp.files || [], tem = f.length > 0; lab.classList.toggle('tem', tem); x.hidden = !tem;
      if (!tem) { vis.querySelector('.drop-tx').innerHTML = '<b>' + esc(t1) + '</b><small>' + esc(t2) + '</small>'; return; }
      var nome = f.length === 1 ? f[0].name : f.length + ' arquivos escolhidos', soma = 0; for (var i = 0; i < f.length; i++) soma += f[i].size;
      vis.querySelector('.drop-tx').innerHTML = '<b>' + esc(nome) + '</b><small>' + tam(soma) + ' • toque para trocar</small>';
    }
    inp.addEventListener('change', atualiza);
    x.addEventListener('click', function () { inp.value = ''; inp.dispatchEvent(new Event('change', { bubbles: true })); });
    ['dragenter', 'dragover'].forEach(function (n) { lab.addEventListener(n, function (e) { e.preventDefault(); lab.classList.add('sobre'); }); });
    ['dragleave', 'drop'].forEach(function (n) { lab.addEventListener(n, function (e) { e.preventDefault(); lab.classList.remove('sobre'); }); });
    lab.addEventListener('drop', function (e) {
      var f = e.dataTransfer && e.dataTransfer.files; if (!f || !f.length) return;
      try { inp.files = f; } catch (err) { return; }
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    });
    atualiza();
  }
  function varre() { document.querySelectorAll('input[type=file]:not([data-anexo])').forEach(monta); }
  document.addEventListener('DOMContentLoaded', function () { varre(); new MutationObserver(varre).observe(document.body, { childList: true, subtree: true }); });
})();
