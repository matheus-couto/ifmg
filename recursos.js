/* Aba Recursos do aluno: links úteis por categoria, com busca e filtro por aula. */
(function (w) {
  var esc = API.esc, lista = null, aulas = [], cat = '', ligado = false;
  function $(id) { return document.getElementById(id); }
  function icone(u) {
    if (/youtube\.com|youtu\.be|vimeo\.com/i.test(u)) return '▶️';
    if (/flutterflow\.io/i.test(u)) return '🧩';
    if (/docs|documenta|wcag|w3c/i.test(u)) return '📘';
    return '🔗';
  }
  function dominio(u) { return String(u).replace(/^https?:\/\//i, '').replace(/^www\./, '').split('/')[0]; }
  function nomeAula(id) { var a = aulas.filter(function (x) { return x.id === id; })[0]; return a ? a.data.split('-').reverse().slice(0, 2).join('/') + ' • ' + a.titulo : ''; }
  function desenha() {
    if (lista === null) return;
    var q = ($('rbusca').value || '').trim().toLowerCase(), au = $('raula').value;
    var cats = []; lista.forEach(function (r) { if (cats.indexOf(r.categoria) < 0) cats.push(r.categoria); });
    if (cat && cats.indexOf(cat) < 0) cat = '';
    $('rcats').innerHTML = cats.length > 1 ? '<button type="button" data-c=""' + (cat ? '' : ' class="on"') + '>Todos</button>' + cats.map(function (c) { return '<button type="button" data-c="' + esc(c) + '"' + (cat === c ? ' class="on"' : '') + '>' + esc(c) + '</button>'; }).join('') : '';
    var l = lista.filter(function (r) {
      if (cat && r.categoria !== cat) return false; if (au && r.aula_id !== au) return false;
      return !q || (r.titulo + ' ' + (r.descricao || '') + ' ' + r.categoria + ' ' + r.url).toLowerCase().indexOf(q) >= 0;
    });
    if (!lista.length) { $('rlista').innerHTML = '<div class="card vazio-g"><div class="vz">📚</div><h3>Nenhum recurso ainda</h3><p>O professor ainda não cadastrou links aqui.</p></div>'; return; }
    if (!l.length) { $('rlista').innerHTML = '<div class="card vazio-g"><div class="vz">🔍</div><h3>Nada encontrado</h3><p>Tente outra palavra ou limpe os filtros.</p></div>'; return; }
    var gr = {}, ord = []; l.forEach(function (r) { if (!gr[r.categoria]) { gr[r.categoria] = []; ord.push(r.categoria); } gr[r.categoria].push(r); });
    $('rlista').innerHTML = ord.map(function (c) {
      return '<div class="card"><h3 style="margin-bottom:8px">' + esc(c) + '</h3>' + gr[c].map(function (r) {
        return '<a class="rec" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer"><span class="rec-i" aria-hidden="true">' + icone(r.url) + '</span><span class="rec-t"><b>' + esc(r.titulo) + '</b>' + (r.descricao ? '<small>' + esc(r.descricao) + '</small>' : '') + '<small class="rec-d">' + esc(dominio(r.url)) + (r.aula_id && nomeAula(r.aula_id) ? ' • Aula ' + esc(nomeAula(r.aula_id)) : '') + '</small></span><span class="rec-s" aria-hidden="true">↗</span></a>';
      }).join('') + '</div>';
    }).join('');
  }
  function popAulas() {
    var usadas = {}; (lista || []).forEach(function (r) { if (r.aula_id) usadas[r.aula_id] = 1; });
    var sel = $('raula'), cur = sel.value, l = aulas.filter(function (a) { return usadas[a.id]; });
    sel.innerHTML = '<option value="">Todas as aulas</option>' + l.map(function (a) { return '<option value="' + a.id + '">' + esc(nomeAula(a.id)) + '</option>'; }).join('');
    sel.value = usadas[cur] ? cur : ''; sel.hidden = !l.length;
  }
  function liga() {
    if (ligado) return; ligado = true;
    $('rbusca').addEventListener('input', desenha); $('raula').addEventListener('change', desenha);
    $('rcats').addEventListener('click', function (e) { var b = e.target.closest('button[data-c]'); if (b) { cat = b.getAttribute('data-c'); desenha(); } });
  }
  w.Recursos = {
    abre: function (as) {
      liga(); aulas = as || [];
      API.listar('recursos', 'select=*&visivel=eq.true&order=ordem.asc,criado_em.asc').then(function (l) { lista = l || []; popAulas(); desenha(); })
        .catch(function (e) { if (lista === null) $('rlista').innerHTML = '<div class="card"><p class="msg err">Não foi possível carregar os recursos (' + esc(e.message) + ').</p></div>'; });
    }
  };
})(window);
