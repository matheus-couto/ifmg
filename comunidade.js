/* Comunidade da turma: ideias, projetos, perguntas e dicas, com curtidas e comentários. */
(function (w) {
  var esc = API.esc, U = null, pf = {}, posts = [], coms = [], curt = [], abertos = {}, rasc = {}, filtro = 'todos', busca = '', ordem = 'recentes', meus = false, timer = null, ativa = false;
  var TIPOS = { ideia: ['💡', 'Ideia'], projeto: ['🚀', 'Projeto'], pergunta: ['❓', 'Pergunta'], dica: ['✨', 'Dica'] };
  function $(id) { return document.getElementById(id); }
  function chaveVisto() { return 'com-visto-' + U.id; }
  function pessoa(id) { return pf[id] || { nome: 'Aluno(a)', turma: '', avatar: '', professor: false }; }
  function carrega(silencioso) {
    return Promise.all([
      API.listar('posts', 'select=*&order=criado_em.desc&limit=200'),
      API.listarTodos('comentarios', 'select=*&order=criado_em.asc,id'),
      API.listarTodos('curtidas', 'select=post_id,user_id&order=post_id,user_id'),
      API.listarTodos('perfis_publicos', 'select=user_id,nome,turma,avatar,silenciado,professor&order=user_id')
    ]).then(function (r) {
      posts = r[0] || []; coms = r[1] || []; curt = r[2] || []; pf = {}; (r[3] || []).forEach(function (x) { pf[x.user_id] = x; });
      /* na atualização automática, não redesenha enquanto a pessoa escreve um comentário (perderia o foco) */
      var foco = document.activeElement;
      if (silencioso && foco && foco.tagName === 'TEXTAREA' && $('cfeed').contains(foco)) return;
      desenha();
    }).catch(function (e) { if (!silencioso) $('cfeed').innerHTML = '<div class="card"><p class="msg err">Não foi possível carregar a comunidade (' + esc(e.message) + ').</p></div>'; });
  }
  function eu() { return pf[U.id] || {}; }
  function desenhaForm() {
    var sil = !!eu().silenciado;
    $('cpub').hidden = sil; $('csil').hidden = !sil;
  }
  function visiveis() {
    var q = busca.trim().toLowerCase();
    var l = posts.filter(function (p) {
      if (filtro !== 'todos' && p.tipo !== filtro) return false; if (meus && p.user_id !== U.id) return false;
      if (q) { var a = pessoa(p.user_id); if ((p.titulo + ' ' + (p.texto || '') + ' ' + a.nome).toLowerCase().indexOf(q) < 0) return false; }
      return true;
    });
    var nc = {}; curt.forEach(function (c) { nc[c.post_id] = (nc[c.post_id] || 0) + 1; });
    l.sort(function (a, b) {
      if (a.fixado !== b.fixado) return a.fixado ? -1 : 1;
      if (ordem === 'curtidas' && (nc[b.id] || 0) !== (nc[a.id] || 0)) return (nc[b.id] || 0) - (nc[a.id] || 0);
      return a.criado_em < b.criado_em ? 1 : -1;
    });
    return l;
  }
  function desenha() {
    desenhaForm();
    var l = visiveis(), nc = {}, eucurti = {}, ncom = {};
    curt.forEach(function (c) { nc[c.post_id] = (nc[c.post_id] || 0) + 1; if (c.user_id === U.id) eucurti[c.post_id] = 1; });
    coms.forEach(function (c) { (ncom[c.post_id] = ncom[c.post_id] || []).push(c); });
    $('cfeed').innerHTML = l.map(function (p) { return card(p, nc[p.id] || 0, !!eucurti[p.id], ncom[p.id] || []); }).join('') ||
      '<div class="card vazio-g"><div class="vz">💬</div><h3>' + (posts.length ? 'Nada encontrado com esses filtros' : 'Seja a primeira pessoa a publicar') + '</h3><p>' + (posts.length ? 'Tente limpar a busca ou escolher outro tipo.' : 'Compartilhe uma ideia de app, mostre o seu projeto ou tire uma dúvida com a turma.') + '</p></div>';
    document.querySelectorAll('#cfeed .av[data-u]').forEach(function (el) { var a = pessoa(el.getAttribute('data-u')); API.avatar(el, a.nome, a.avatar); });
    document.querySelectorAll('#cfeed .cimgs').forEach(function (g) {
      var p = posts.filter(function (x) { return x.id === g.getAttribute('data-p'); })[0]; if (!p) return;
      Array.prototype.forEach.call(g.querySelectorAll('button'), function (b, i) { API.url('comunidade', p.imagens[i]).then(function (u) { var im = document.createElement('img'); im.alt = 'Imagem da publicação'; im.src = u; b.innerHTML = ''; b.appendChild(im); }).catch(function () { b.textContent = 'Imagem indisponível'; }); });
    });
    document.querySelectorAll('#cfeed textarea[data-rasc]').forEach(function (t) { t.value = rasc[t.getAttribute('data-rasc')] || ''; });
    $('cfiltroInfo').textContent = l.length + (l.length === 1 ? ' publicação' : ' publicações') + (l.length !== posts.length ? ' de ' + posts.length : '');
  }
  function card(p, nCurt, curtiu, cs) {
    var a = pessoa(p.user_id), t = TIPOS[p.tipo] || ['💬', p.tipo], minha = p.user_id === U.id, aberto = !!abertos[p.id];
    var h = '<article class="post' + (p.fixado ? ' fixo' : '') + (p.oculto ? ' oculto' : '') + '" data-id="' + p.id + '">';
    h += '<header class="ph"><span class="av mdp" data-u="' + p.user_id + '"></span><div class="pq"><b>' + esc(a.nome) + '</b>' + (a.professor ? ' <span class="chip prof">Professor</span>' : '') + '<small>' + esc(a.turma && a.turma !== '-' ? a.turma + ' • ' : '') + API.tempo(p.criado_em) + '</small></div>' + (p.fixado ? '<span class="chip fx">📌 Fixado</span>' : '') + '<span class="chip tp ' + p.tipo + '">' + t[0] + ' ' + t[1] + '</span></header>';
    if (p.oculto) h += '<p class="aviso-o">Só você e o professor veem esta publicação (ela foi ocultada pela moderação).</p>';
    h += '<h3 class="pt">' + esc(p.titulo) + '</h3>' + (p.texto ? '<p class="px">' + esc(p.texto) + '</p>' : '');
    if (p.link) h += '<a class="plink" href="' + esc(p.link) + '" target="_blank" rel="noopener noreferrer">🔗 ' + esc(p.link.replace(/^https?:\/\//, '').slice(0, 60)) + '</a>';
    if ((p.imagens || []).length) h += '<div class="cimgs n' + p.imagens.length + '" data-p="' + p.id + '">' + p.imagens.map(function (_, i) { return '<button type="button" data-act="img" data-i="' + i + '" aria-label="Ver imagem ' + (i + 1) + '">Carregando…</button>'; }).join('') + '</div>';
    h += '<footer class="pa2"><button type="button" class="pb' + (curtiu ? ' on' : '') + '" data-act="curtir" aria-pressed="' + curtiu + '">' + (curtiu ? '❤️' : '🤍') + ' Curtir' + (nCurt ? ' (' + nCurt + ')' : '') + '</button><button type="button" class="pb' + (aberto ? ' on' : '') + '" data-act="com">💬 Comentar' + (cs.length ? ' (' + cs.length + ')' : '') + '</button><span class="sp"></span>' +
      (minha ? '<button type="button" class="pb leve" data-act="apagar">Apagar</button>' : '<button type="button" class="pb leve" data-act="denunciar" title="Avisar o professor sobre um problema">Denunciar</button>') + '</footer>';
    if (aberto) {
      h += '<div class="thread">' + cs.map(function (c) {
        var b = pessoa(c.user_id);
        return '<div class="cm' + (c.oculto ? ' oculto' : '') + '" data-c="' + c.id + '"><span class="av mdp" data-u="' + c.user_id + '"></span><div class="cb"><b>' + esc(b.nome) + '</b>' + (b.professor ? ' <span class="chip prof">Professor</span>' : '') + ' <small>' + API.tempo(c.criado_em) + '</small><p>' + esc(c.texto) + '</p>' +
          '<span class="cac">' + (c.user_id === U.id ? '<button type="button" data-act="apagar-c">Apagar</button>' : '<button type="button" data-act="denunciar-c">Denunciar</button>') + '</span></div></div>';
      }).join('') + (eu().silenciado ? '' : '<div class="cnew"><textarea data-rasc="' + p.id + '" maxlength="800" placeholder="Escreva um comentário legal e útil…" rows="2"></textarea><button type="button" class="btn mini" data-act="enviar-c">Comentar</button></div>') + '</div>';
    }
    return h + '</article>';
  }
  function achaPost(el) { var a = el.closest('.post'); return a ? a.getAttribute('data-id') : null; }
  function clique(ev) {
    var b = ev.target.closest('[data-act]'); if (!b) return; var act = b.getAttribute('data-act'), pid = achaPost(b);
    if (act === 'curtir') {
      var ja = curt.some(function (c) { return c.post_id === pid && c.user_id === U.id; });
      if (ja) { curt = curt.filter(function (c) { return !(c.post_id === pid && c.user_id === U.id); }); API.apagarFiltro('curtidas', 'post_id=eq.' + pid + '&user_id=eq.' + U.id).catch(erroRede); }
      else { curt.push({ post_id: pid, user_id: U.id }); API.inserirIgnora('curtidas', { post_id: pid, user_id: U.id }).catch(erroRede); }
      desenha();
    } else if (act === 'com') { abertos[pid] = !abertos[pid]; desenha(); if (abertos[pid]) { var t = document.querySelector('[data-rasc="' + pid + '"]'); if (t) t.focus(); } }
    else if (act === 'enviar-c') {
      var ta = document.querySelector('[data-rasc="' + pid + '"]'), tx = ta.value.trim(); if (!tx) { API.toast('Escreva o comentário.', 'err'); return; }
      b.disabled = true;
      API.inserirRet('comentarios', { post_id: pid, user_id: U.id, texto: tx }).then(function (c) { coms.push(c || { id: 'x' + Date.now(), post_id: pid, user_id: U.id, texto: tx, criado_em: new Date().toISOString() }); rasc[pid] = ''; desenha(); })
        .catch(function (e) { API.toast('Não foi possível comentar: ' + e.message, 'err'); b.disabled = false; });
    }
    else if (act === 'apagar') { API.confirma('Apagar esta publicação?', 'Os comentários e curtidas dela também serão apagados.', 'Apagar', true).then(function (ok) { if (!ok) return; var p = posts.filter(function (x) { return x.id === pid; })[0]; API.apagar('posts', pid).then(function () { (p.imagens || []).forEach(function (i) { API.removerArquivo('comunidade', i).catch(function () {}); }); posts = posts.filter(function (x) { return x.id !== pid; }); desenha(); API.toast('Publicação apagada.'); }).catch(erroRede); }); }
    else if (act === 'apagar-c') { var cid = b.closest('.cm').getAttribute('data-c'); API.confirma('Apagar o comentário?', '', 'Apagar', true).then(function (ok) { if (!ok) return; API.apagar('comentarios', cid).then(function () { coms = coms.filter(function (x) { return x.id !== cid; }); desenha(); }).catch(erroRede); }); }
    else if (act === 'denunciar' || act === 'denunciar-c') {
      var alvo = act === 'denunciar' ? 'post' : 'comentario', id = act === 'denunciar' ? pid : b.closest('.cm').getAttribute('data-c');
      API.pergunta('Denunciar ' + (alvo === 'post' ? 'esta publicação' : 'este comentário') + '?', 'O professor vai analisar. Conte rapidamente o motivo (opcional).', 'Ex.: ofensivo, fora do assunto…', 'Enviar denúncia').then(function (m) {
        if (m === null) return; API.inserir('denuncias', { user_id: U.id, alvo: alvo, alvo_id: id, motivo: m || null }).then(function () { API.toast('Denúncia enviada. Obrigado!'); }).catch(function (e) { API.toast(/duplicate|23505|409/i.test(e.message) ? 'Você já denunciou isso.' : 'Não foi possível enviar: ' + e.message, /duplicate|23505|409/i.test(e.message) ? 'ok' : 'err'); });
      });
    }
    else if (act === 'img') { var p2 = posts.filter(function (x) { return x.id === pid; })[0], a = pessoa(p2.user_id); Lb.abre(p2.imagens.map(function (i) { return { bucket: 'comunidade', path: i, titulo: p2.titulo, sub: a.nome }; }), +b.getAttribute('data-i')); }
  }
  function erroRede(e) { API.toast('Não foi possível concluir: ' + e.message, 'err'); carrega(true); }

  // ---- publicar
  var tipoSel = 'ideia';
  function marcaTipo() { document.querySelectorAll('#ctipos button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-t') === tipoSel); b.setAttribute('aria-pressed', b.getAttribute('data-t') === tipoSel); }); }
  function previas() {
    var f = $('cimg').files, box = $('cprev'); box.innerHTML = '';
    if (f.length > 3) { API.toast('Escolha no máximo 3 imagens.', 'err'); $('cimg').value = ''; $('cimg').dispatchEvent(new Event('change')); return; }
    Array.prototype.forEach.call(f, function (x) { var im = document.createElement('img'); im.src = URL.createObjectURL(x); im.alt = 'Prévia'; box.appendChild(im); });
  }
  function publica() {
    var ti = $('ctit').value.trim(), tx = $('ctxt').value.trim(), lk = $('clink').value.trim(), f = $('cimg').files, b = $('cenv');
    if (ti.length < 2) { API.toast('Dê um título à publicação.', 'err'); $('ctit').focus(); return; }
    if (lk && !/^https?:\/\//i.test(lk)) { if (/^[\w-]+(\.[\w-]+)+/.test(lk)) lk = 'https://' + lk; else { API.toast('O link precisa começar com http:// ou https://', 'err'); return; } }
    b.disabled = true; b.textContent = 'Publicando…';
    var envios = Array.prototype.map.call(f, function (x, i) { return API.comprimir(x, 1280).then(function (blob) { var path = U.id + '/post-' + Date.now() + '-' + i + '.jpg'; return API.enviarArquivo('comunidade', path, blob).then(function () { return path; }); }); });
    Promise.all(envios).then(function (paths) { return API.inserirRet('posts', { user_id: U.id, tipo: tipoSel, titulo: ti, texto: tx || null, link: lk || null, imagens: paths }); })
      .then(function () { $('ctit').value = ''; $('ctxt').value = ''; $('clink').value = ''; $('cimg').value = ''; $('cimg').dispatchEvent(new Event('change')); $('cprev').innerHTML = ''; $('cform').classList.remove('aberto'); API.toast('Publicado! 🎉'); return carrega(true); })
      .catch(function (e) { API.toast('Não foi possível publicar: ' + e.message, 'err'); }).then(function () { b.disabled = false; b.textContent = 'Publicar'; });
  }

  function init() {
    $('cfeed').addEventListener('click', clique);
    $('cfeed').addEventListener('input', function (e) { var t = e.target.getAttribute && e.target.getAttribute('data-rasc'); if (t) rasc[t] = e.target.value; });
    $('cabre').addEventListener('click', function () { $('cform').classList.add('aberto'); $('ctit').focus(); });
    $('ccancela').addEventListener('click', function () { $('cform').classList.remove('aberto'); });
    $('ctipos').addEventListener('click', function (e) { var b = e.target.closest('button[data-t]'); if (b) { tipoSel = b.getAttribute('data-t'); marcaTipo(); } });
    $('cimg').addEventListener('change', previas); $('cenv').addEventListener('click', publica);
    $('cfiltros').addEventListener('click', function (e) { var b = e.target.closest('button[data-f]'); if (!b) return; filtro = b.getAttribute('data-f'); document.querySelectorAll('#cfiltros button').forEach(function (x) { x.classList.toggle('on', x === b); }); desenha(); });
    $('cbusca').addEventListener('input', function () { busca = $('cbusca').value; desenha(); });
    $('cordem').addEventListener('change', function () { ordem = $('cordem').value; desenha(); });
    $('cmeus').addEventListener('change', function () { meus = $('cmeus').checked; desenha(); });
    $('catualiza').addEventListener('click', function () { carrega().then(function () { API.toast('Atualizado.'); }); });
    marcaTipo();
  }
  var iniciado = false;
  w.Comunidade = {
    usuario: function (u) { U = u; if (!iniciado) { init(); iniciado = true; } },
    abre: function () { ativa = true; carrega().then(function () { try { localStorage.setItem(chaveVisto(), new Date().toISOString()); } catch (e) {} novos(0); }); clearInterval(timer); timer = setInterval(function () { if (ativa && !document.hidden) carrega(true); }, 45000); },
    fecha: function () { ativa = false; clearInterval(timer); },
    /* conta publicações novas desde a última visita (selo na aba) */
    verifica: function () {
      return API.listar('posts', 'select=id,user_id,criado_em&order=criado_em.desc&limit=50').then(function (l) {
        var v = ''; try { v = localStorage.getItem(chaveVisto()) || ''; } catch (e) {}
        var n = (l || []).filter(function (p) { return p.user_id !== U.id && (!v || p.criado_em > v); }).length; novos(v ? n : Math.min(n, 9));
      }).catch(function () {});
    }
  };
  function novos(n) { var el = document.getElementById('cbadge'); if (!el) return; el.textContent = n > 9 ? '9+' : n; el.hidden = !n; }
})(window);
