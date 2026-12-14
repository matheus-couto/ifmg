(function () {
  function $(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(d) { return new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); }
  function dbr(d) { var p = d.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function msg(id, t, c) { var e = $(id); e.textContent = t; e.className = 'msg' + (c ? ' ' + c : ''); }
  var U = null, perf = {}, dados = [], concl = [], aulas = [], ativs = [], duv = [], urls = {};
  if (!API.configurado()) $('cfg').hidden = false;
  function tela() {
    U = API.usuario(); var prof = U && U.papel === 'professor';
    $('login').hidden = !!U; $('painel').hidden = !prof; $('semperm').hidden = !(U && !prof);
    $('quem').textContent = U ? U.nome : ''; API.avatar($('av'), U ? U.nome : '?', U ? U.avatar : '');
    if (prof) { aba(location.hash.replace('#', '') || 'res'); carregaAulas().then(carregaRes); carregaDuv(); }
  }
  function expirou(e) { if (e && e.status === 401) { API.sair(); tela(); msg('lmsg', 'Sessão expirada. Entre de novo.', 'err'); return true; } return false; }
  $('entrar').addEventListener('click', function () {
    msg('lmsg', 'Entrando…'); API.entrar($('email').value.trim(), $('senha').value).then(function () { $('senha').value = ''; msg('lmsg', ''); tela(); })
      .catch(function (e) { msg('lmsg', 'Não foi possível entrar: ' + e.message, 'err'); });
  });
  document.querySelectorAll('.sair').forEach(function (b) { b.addEventListener('click', function () { API.sair(); tela(); }); });
  function aba(id) { document.querySelectorAll('.aba').forEach(function (s) { s.hidden = s.id !== 'aba-' + id; }); document.querySelectorAll('.tabs button[data-aba]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-aba') === id); }); try { history.replaceState(null, '', '#' + id); } catch (e) {} }
  document.querySelectorAll('.tabs button[data-aba]').forEach(function (b) { b.addEventListener('click', function () { aba(b.getAttribute('data-aba')); }); });

  // ===== resultados
  $('atualiza').addEventListener('click', function () { carregaAulas().then(carregaRes); }); $('fturma').addEventListener('change', renderRes);
  function carregaRes() {
    msg('pmsg', 'Carregando…');
    return Promise.all([
      API.listar('resultados', 'select=id,user_id,nome,turma,email,tipo,ref,dados,arquivo,criado_em&order=criado_em.desc&limit=5000'),
      API.listar('conclusoes', 'select=user_id,atividade_id,automatica&limit=20000'),
      API.listar('perfis', 'select=user_id,nome,turma,avatar,email&limit=5000').catch(function () { return []; })
    ]).then(function (r) {
      dados = r[0]; concl = r[1]; perf = {}; (r[2] || []).forEach(function (x) { perf[x.user_id] = x; }); msg('pmsg', 'Atualizado às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + ' • ' + dados.length + ' registros');
      var ts = {}; dados.forEach(function (x) { ts[x.turma] = 1; }); var cur = $('fturma').value;
      $('fturma').innerHTML = '<option value="">Todas as turmas</option>' + Object.keys(ts).sort().map(function (t) { return '<option>' + esc(t) + '</option>'; }).join(''); if (ts[cur]) $('fturma').value = cur; renderRes(); renderPrints();
    }).catch(function (e) { if (!expirou(e)) msg('pmsg', 'Erro ao carregar: ' + e.message, 'err'); });
  }
  function agrupa() {
    var m = {}, t = $('fturma').value;
    dados.forEach(function (x) {
      if (t && x.turma !== t) return;
      var a = m[x.user_id] || (m[x.user_id] = { id: x.user_id, nome: x.nome, turma: x.turma, email: x.email, prog: {}, quiz: null, prints: [], ultima: x.criado_em, ids: [] });
      var pf = perf[x.user_id]; if (pf) { a.nome = pf.nome || a.nome; a.turma = pf.turma || a.turma; a.avatar = pf.avatar || ''; }
      a.ids.push(x.id); if (x.criado_em > a.ultima) a.ultima = x.criado_em;
      if (x.tipo === 'progresso' && !a.prog[x.ref]) a.prog[x.ref] = x.dados;
      else if (x.tipo === 'quiz') { if (!a.quiz) a.quiz = { ult: x.dados, melhor: x.dados.nota }; else if (x.dados.nota > a.quiz.melhor) a.quiz.melhor = x.dados.nota; }
      else if (x.tipo === 'print') a.prints.push(x);
    });
    return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
  }
  // ===== prints (galeria e visualizador)
  function rotulo(r) { return r === 'ex1' ? 'Montagem 1' : r === 'ex2' ? 'Montagem 2' : (r || 'Print'); }
  function urlPrint(path) { return urls[path] ? Promise.resolve(urls[path]) : API.urlAssinada('prints', path).then(function (u) { urls[path] = u; return u; }); }
  var Lb = (function () {
    var lista = [], i = 0, box;
    function monta() {
      box = document.createElement('div'); box.className = 'lb'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Visualizador de imagens');
      box.innerHTML = '<div class="lb-top"><div class="lb-cap"><b id="lbT"></b><span id="lbS"></span></div><a class="btn sec mini" id="lbBaixa" download>Baixar</a><a class="btn sec mini" id="lbAbre" target="_blank" rel="noopener">Abrir em nova aba</a><button class="btn mini" id="lbFecha" type="button">Fechar</button></div><button class="lb-nav ant" id="lbAnt" type="button" aria-label="Anterior">‹</button><div class="lb-img"><img id="lbImg" alt="Print do aluno"><p id="lbMsg"></p></div><button class="lb-nav prox" id="lbProx" type="button" aria-label="Próximo">›</button><div class="lb-pos" id="lbPos"></div>';
      document.body.appendChild(box);
      $('lbFecha').addEventListener('click', fecha); $('lbAnt').addEventListener('click', function () { vai(-1); }); $('lbProx').addEventListener('click', function () { vai(1); });
      box.addEventListener('click', function (e) { if (e.target === box || e.target.className === 'lb-img') fecha(); });
      document.addEventListener('keydown', function (e) { if (box.hidden) return; if (e.key === 'Escape') fecha(); else if (e.key === 'ArrowLeft') vai(-1); else if (e.key === 'ArrowRight') vai(1); });
    }
    function fecha() { box.hidden = true; document.body.style.overflow = ''; }
    function vai(d) { i = (i + d + lista.length) % lista.length; mostra(); }
    function mostra() {
      var it = lista[i]; $('lbT').textContent = it.titulo; $('lbS').textContent = it.sub; $('lbPos').textContent = (i + 1) + ' de ' + lista.length;
      $('lbAnt').hidden = $('lbProx').hidden = lista.length < 2; $('lbImg').removeAttribute('src'); $('lbMsg').textContent = 'Carregando…';
      var meu = i; urlPrint(it.path).then(function (u) {
        if (meu !== i) return; $('lbImg').src = u; $('lbMsg').textContent = ''; $('lbAbre').href = u; $('lbBaixa').href = u + (u.indexOf('?') < 0 ? '?' : '&') + 'download=' + encodeURIComponent(API.slug(it.titulo + '-' + it.sub) + '.jpg');
      }).catch(function () { $('lbMsg').textContent = 'Não foi possível abrir esta imagem.'; });
    }
    return { abre: function (l, n) { if (!box) monta(); lista = l; i = Math.max(0, n); box.hidden = false; document.body.style.overflow = 'hidden'; mostra(); $('lbFecha').focus(); } };
  })();
  function renderPrints() {
    var ps = dados.filter(function (x) { return x.tipo === 'print'; });
    var turmas = {}, alunos = {}, refs = {}; ps.forEach(function (x) { var pf = perf[x.user_id]; turmas[(pf && pf.turma) || x.turma] = 1; alunos[x.user_id] = (pf && pf.nome) || x.nome; refs[x.ref] = 1; });
    function opts(id, ph, o) { var cur = $(id).value; $(id).innerHTML = '<option value="">' + ph + '</option>' + o; if (cur) $(id).value = cur; if ($(id).value !== cur) $(id).value = ''; }
    opts('pfTurma', 'Todas as turmas', Object.keys(turmas).sort().map(function (t) { return '<option value="' + esc(t) + '">' + esc(t) + '</option>'; }).join(''));
    opts('pfAluno', 'Todos os alunos', Object.keys(alunos).sort(function (a, b) { return alunos[a].localeCompare(alunos[b], 'pt-BR'); }).map(function (k) { return '<option value="' + k + '">' + esc(alunos[k]) + '</option>'; }).join(''));
    opts('pfRef', 'Todas as atividades', Object.keys(refs).sort().map(function (r) { return '<option value="' + esc(r) + '">' + esc(rotulo(r)) + '</option>'; }).join(''));
    var ft = $('pfTurma').value, fa = $('pfAluno').value, fr = $('pfRef').value;
    var l = ps.filter(function (x) { var pf = perf[x.user_id], tu = (pf && pf.turma) || x.turma; return (!ft || tu === ft) && (!fa || x.user_id === fa) && (!fr || x.ref === fr); });
    $('nprints').textContent = ps.length ? ' (' + ps.length + ')' : '';
    $('pfCont').textContent = l.length + (l.length === 1 ? ' print' : ' prints') + (l.length !== ps.length ? ' de ' + ps.length : '');
    var lb = l.map(function (x) { var pf = perf[x.user_id]; return { path: x.arquivo, titulo: ((pf && pf.nome) || x.nome) + ' • ' + ((pf && pf.turma) || x.turma), sub: rotulo(x.ref) + ' • ' + fmt(x.criado_em) }; });
    $('pgrid').innerHTML = l.map(function (x, k) {
      var pf = perf[x.user_id], nome = (pf && pf.nome) || x.nome;
      return '<figure class="pc"><button class="pth" type="button" data-k="' + k + '" aria-label="Abrir print de ' + esc(nome) + '"><span class="pth-ph">Carregando…</span></button><figcaption><span class="av mdp" data-pa="' + k + '"></span><span><b>' + esc(nome) + '</b><small>' + esc(rotulo(x.ref)) + ' • ' + fmt(x.criado_em) + '</small></span></figcaption></figure>';
    }).join('') || '<p class="vazio">Nenhum print enviado ainda.</p>';
    l.forEach(function (x, k) {
      var pf = perf[x.user_id]; API.avatar(document.querySelector('[data-pa="' + k + '"]'), (pf && pf.nome) || x.nome, pf && pf.avatar);
      var b = document.querySelector('.pth[data-k="' + k + '"]');
      urlPrint(x.arquivo).then(function (u) { var im = document.createElement('img'); im.alt = ''; im.src = u; b.innerHTML = ''; b.appendChild(im); }).catch(function () { b.innerHTML = '<span class="pth-ph">Não foi possível abrir</span>'; });
    });
    document.querySelectorAll('.pth').forEach(function (b) { b.addEventListener('click', function () { Lb.abre(lb, +b.getAttribute('data-k')); }); });
  }
  ['pfTurma', 'pfAluno', 'pfRef'].forEach(function (id) { $(id).addEventListener('change', renderPrints); });
  $('pfAtual').addEventListener('click', function () { carregaRes(); });
  function pg(a, r) { var p = a.prog[r]; return p ? p.feitos.length + '/' + p.total : '–'; }
  function feitasDe(a) { return concl.filter(function (c) { return c.user_id === a.id && !c.automatica; }); }
  function renderRes() {
    var l = agrupa(); window._l = l;
    $('tb').innerHTML = l.map(function (a, i) {
      return '<tr class="lin" data-i="' + i + '"><td><div class="quem"><span class="av mdp" data-av="' + i + '"></span><span><b>' + esc(a.nome) + '</b><br><small>' + esc(a.email) + '</small></span></div></td><td>' + esc(a.turma) + '</td><td>' + pg(a, 'ex1') + '</td><td>' + pg(a, 'ex2') + '</td><td>' + (a.quiz ? a.quiz.ult.nota + '/' + a.quiz.ult.total + (a.quiz.melhor !== a.quiz.ult.nota ? ' (melhor ' + a.quiz.melhor + ')' : '') : '–') + '</td><td>' + feitasDe(a).length + '</td><td>' + a.prints.length + '</td><td>' + fmt(a.ultima) + '</td></tr>';
    }).join('') || '<tr><td colspan="8">Nenhum resultado ainda.</td></tr>';
    document.querySelectorAll('[data-av]').forEach(function (el) { var a = l[+el.getAttribute('data-av')]; API.avatar(el, a.nome, a.avatar); });
    document.querySelectorAll('.lin').forEach(function (tr) { tr.addEventListener('click', function () { detalhe(+tr.getAttribute('data-i')); }); }); $('det').hidden = true;
  }
  function detalhe(i) {
    var a = window._l[i], fe = feitasDe(a).map(function (c) { return ativs.filter(function (x) { return x.id === c.atividade_id; })[0]; }).filter(Boolean);
    var h = '<h3>' + esc(a.nome) + ' • ' + esc(a.turma) + '</h3><p>' + esc(a.email) + '<br>Montagem 1: <b>' + pg(a, 'ex1') + '</b> • Montagem 2: <b>' + pg(a, 'ex2') + '</b>' + (a.quiz ? ' • Quiz: <b>' + a.quiz.ult.nota + '/' + a.quiz.ult.total + '</b>' : '') + '</p>';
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
      if (!confirm('Apagar os resultados de ' + a.nome + '? Não dá para desfazer. (A conta do aluno continua.)')) return;
      Promise.all(a.ids.map(function (id) { return API.apagar('resultados', id); })).then(carregaRes).catch(function (e) { alert('Erro: ' + e.message); });
    });
  }
  $('csv').addEventListener('click', function () {
    var L = [['Nome', 'E-mail', 'Turma', 'Montagem 1 (passos)', 'Montagem 2 (passos)', 'Quiz (ultima nota)', 'Quiz (melhor nota)', 'Atividades feitas', 'Prints', 'Ultima atividade']];
    agrupa().forEach(function (a) { L.push([a.nome, a.email, a.turma, pg(a, 'ex1'), pg(a, 'ex2'), a.quiz ? a.quiz.ult.nota : '', a.quiz ? a.quiz.melhor : '', feitasDe(a).length, a.prints.length, fmt(a.ultima)]); });
    var csv = '﻿' + L.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(';'); }).join('\r\n');
    var b = new Blob([csv], { type: 'text/csv;charset=utf-8' }), u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = 'resultados.csv'; a.click(); URL.revokeObjectURL(u);
  });

  // ===== dúvidas
  $('fduv').addEventListener('change', renderDuv); $('atDuv').addEventListener('click', carregaDuv);
  function carregaDuv() { API.listar('duvidas', 'select=*&order=criado_em.desc&limit=1000').then(function (r) { duv = r; renderDuv(); }).catch(function (e) { if (!expirou(e)) $('duvs').innerHTML = '<p class="msg err">Erro: ' + esc(e.message) + '</p>'; }); }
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
      el.querySelector('.apg').addEventListener('click', function () { if (confirm('Apagar esta dúvida?')) API.apagar('duvidas', id).then(carregaDuv).catch(function (e) { m.textContent = 'Erro: ' + e.message; }); });
    });
  }

  // ===== aulas e atividades
  function carregaAulas() {
    return Promise.all([API.listar('aulas', 'select=*&order=data.desc'), API.listar('atividades', 'select=*&order=ordem.asc,criado_em.asc')]).then(function (r) { aulas = r[0]; ativs = r[1]; renderAulas(); })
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
    function ok(p) { return p.then(function () { return carregaAulas(); }).catch(function (e) { alert('Erro: ' + e.message); }); }
    document.querySelectorAll('.ea').forEach(function (b) { b.addEventListener('click', function () { var a = aulas.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0]; var t = prompt('Título da aula:', a.titulo); if (t === null) return; var d = prompt('Data (AAAA-MM-DD):', a.data); if (t.trim().length > 1 && /^\d{4}-\d{2}-\d{2}$/.test(d || '')) ok(API.atualizar('aulas', a.id, { titulo: t.trim(), data: d })); else alert('Título ou data inválidos.'); }); });
    document.querySelectorAll('.va').forEach(function (b) { b.addEventListener('click', function () { var a = aulas.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0]; ok(API.atualizar('aulas', a.id, { visivel: !a.visivel })); }); });
    document.querySelectorAll('.da').forEach(function (b) { b.addEventListener('click', function () { var a = aulas.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0]; if (confirm('Apagar a aula "' + a.titulo + '"? As atividades dela vão para "Sem aula".')) ok(API.apagar('aulas', a.id)); }); });
    document.querySelectorAll('#aulasLista tr[data-id]').forEach(function (tr) {
      var id = tr.getAttribute('data-id'), x = ativs.filter(function (y) { return y.id === id; })[0];
      tr.querySelector('.mv').addEventListener('change', function (e) { ok(API.atualizar('atividades', id, { aula_id: e.target.value || null })); });
      tr.querySelector('.rn').addEventListener('click', function () { var t = prompt('Novo título:', x.titulo); if (t && t.trim().length > 1) ok(API.atualizar('atividades', id, { titulo: t.trim() })); });
      tr.querySelector('.vs').addEventListener('click', function () { ok(API.atualizar('atividades', id, { visivel: !x.visivel })); });
      tr.querySelector('.dl').addEventListener('click', function () {
        if (!confirm('Apagar "' + x.titulo + '"?' + (x.arquivo ? ' O arquivo enviado também será apagado.' : x.tipo === 'material' ? ' (Se for arquivo do site, ele continua no GitHub.)' : ' O progresso dos alunos nesta atividade deixa de contar.'))) return;
        (x.arquivo ? API.removerArquivo('material', x.arquivo).catch(function () {}) : Promise.resolve()).then(function () { return ok(API.apagar('atividades', id)); });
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
