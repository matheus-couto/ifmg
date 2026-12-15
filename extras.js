/* Início do aluno: avisos do professor, presença, termômetro da aula e pedidos de ajuste nos prints. */
(function (w) {
  var esc = API.esc, U, aulas = [], abreAtiv = null, lidos = {}, mostraLidos = false;
  function $(id) { return document.getElementById(id); }
  function hojeISO() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function chaveLidos() { return 'avisos-lidos-' + U.id; }
  function lerLidos() { try { lidos = JSON.parse(localStorage.getItem(chaveLidos()) || '{}'); } catch (e) { lidos = {}; } }
  function gravaLidos() { try { localStorage.setItem(chaveLidos(), JSON.stringify(lidos)); } catch (e) {} }
  var dados = { avisos: [], pres: {}, fb: {}, ajustes: [] };
  function carrega() {
    return Promise.all([
      API.listar('avisos', 'select=*&order=criado_em.desc&limit=30'),
      API.listar('presencas', 'select=aula_id,criado_em'),
      API.listar('feedback_aula', 'select=aula_id,nivel,comentario'),
      API.listar('avaliacoes', 'select=resultado_id,status,comentario'),
      API.listar('resultados', 'tipo=eq.print&select=id,ref,criado_em&order=criado_em.desc&limit=500')
    ]).then(function (r) {
      dados.avisos = (r[0] || []).sort(function (a, b) { return a.fixado !== b.fixado ? (a.fixado ? -1 : 1) : (a.criado_em < b.criado_em ? 1 : -1); });
      dados.pres = {}; (r[1] || []).forEach(function (p) { dados.pres[p.aula_id] = p; });
      dados.fb = {}; (r[2] || []).forEach(function (f) { dados.fb[f.aula_id] = f; });
      var av = {}; (r[3] || []).forEach(function (a) { av[a.resultado_id] = a; });
      var vistos = {}; dados.ajustes = [];
      (r[4] || []).forEach(function (p) { if (vistos[p.ref]) return; vistos[p.ref] = 1; var a = av[p.id]; if (a && a.status === 'ajustar') dados.ajustes.push({ ref: p.ref, comentario: a.comentario }); });
      desenha();
    }).catch(function () { $('avisos').innerHTML = ''; });
  }
  function desenha() { lerLidos(); desenhaAvisos(); desenhaHoje(); desenhaAjustes(); }
  function desenhaAvisos() {
    var novos = dados.avisos.filter(function (a) { return !lidos[a.id]; }), velhos = dados.avisos.filter(function (a) { return lidos[a.id]; });
    var l = mostraLidos ? dados.avisos : novos;
    var h = l.map(function (a) {
      return '<div class="aviso-p' + (a.fixado ? ' fixo' : '') + (lidos[a.id] ? ' lido' : '') + '"><div class="ap-ic">' + (a.fixado ? '📌' : '📣') + '</div><div class="ap-tx"><b>' + esc(a.titulo) + '</b><small>' + API.tempo(a.criado_em) + '</small>' + (a.texto ? '<p>' + esc(a.texto) + '</p>' : '') + '</div>' + (lidos[a.id] ? '' : '<button type="button" class="btn sec mini" data-lido="' + a.id + '">Entendi</button>') + '</div>';
    }).join('');
    if (velhos.length) h += '<button type="button" class="link" id="avTodos">' + (mostraLidos ? 'Esconder avisos já lidos' : 'Ver avisos já lidos (' + velhos.length + ')') + '</button>';
    $('avisos').innerHTML = h;
  }
  function desenhaAjustes() {
    var el = $('ajustes'); if (!dados.ajustes.length) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    el.innerHTML = '<div class="aviso-p ajuste"><div class="ap-ic">🛠️</div><div class="ap-tx"><b>O professor pediu ajustes no seu print</b>' + dados.ajustes.map(function (a) { return '<p>' + esc(rot(a.ref)) + (a.comentario ? ': “' + esc(a.comentario) + '”' : '') + ' <button type="button" class="link" data-ajusta="' + esc(a.ref) + '">Ver agora</button></p>'; }).join('') + '</div></div>';
  }
  function rot(r) { return r === 'ex1' ? 'Montagem 1' : r === 'ex2' ? 'Montagem 2' : r; }
  function desenhaHoje() {
    var au = aulas.filter(function (a) { return a.data === hojeISO(); })[0], el = $('hoje');
    if (!au) { el.hidden = true; return; }
    el.hidden = false;
    var p = dados.pres[au.id], f = dados.fb[au.id];
    var h = '<div class="hoje-t"><div><span class="chip hoje">Aula de hoje</span><h3>' + esc(au.titulo) + '</h3></div>';
    h += p ? '<div class="pres ok">✓ Presença registrada às ' + new Date(p.criado_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + '</div>' : '<button type="button" class="btn" id="presBtn" style="margin:0">Estou presente</button>';
    h += '</div><div class="term"><b>Como está sendo a aula?</b><div class="term-op" role="group" aria-label="Como está sendo a aula">' +
      [[1, '😕', 'Estou perdido(a)'], [2, '🙂', 'Mais ou menos'], [3, '😀', 'Entendi bem']].map(function (o) { return '<button type="button" class="tm-b' + (f && f.nivel === o[0] ? ' on' : '') + '" data-nivel="' + o[0] + '" aria-pressed="' + !!(f && f.nivel === o[0]) + '"><span>' + o[1] + '</span>' + o[2] + '</button>'; }).join('') +
      '</div><div class="term-c" id="termC"' + (f || w._nivelTmp ? '' : ' hidden') + '><textarea id="termT" maxlength="500" rows="2" placeholder="Quer contar o motivo? (opcional, só o professor vê)">' + esc(f && f.comentario || '') + '</textarea><button type="button" class="btn sec mini" id="termEnv">' + (f ? 'Atualizar resposta' : 'Enviar') + '</button></div>' + (f ? '<small class="term-ok">Resposta enviada. Você pode mudar até o fim da aula.</small>' : '') + '</div>';
    el.innerHTML = '<div class="card hojec" data-aula="' + au.id + '">' + h + '</div>';
  }
  function clique(ev) {
    var t = ev.target.closest('[data-lido],#avTodos,[data-ajusta],#presBtn,[data-nivel],#termEnv'); if (!t) return;
    if (t.hasAttribute('data-lido')) { lidos[t.getAttribute('data-lido')] = 1; gravaLidos(); desenhaAvisos(); }
    else if (t.id === 'avTodos') { mostraLidos = !mostraLidos; desenhaAvisos(); }
    else if (t.hasAttribute('data-ajusta')) { if (abreAtiv) abreAtiv(t.getAttribute('data-ajusta')); }
    else {
      var au = aulas.filter(function (a) { return a.data === hojeISO(); })[0]; if (!au) return;
      if (t.id === 'presBtn') { t.disabled = true; API.inserirIgnora('presencas', { aula_id: au.id, user_id: U.id }).then(function () { dados.pres[au.id] = { aula_id: au.id, criado_em: new Date().toISOString() }; desenhaHoje(); API.toast('Presença registrada ✓'); }).catch(function (e) { t.disabled = false; API.toast('Não foi possível registrar: ' + e.message, 'err'); }); }
      else if (t.hasAttribute('data-nivel')) { w._nivelTmp = +t.getAttribute('data-nivel'); var ant = dados.fb[au.id] || {}, tx = $('termT'); dados.fb[au.id] = { aula_id: au.id, nivel: w._nivelTmp, comentario: tx ? tx.value.trim() : (ant.comentario || '') }; envia(au, true); }
      else if (t.id === 'termEnv') { var f = dados.fb[au.id]; if (f) { f.comentario = $('termT').value.trim(); envia(au, false); } }
    }
  }
  function envia(au, rapido) {
    var f = dados.fb[au.id];
    API.upsert('feedback_aula', { aula_id: au.id, user_id: U.id, nivel: f.nivel, comentario: f.comentario || null, atualizado_em: new Date().toISOString() }, 'aula_id,user_id')
      .then(function () { API.toast(rapido ? 'Resposta enviada. Obrigado!' : 'Resposta atualizada ✓'); desenhaHoje(); document.getElementById('termC').hidden = false; })
      .catch(function (e) { API.toast('Não foi possível enviar: ' + e.message, 'err'); });
  }
  var ligado = false;
  w.Extras = {
    inicia: function (u, as, abre) { U = u; aulas = as; abreAtiv = abre; if (!ligado) { ligado = true; $('v-aulas').addEventListener('click', clique); } return carrega(); },
    aulas: function (as) { aulas = as; desenhaHoje(); }
  };
})(window);
