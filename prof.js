(function () {
  function $(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(d) { return new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); }
  function dbr(d) { var p = d.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function msg(id, t, c) { var e = $(id); e.textContent = t; e.className = 'msg' + (c ? ' ' + c : ''); }
  var U = null, perf = {}, dados = [], concl = [], aulas = [], ativs = [], duv = [], urls = {}, quizzes = {};
  if (!API.configurado()) $('cfg').hidden = false;
  function tela() {
    U = API.usuario(); var prof = U && U.papel === 'professor';
    $('login').hidden = !!U; $('painel').hidden = !prof; $('semperm').hidden = !(U && !prof);
    $('quem').textContent = U ? U.nome : ''; API.avatar($('av'), U ? U.nome : '?', U ? U.avatar : '');
    if (prof) { aba(location.hash.replace('#', '') || 'geral'); carregaAulas().then(carregaRes); carregaDuv(); document.dispatchEvent(new CustomEvent('prof-pronto')); }
  }
  function expirou(e) { if (e && e.status === 401) { API.sair(); tela(); msg('lmsg', 'Sessão expirada. Entre de novo.', 'err'); return true; } return false; }
  $('entrar').addEventListener('click', function () {
    msg('lmsg', 'Entrando…'); API.entrar($('email').value.trim(), $('senha').value).then(function () { $('senha').value = ''; msg('lmsg', ''); tela(); })
      .catch(function (e) { msg('lmsg', 'Não foi possível entrar: ' + e.message, 'err'); });
  });
  document.querySelectorAll('.sair').forEach(function (b) { b.addEventListener('click', function () { API.sair(); tela(); }); });
  function aba(id) { document.querySelectorAll('.aba').forEach(function (s) { s.hidden = s.id !== 'aba-' + id; }); document.querySelectorAll('.tabs button[data-aba]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-aba') === id); }); document.dispatchEvent(new CustomEvent('aba', { detail: id })); try { history.replaceState(null, '', '#' + id); } catch (e) {} }
  document.querySelectorAll('.tabs button[data-aba]').forEach(function (b) { b.addEventListener('click', function () { aba(b.getAttribute('data-aba')); }); });

  // ===== resultados
  $('atualiza').addEventListener('click', function () { carregaAulas().then(carregaRes); }); $('fturma').addEventListener('change', renderRes);
  function carregaRes() {
    msg('pmsg', 'Carregando…');
    return Promise.all([
      API.listarTodos('resultados', 'select=id,user_id,nome,turma,email,tipo,ref,dados,arquivo,criado_em&order=criado_em.desc,id.desc'),
      API.listarTodos('conclusoes', 'select=user_id,atividade_id,automatica&order=user_id,atividade_id'),
      API.listarTodos('perfis', 'select=user_id,nome,turma,avatar,email&order=user_id').catch(function () { return []; })
    ]).then(function (r) {
      dados = r[0]; concl = r[1]; perf = {}; (r[2] || []).forEach(function (x) { perf[x.user_id] = x; }); msg('pmsg', 'Atualizado às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + ' • ' + dados.length + ' registros');
      var ts = {}; dados.forEach(function (x) { ts[x.turma] = 1; }); var cur = $('fturma').value;
      $('fturma').innerHTML = '<option value="">Todas as turmas</option>' + Object.keys(ts).sort().map(function (t) { return '<option>' + esc(t) + '</option>'; }).join(''); if (ts[cur]) $('fturma').value = cur; renderRes();
    }).catch(function (e) { if (!expirou(e)) msg('pmsg', 'Erro ao carregar: ' + e.message, 'err'); });
  }
  function agrupa() {
    var m = {}, t = $('fturma').value;
    dados.forEach(function (x) {
      if (t && x.turma !== t) return;
      var a = m[x.user_id] || (m[x.user_id] = { id: x.user_id, nome: x.nome, turma: x.turma, email: x.email, prog: {}, quizzes: {}, prints: [], ultima: x.criado_em, ids: [] });
      var pf = perf[x.user_id]; if (pf) { a.nome = pf.nome || a.nome; a.turma = pf.turma || a.turma; a.avatar = pf.avatar || ''; }
      a.ids.push(x.id); if (x.criado_em > a.ultima) a.ultima = x.criado_em;
      if (x.tipo === 'progresso' && !a.prog[x.ref]) a.prog[x.ref] = x.dados;
      else if (x.tipo === 'quiz') { var n = notaQuiz(x), qz = a.quizzes[x.ref]; if (!qz) a.quizzes[x.ref] = { ult: n, total: (x.dados || {}).total, melhor: n, vezes: 1 }; else { qz.vezes++; if (n > qz.melhor) qz.melhor = n; } }
      else if (x.tipo === 'print') a.prints.push(x);
    });
    return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
  }
  // ===== prints (galeria e visualizador)
  /* nota calculada de novo com o gabarito atual (corrige resultados antigos se o gabarito mudou) */
  function notaQuiz(x) {
    var d = x.dados || {}, z = quizzes[x.ref], rs = d.respostas;
    if (!z || !rs || !z.perguntas || rs.length !== z.perguntas.length) return d.nota || 0;
    return rs.filter(function (v, i) { return v === z.perguntas[i].c; }).length;
  }
  function nomeQuiz(ref) { return quizzes[ref] ? quizzes[ref].titulo : ref; }
  function resumoQuiz(a) { var ks = Object.keys(a.quizzes); if (!ks.length) return '–'; if (ks.length === 1) { var q = a.quizzes[ks[0]]; return q.ult + '/' + q.total + (q.melhor !== q.ult ? ' (melhor ' + q.melhor + ')' : ''); } return ks.length + ' feitos'; }
  function rotulo(r) { return /^ex\d$/.test(r || '') ? 'Montagem ' + r.slice(2) : (r || 'Print'); }
  function urlPrint(path) { return urls[path] ? Promise.resolve(urls[path]) : API.urlAssinada('prints', path).then(function (u) { urls[path] = u; return u; }); }
  function pg(a, r) { var p = a.prog[r]; return p ? p.feitos.length + '/' + p.total : '–'; }
  function feitasDe(a) { return concl.filter(function (c) { return c.user_id === a.id && !c.automatica; }); }
  function renderRes() {
    var l = agrupa(); window._l = l;
    $('tb').innerHTML = l.map(function (a, i) {
      return '<tr class="lin" data-i="' + i + '"><td><div class="quem"><span class="av mdp" data-av="' + i + '"></span><span><b>' + esc(a.nome) + '</b><br><small>' + esc(a.email) + '</small></span></div></td><td>' + esc(a.turma) + '</td><td>' + pg(a, 'ex1') + '</td><td>' + pg(a, 'ex2') + '</td><td>' + pg(a, 'ex3') + '</td><td>' + pg(a, 'ex4') + '</td><td title="' + esc(Object.keys(a.quizzes).map(nomeQuiz).join(', ')) + '">' + resumoQuiz(a) + '</td><td>' + feitasDe(a).length + '</td><td>' + a.prints.length + '</td><td>' + fmt(a.ultima) + '</td></tr>';
    }).join('') || '<tr><td colspan="10">Nenhum resultado ainda.</td></tr>';
    document.querySelectorAll('[data-av]').forEach(function (el) { var a = l[+el.getAttribute('data-av')]; API.avatar(el, a.nome, a.avatar); });
    document.querySelectorAll('.lin').forEach(function (tr) { tr.addEventListener('click', function () { detalhe(+tr.getAttribute('data-i')); }); }); $('det').hidden = true;
  }
  function detalhe(i) {
    var a = window._l[i], fe = feitasDe(a).map(function (c) { return ativs.filter(function (x) { return x.id === c.atividade_id; })[0]; }).filter(Boolean);
    var h = '<h3>' + esc(a.nome) + ' • ' + esc(a.turma) + '</h3><p>' + esc(a.email) + '<br>Montagem 1: <b>' + pg(a, 'ex1') + '</b> • Montagem 2: <b>' + pg(a, 'ex2') + '</b> • Montagem 3: <b>' + pg(a, 'ex3') + '</b> • Montagem 4: <b>' + pg(a, 'ex4') + '</b>' + '</p>';
    var qk = Object.keys(a.quizzes); if (qk.length) h += '<h4 style="margin-top:14px">Quizzes</h4><ul>' + qk.map(function (k) { var q = a.quizzes[k]; return '<li>' + esc(nomeQuiz(k)) + ': <b>' + q.ult + '/' + q.total + '</b>' + (q.vezes > 1 ? ' • ' + q.vezes + ' tentativas, melhor ' + q.melhor : '') + '</li>'; }).join('') + '</ul>';
    h += '<h4 style="margin-top:14px">Atividades marcadas como feitas por ele(a)</h4>' + (fe.length ? '<ul>' + fe.map(function (x) { return '<li>' + esc(x.titulo) + '</li>'; }).join('') + '</ul>' : '<p>Nenhuma ainda.</p>');
    if (a.prints.length) h += '<h4>Prints</h4><div class="gal" id="gal"></div>';
    h += '<p><button class="btn sec mini" id="apagaAl" type="button">Apagar os resultados deste aluno</button></p>';
    $('det').innerHTML = h; $('det').hidden = false; $('det').scrollIntoView({ behavior: 'smooth' });
    a.prints.forEach(function (p) {
      var box = document.createElement('figure'); box.innerHTML = '<figcaption>' + esc(rotulo(p.ref)) + ' • ' + fmt(p.criado_em) + '</figcaption>'; $('gal').appendChild(box);
      (urls[p.arquivo] ? Promise.resolve(urls[p.arquivo]) : API.urlAssinada('prints', p.arquivo).then(function (u) { urls[p.arquivo] = u; return u; }))
        .then(function (u) { var im = document.createElement('img'); im.src = u; im.alt = 'Print de ' + a.nome; im.addEventListener('click', function () { Lb.abre(a.prints.map(function (q) { return { path: q.arquivo, titulo: a.nome + ' • ' + a.turma, sub: rotulo(q.ref) + ' • ' + fmt(q.criado_em) }; }), a.prints.indexOf(p)); }); box.insertBefore(im, box.firstChild); })
        .catch(function () { box.innerHTML += '<p>Não foi possível abrir.</p>'; });
    });
    $('apagaAl').addEventListener('click', function () {
      API.confirma('Apagar os resultados de ' + a.nome + '?', 'Não dá para desfazer. A conta do aluno continua.', 'Apagar', true).then(function (ok) {
        if (!ok) return;
        Promise.all(a.ids.map(function (id) { return API.apagar('resultados', id); })).then(function () { a.prints.forEach(function (p) { API.removerArquivo('prints', p.arquivo).catch(function () {}); }); API.toast('Resultados apagados.'); carregaRes(); }).catch(function (e) { API.toast('Erro: ' + e.message, 'err'); });
      });
    });
  }
  $('csv').addEventListener('click', function () {
    var g = agrupa(), refs = {}; g.forEach(function (a) { Object.keys(a.quizzes).forEach(function (k) { refs[k] = 1; }); }); refs = Object.keys(refs);
    var L = [['Nome', 'E-mail', 'Turma', 'Montagem 1 (passos)', 'Montagem 2 (passos)', 'Montagem 3 (passos)', 'Montagem 4 (passos)'].concat(refs.map(function (k) { return nomeQuiz(k) + ' (acertos)'; })).concat(['Atividades feitas', 'Prints', 'Ultima atividade'])];
    g.forEach(function (a) { L.push([a.nome, a.email, a.turma, pg(a, 'ex1'), pg(a, 'ex2'), pg(a, 'ex3'), pg(a, 'ex4')].concat(refs.map(function (k) { var q = a.quizzes[k]; return q ? q.ult + '/' + q.total : ''; })).concat([feitasDe(a).length, a.prints.length, fmt(a.ultima)])); });
    var csv = '﻿' + L.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(';'); }).join('\r\n');
    var b = new Blob([csv], { type: 'text/csv;charset=utf-8' }), u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = 'resultados.csv'; a.click(); URL.revokeObjectURL(u);
  });

  // ===== dúvidas
  $('fduv').addEventListener('change', renderDuv); $('atDuv').addEventListener('click', carregaDuv);
  function carregaDuv() { API.listarTodos('duvidas', 'select=*&order=criado_em.desc,id.desc').then(function (r) { duv = r; renderDuv(); }).catch(function (e) { if (!expirou(e)) $('duvs').innerHTML = '<p class="msg err">Erro: ' + esc(e.message) + '</p>'; }); }
  function renderDuv() {
    var so = $('fduv').value === 'pend', l = duv.filter(function (d) { return !so || !d.resposta; }), pend = duv.filter(function (d) { return !d.resposta; }).length;
    $('npend').textContent = pend ? ' (' + pend + ')' : '';
    $('duvs').innerHTML = l.map(function (d) {
      var onde = [d.aula_txt, d.atividade_txt].filter(Boolean).map(esc).join(' • ') || 'Assunto geral';
      return '<div class="duv' + (d.resposta ? '' : ' pend') + '" data-id="' + d.id + '"><div class="meta"><b>' + esc(d.nome) + '</b> • ' + esc(d.turma) + ' • ' + esc(d.email) + ' • ' + fmt(d.criado_em) + '</div><div class="meta" style="color:#0F6B63;font-weight:700">' + onde + '</div><div>' + esc(d.texto) + '</div>' + ((d.arquivos || []).length ? '<div class="gal" style="margin-top:8px"></div>' : '') + '<label class="f">Resposta</label><textarea maxlength="2000">' + esc(d.resposta || '') + '</textarea><p style="margin:10px 0 0"><button class="btn mini rsp" type="button">Salvar resposta</button> <button class="btn sec mini apg" type="button">Apagar</button> <span class="msg"></span></p></div>';
    }).join('') || '<p>Nenhuma dúvida.</p>';
    document.querySelectorAll('#duvs .duv').forEach(function (el) {
      var id = el.getAttribute('data-id'), m = el.querySelector('.msg'), dd = duv.filter(function (x) { return x.id === id; })[0], g = el.querySelector('.gal');
      if (g) dd.arquivos.forEach(function (pth) { var im = document.createElement('img'); im.alt = 'Print da dúvida'; im.style.cssText = 'width:130px;height:130px;object-fit:cover;border-radius:10px;border:1px solid var(--ln);cursor:zoom-in'; g.appendChild(im); API.urlAssinada('prints', pth).then(function (u) { im.src = u; im.addEventListener('click', function () { Lb.abre(dd.arquivos.map(function (q) { return { path: q, titulo: dd.nome + ' • ' + dd.turma, sub: 'Dúvida • ' + fmt(dd.criado_em) }; }), dd.arquivos.indexOf(pth)); }); }).catch(function () { im.remove(); }); });
      el.querySelector('.rsp').addEventListener('click', function () { var t = el.querySelector('textarea').value.trim(); if (!t) { m.textContent = 'Escreva a resposta.'; return; } API.atualizar('duvidas', id, { resposta: t, respondido_em: new Date().toISOString() }).then(carregaDuv).catch(function (e) { m.textContent = 'Erro: ' + e.message; }); });
      el.querySelector('.apg').addEventListener('click', function () { API.confirma('Apagar esta dúvida?', 'O aluno também deixa de ver a dúvida e a resposta.', 'Apagar', true).then(function (ok) { if (ok) API.apagar('duvidas', id).then(carregaDuv).catch(function (e) { m.textContent = 'Erro: ' + e.message; }); }); });
    });
  }

  // ===== aulas e atividades
  function carregaAulas() {
    return Promise.all([API.listar('aulas', 'select=*&order=data.desc'), API.listar('atividades', 'select=*&order=ordem.asc,criado_em.asc'), API.listar('quizzes', 'select=ref,titulo,perguntas').catch(function () { return []; })]).then(function (r) { aulas = r[0]; ativs = r[1]; quizzes = {}; (r[2] || []).forEach(function (z) { quizzes[z.ref] = z; }); renderAulas(); })
      .catch(function (e) { if (!expirou(e)) $('aulasLista').innerHTML = '<p class="msg err">Erro: ' + esc(e.message) + '</p>'; });
  }
  function opcoesAula(sel) { return '<option value="">Sem aula (material do curso)</option>' + aulas.map(function (a) { return '<option value="' + a.id + '"' + (a.id === sel ? ' selected' : '') + '>' + dbr(a.data) + ' • ' + esc(a.titulo) + '</option>'; }).join(''); }
  function renderAulas() {
    $('aulaSel').innerHTML = opcoesAula('');
    var grupos = aulas.map(function (a) { return { a: a, l: ativs.filter(function (x) { return x.aula_id === a.id; }) }; });
    grupos.push({ a: null, l: ativs.filter(function (x) { return !x.aula_id; }) });
    $('aulasLista').innerHTML = grupos.map(function (g) {
      var cab = g.a ? '<div class="bar" style="margin:0"><h3 style="flex:1">' + dbr(g.a.data) + ' • ' + esc(g.a.titulo) + (g.a.visivel ? '' : ' <small>(oculta)</small>') + '</h3><button class="btn sec mini ea" data-id="' + g.a.id + '" type="button">Editar</button><button class="btn sec mini va" data-id="' + g.a.id + '" type="button">' + (g.a.visivel ? 'Ocultar' : 'Mostrar') + '</button><button class="btn sec mini da" data-id="' + g.a.id + '" type="button">Apagar aula</button></div>' : '<h3>Sem aula (material do curso)</h3>';
      return '<div class="card">' + cab + (g.l.length ? '<div class="tw" style="margin-top:12px"><table><thead><tr><th>Atividade</th><th>Tipo</th><th>Aula</th><th>Aluno vê</th><th></th></tr></thead><tbody>' + g.l.map(function (x) {
        return '<tr data-id="' + x.id + '"><td>' + esc(x.titulo) + '</td><td>' + (x.tipo === 'material' ? (x.arquivo ? 'Arquivo enviado' : 'Arquivo/link do site') : x.tipo === 'montagem' ? 'Montagem interativa' : 'Quiz') + '</td><td><select class="mv" style="padding:5px 8px;font-size:13px">' + opcoesAula(x.aula_id) + '</select></td><td>' + (x.visivel ? 'Sim' : 'Não') + '</td><td style="white-space:nowrap"><button class="btn sec mini rn" type="button">Renomear</button> <button class="btn sec mini vs" type="button">' + (x.visivel ? 'Ocultar' : 'Mostrar') + '</button> <button class="btn sec mini dl" type="button">Apagar</button></td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="vazio">Nenhuma atividade.</p>') + '</div>';
    }).join('');
    function ok(p) { return p.then(function () { return carregaAulas(); }).catch(function (e) { API.toast('Erro: ' + e.message, 'err'); }); }
    document.querySelectorAll('.ea').forEach(function (b) { b.addEventListener('click', function () {
      var a = aulas.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0];
      API.formulario({ titulo: 'Editar aula', campos: [{ id: 'data', rotulo: 'Data', tipo: 'date', valor: a.data }, { id: 'titulo', rotulo: 'Título', valor: a.titulo, max: 120 }, { id: 'resumo', rotulo: 'Resumo (opcional)', valor: a.resumo || '', max: 300 }],
        valida: function (v) { if (v.titulo.length < 2) return 'Escreva o título.'; if (!/^\d{4}-\d{2}-\d{2}$/.test(v.data)) return 'Escolha a data.'; } })
        .then(function (v) { if (v) ok(API.atualizar('aulas', a.id, { titulo: v.titulo, data: v.data, resumo: v.resumo || null })); });
    }); });
    document.querySelectorAll('.va').forEach(function (b) { b.addEventListener('click', function () { var a = aulas.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0]; ok(API.atualizar('aulas', a.id, { visivel: !a.visivel })); }); });
    document.querySelectorAll('.da').forEach(function (b) { b.addEventListener('click', function () { var a = aulas.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0]; API.confirma('Apagar a aula "' + a.titulo + '"?', 'As atividades dela vão para "Sem aula". A presença e o termômetro desta aula serão perdidos.', 'Apagar aula', true).then(function (sim) { if (sim) ok(API.apagar('aulas', a.id)); }); }); });
    document.querySelectorAll('#aulasLista tr[data-id]').forEach(function (tr) {
      var id = tr.getAttribute('data-id'), x = ativs.filter(function (y) { return y.id === id; })[0];
      tr.querySelector('.mv').addEventListener('change', function (e) { ok(API.atualizar('atividades', id, { aula_id: e.target.value || null })); });
      tr.querySelector('.rn').addEventListener('click', function () { API.formulario({ titulo: 'Renomear atividade', campos: [{ id: 't', rotulo: 'Novo título', valor: x.titulo, max: 120 }], valida: function (v) { if (v.t.length < 2) return 'Escreva o título.'; } }).then(function (v) { if (v) ok(API.atualizar('atividades', id, { titulo: v.t })); }); });
      tr.querySelector('.vs').addEventListener('click', function () { ok(API.atualizar('atividades', id, { visivel: !x.visivel })); });
      tr.querySelector('.dl').addEventListener('click', function () {
        API.confirma('Apagar "' + x.titulo + '"?', x.arquivo ? 'O arquivo enviado também será apagado.' : x.tipo === 'material' ? 'Se for arquivo do site, ele continua no GitHub.' : 'O progresso dos alunos nesta atividade deixa de contar.', 'Apagar', true).then(function (sim) {
          if (!sim) return;
          (x.arquivo ? API.removerArquivo('material', x.arquivo).catch(function () {}) : Promise.resolve()).then(function () { return ok(API.apagar('atividades', id)); });
        });
      });
    });
  }
  $('addAula').addEventListener('click', function () {
    var d = $('aData').value, t = $('aTit').value.trim(), r = $('aRes').value.trim();
    if (!d || t.length < 2) { msg('amsg', 'Preencha a data e o título.', 'err'); return; }
    API.inserir('aulas', { data: d, titulo: t, resumo: r || null }).then(function () { msg('amsg', 'Aula criada ✓', 'ok'); $('aTit').value = ''; $('aRes').value = ''; carregaAulas(); }).catch(function (e) { msg('amsg', 'Erro: ' + e.message, 'err'); });
  });
  $('madd').addEventListener('click', function () {
    var t = $('mtit').value.trim(), f = $('marq').files, link = $('mlink').value.trim(), au = $('aulaSel').value || null;
    if (t.length < 2) { msg('mmsg', 'Preencha o título.', 'err'); return; }
    if (!f.length && !link) { msg('mmsg', 'Escolha um arquivo ou cole um link.', 'err'); return; }
    var b = $('madd'); b.disabled = true; msg('mmsg', 'Enviando…');
    var ordem = ativs.reduce(function (a, m) { return Math.max(a, m.ordem); }, 0) + 1, p;
    if (f.length) { var path = Date.now() + '-' + API.nomeArquivo(f[0].name); p = API.enviarArquivo('material', path, f[0]).then(function () { return API.inserir('atividades', { aula_id: au, tipo: 'material', titulo: t, arquivo: path, ordem: ordem }); }); }
    else p = API.inserir('atividades', { aula_id: au, tipo: 'material', titulo: t, url: link, ordem: ordem });
    p.then(function () { msg('mmsg', 'Adicionado ✓', 'ok'); $('mtit').value = ''; $('marq').value = ''; $('marq').dispatchEvent(new Event('change')); $('mlink').value = ''; carregaAulas(); })
      .catch(function (e) { msg('mmsg', 'Erro: ' + e.message, 'err'); }).then(function () { b.disabled = false; });
  });
  tela();
})();
