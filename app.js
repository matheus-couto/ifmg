(function () {
  var EXS = DATA.EXS, QUIZ1 = DATA.QUIZ1, U = null;
  var aulas = [], ativs = [], feitas = {}, prog = {}, quizzes = {}, quizFeitos = {}, quizAtual = null, estado = {};
  function $(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function msg(id, t, c) { var e = $(id); if (!e) return; e.textContent = t; e.className = 'msg' + (c ? ' ' + c : ''); }
  function hora() { return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
  function dh(d) { return new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); }
  var MES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
  function hojeISO() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function tradu(e) {
    var m = e.message || '';
    if (/Invalid login/i.test(m)) return 'E-mail ou senha incorretos.';
    if (/already registered|already been registered/i.test(m)) return 'Este e-mail já tem cadastro. Use "Entrar".';
    if (/Password should be/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
    if (/rate limit/i.test(m)) return 'Muitas tentativas. Espere alguns minutos e tente de novo.';
    if (/Signups not allowed|signup.*disabled/i.test(m)) return 'Os cadastros estão fechados. Fale com o professor.';
    if (/Email not confirmed/i.test(m)) return 'Confirme seu e-mail pelo link que enviamos e depois entre.';
    if (/valid email|invalid format/i.test(m)) return 'Digite um e-mail válido.';
    return m || 'Algo deu errado. Tente de novo.';
  }
  var ICONS = {
    slides: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
    pdf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
    montagem: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M10 6h4M10 10h4M10 14h2"/></svg>',
    quiz: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>',
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>'
  };
  function icone(a) {
    if (a.tipo === 'montagem') return 'montagem'; if (a.tipo === 'quiz') return 'quiz';
    var u = (a.url || a.arquivo || '').toLowerCase();
    if (/\.pptx?$/.test(u)) return 'slides'; if (/\.pdf$/.test(u)) return 'pdf'; return 'link';
  }
  var ROT = { slides: 'Slides', pdf: 'PDF', montagem: 'Atividade interativa', quiz: 'Quiz', link: 'Material' };
  if (!API.configurado()) $('cfg').hidden = false;

  // ===== login / cadastro
  var modo = 'entrar';
  function modoAuth(m) {
    modo = m; $('bEntrar').classList.toggle('on', m === 'entrar'); $('bCad').classList.toggle('on', m === 'cad');
    $('camposCad').hidden = m !== 'cad'; $('go').textContent = m === 'cad' ? 'Criar minha conta' : 'Entrar'; msg('amsg', '');
  }
  $('bEntrar').addEventListener('click', function () { modoAuth('entrar'); });
  $('bCad').addEventListener('click', function () { modoAuth('cad'); });
  $('go').addEventListener('click', function () {
    var em = $('email').value.trim(), se = $('senha').value;
    if (!em || !se) { msg('amsg', 'Preencha e-mail e senha.', 'err'); return; }
    var b = $('go'), p; b.disabled = true; msg('amsg', 'Aguarde…');
    if (modo === 'cad') {
      var n = $('nome').value.trim().replace(/\s+/g, ' '), t = $('turma').value.trim();
      if (n.length < 2 || !t) { msg('amsg', 'Preencha seu nome completo e a turma.', 'err'); b.disabled = false; return; }
      p = API.cadastrar(em, se, n, t).then(function (r) { if (r.confirmar) { msg('amsg', 'Cadastro feito! Confirme seu e-mail pelo link que enviamos e depois toque em Entrar.', 'ok'); throw { pare: 1 }; } });
    } else p = API.entrar(em, se);
    p.then(function () { $('senha').value = ''; msg('amsg', ''); iniciar(); })
      .catch(function (e) { if (!e.pare) msg('amsg', tradu(e), 'err'); }).then(function () { b.disabled = false; });
  });
  $('sair').addEventListener('click', function () { clearInterval(window._cv); Comunidade.fecha(); API.sair(); U = null; iniciar(); });
  function expirou(e) { if (e && e.status === 401) { clearInterval(window._cv); API.sair(); U = null; iniciar(); msg('amsg', 'Sua sessão expirou. Entre de novo.', 'err'); return true; } return false; }

  function cabecalho() { $('quem').textContent = U.nome; API.avatar($('av'), U.nome, U.avatar); }
  // ===== início
  function iniciar() {
    U = API.usuario();
    $('auth').hidden = !!U; $('app').hidden = !U;
    if (!U) return;
    cabecalho();
    $('admin').hidden = U.papel !== 'professor';
    var p = lerProg(); prog = {}; EXS.forEach(function (e) { prog[e.id] = p[e.id] || []; aplica(e.id, prog[e.id]); });
    nRespAnt = -1; Comunidade.usuario(U); Comunidade.verifica(); clearInterval(window._cv); window._cv = setInterval(function () { if (document.hidden) return; if ($('v-comunidade').hidden) Comunidade.verifica(); carregaDuvidas(); }, 90000);
    carregar().then(function () { mostra(location.hash.replace('#', '') || 'aulas'); Extras.inicia(U, aulas, function (ref) { mostra(ref); }); });
    carregaDuvidas();
  }
  function chave() { return 'aula-prog-' + U.id; }
  function lerProg() { try { return JSON.parse(localStorage.getItem(chave()) || '{}'); } catch (e) { return {}; } }
  function gravaProg() { try { localStorage.setItem(chave(), JSON.stringify(prog)); } catch (e) {} }
  function carregar() {
    return Promise.all([
      API.listar('aulas', 'select=*&order=data.desc'),
      API.listar('atividades', 'select=*&order=ordem.asc'),
      API.listar('conclusoes', 'select=atividade_id'),
      API.listar('resultados', 'tipo=eq.progresso&select=ref,dados,criado_em&order=criado_em.desc&limit=100'),
      API.listar('resultados', 'tipo=eq.quiz&select=ref,dados,criado_em&order=criado_em.desc&limit=500'),
      API.listar('quizzes', 'select=*&visivel=eq.true').catch(function () { return null; }) /* antes da migração a tabela não existe */
    ]).then(function (r) {
      aulas = r[0] || []; ativs = r[1] || []; feitas = {}; (r[2] || []).forEach(function (c) { feitas[c.atividade_id] = 1; });
      var vis = {}; (r[3] || []).forEach(function (x) { if (vis[x.ref]) return; vis[x.ref] = 1; if (!(prog[x.ref] && prog[x.ref].length)) { prog[x.ref] = x.dados.feitos || []; aplica(x.ref, prog[x.ref]); } });
      gravaProg();
      quizFeitos = {}; (r[4] || []).forEach(function (x) { if (!quizFeitos[x.ref]) quizFeitos[x.ref] = { dados: x.dados || {}, em: x.criado_em }; });
      quizzes = {}; if (r[5]) r[5].forEach(function (z) { quizzes[z.ref] = z; }); else quizzes.quiz1 = QUIZ1;
      render(); popCombos();
    }).catch(function (e) { if (!expirou(e)) $('lista').innerHTML = '<div class="card"><p class="msg err">Não foi possível carregar as aulas (' + esc(e.message) + ').</p></div>'; });
  }
  function nPassos(ref) { var e = EXS.filter(function (x) { return x.id === ref; })[0]; return e ? e.n : 1; }
  function prontoMont(ref) { return (prog[ref] || []).length >= nPassos(ref); }
  function feita(a) { return !!feitas[a.id] || (a.tipo === 'montagem' && prontoMont(a.ref)) || (a.tipo === 'quiz' && !!quizFeitos[a.ref]); }
  function porAula(id) { return ativs.filter(function (a) { return a.aula_id === id; }); }
  function render() {
    var tot = 0, ok = 0, abertas = [], concl = [];
    aulas.forEach(function (au) {
      var l = porAula(au.id), d = l.filter(feita).length; tot += l.length; ok += d;
      (l.length && d === l.length ? concl : abertas).push(au);
    });
    var pct = tot ? Math.round(100 * ok / tot) : 0, C = 276.46;
    var prox = null;
    abertas.slice().sort(function (a, b) { return a.data < b.data ? -1 : 1; }).some(function (au) { var p = porAula(au.id).filter(function (x) { return !feita(x); })[0]; if (p) { prox = p; return true; } });
    $('ola').textContent = 'Olá, ' + U.nome.split(' ')[0] + '!';
    $('resumo').textContent = tot ? ok + ' de ' + tot + ' atividades concluídas' : 'Nenhuma atividade cadastrada ainda.';
    $('ring').innerHTML = '<svg width="104" height="104" viewBox="0 0 104 104"><circle cx="52" cy="52" r="44" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="10"/><circle cx="52" cy="52" r="44" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + (C * pct / 100) + ' ' + C + '"/></svg><b>' + pct + '%</b>';
    $('proximo').innerHTML = prox ? '<button class="btn wh" data-abre="' + prox.id + '" type="button" style="margin-top:12px">Continuar: ' + esc(prox.titulo) + ' →</button>' : (tot ? '<p>Tudo em dia! 🎉</p>' : '');
    var h = '';
    if (abertas.length) h += '<h3 class="sec">Em aberto</h3>' + abertas.map(function (a) { return cartao(a, true); }).join('');
    if (concl.length) h += '<h3 class="sec">Concluídas</h3>' + concl.map(function (a) { return cartao(a, false); }).join('');
    var outros = porAula(null);
    if (outros.length) h += '<h3 class="sec">Material do curso</h3>' + cartao(null, false, outros);
    $('lista').innerHTML = h || '<div class="card">Nenhuma aula cadastrada ainda.</div>';
  }
  function cartao(au, aberta, extra) {
    var key = au ? au.id : 'outros'; if (estado[key] === undefined) estado[key] = aberta; aberta = estado[key];
    var l = extra || porAula(au.id), d = l.filter(feita).length, hoje = au && au.data === hojeISO(), okc = l.length && d === l.length;
    var dt = au ? au.data.split('-') : null;
    var badge = au ? '<div class="dt"><b>' + parseInt(dt[2], 10) + '</b><span>' + MES[parseInt(dt[1], 10) - 1] + '</span></div>' : '<div class="dt"><b>📚</b><span>CURSO</span></div>';
    var chip = !au ? '' : hoje ? '<span class="chip hoje">Hoje</span>' : okc ? '<span class="chip ok">Concluída</span>' : '<span class="chip em">Em aberto</span>';
    var titulo = au ? au.titulo : 'Outros materiais do curso', sub = au ? (au.resumo || '') : 'Slides do planejamento e planilhas';
    return '<div class="aula' + (hoje ? ' hoje' : '') + (okc ? ' ok' : '') + (aberta ? ' aberta' : '') + '" data-key="' + key + '"><button class="ah" type="button" data-tog="1">' + badge + '<div class="tt"><strong>' + esc(titulo) + '</strong><small>' + esc(sub) + (l.length ? ' • ' + d + '/' + l.length : '') + '</small></div>' + chip + '<span class="cv">⌄</span></button><div class="ab">' + (l.length ? l.map(linha).join('') : '<div class="vazio">Sem atividades nesta aula.</div>') + '</div></div>';
  }
  function linha(a) {
    var ic = icone(a), f = feita(a), acao, sub = ROT[ic];
    if (a.tipo === 'montagem') { var n = (prog[a.ref] || []).length, t = nPassos(a.ref); sub = 'Atividade interativa • ' + n + '/' + t + ' passos'; acao = '<button class="go pri" data-abre="' + a.id + '" type="button">' + (f ? 'Rever' : n ? 'Continuar' : 'Fazer') + '</button>'; }
    else if (a.tipo === 'quiz') acao = '<button class="go pri" data-abre="' + a.id + '" type="button">' + (f ? 'Refazer' : 'Fazer') + '</button>';
    else acao = a.url ? '<a class="go" href="' + esc(a.url) + '" target="_blank" rel="noopener">Abrir</a>' : '<button class="go" data-arq="' + esc(a.arquivo) + '" type="button">Abrir</button>';
    var ck = a.tipo === 'material' ? '<button class="ck' + (f ? ' on' : '') + '" data-ck="' + a.id + '" type="button" aria-label="' + (f ? 'Desmarcar' : 'Marcar como feito') + ': ' + esc(a.titulo) + '" title="' + (f ? 'Concluída' : 'Marcar como feita') + '">' + (f ? ICONS.ok : '') + '</button>' : '<span class="ck' + (f ? ' on' : '') + '" aria-label="' + (f ? 'Concluída' : 'Pendente') + '">' + (f ? ICONS.ok : '') + '</span>';
    return '<div class="at"><div class="ic ' + ic + '">' + ICONS[ic] + '</div><div class="nm"><strong>' + esc(a.titulo) + '</strong><small>' + sub + '</small></div>' + acao + ck + '</div>';
  }
  $('lista').addEventListener('click', function (ev) { clique(ev); });
  $('proximo').addEventListener('click', function (ev) { clique(ev); });
  function clique(ev) {
    var t = ev.target.closest('[data-tog],[data-ck],[data-abre],[data-arq]'); if (!t) return;
    if (t.hasAttribute('data-tog')) { var cd = t.parentNode; cd.classList.toggle('aberta'); estado[cd.getAttribute('data-key')] = cd.classList.contains('aberta'); return; }
    if (t.hasAttribute('data-ck')) { alterna(t.getAttribute('data-ck')); return; }
    if (t.hasAttribute('data-abre')) { var a = ativs.filter(function (x) { return x.id === t.getAttribute('data-abre'); })[0]; mostra(a.tipo === 'quiz' ? 'quiz/' + a.ref : a.ref); return; }
    if (t.hasAttribute('data-arq')) {
      var jan = window.open('', '_blank'); /* abre já no clique, senão o navegador bloqueia o pop-up */
      if (jan) { try { jan.document.title = 'Abrindo…'; jan.document.body.style.cssText = 'font:16px system-ui;padding:24px'; jan.document.body.textContent = 'Abrindo o arquivo…'; } catch (e) {} }
      API.urlAssinada('material', t.getAttribute('data-arq')).then(function (u) { if (jan) jan.location.href = u; else window.location.href = u; }).catch(function (e) { if (jan) jan.close(); API.toast('Não foi possível abrir o arquivo: ' + e.message, 'err'); });
    }
  }
  function marca(id, v) {
    if (!!feitas[id] === v) return Promise.resolve();
    if (v) feitas[id] = 1; else delete feitas[id];
    return (v ? API.inserirIgnora('conclusoes', { atividade_id: id }) : API.apagarFiltro('conclusoes', 'atividade_id=eq.' + encodeURIComponent(id))).catch(function (e) { if (v) delete feitas[id]; else feitas[id] = 1; expirou(e); render(); });
  }
  function alterna(id) { marca(id, !feitas[id]).then(render); render(); }
  function ativPorRef(ref, tipo) { return ativs.filter(function (a) { return a.ref === ref && a.tipo === tipo; })[0]; }

  // ===== navegação
  function mostra(v) {
    var hash = v, qref = v === 'quiz' ? 'quiz1' : (/^quiz\//.test(v) ? v.slice(5) : null);
    if (qref) { v = 'quiz'; hash = 'quiz/' + qref; desenhaQuiz(qref); }
    var ids = ['aulas', 'ex1', 'ex2', 'ex3', 'ex4', 'quiz', 'duvidas', 'perfil', 'comunidade', 'recursos']; if (ids.indexOf(v) < 0) v = hash = 'aulas';
    ids.forEach(function (i) { $('v-' + i).hidden = i !== v; });
    var aba = (v === 'duvidas' || v === 'perfil' || v === 'comunidade' || v === 'recursos') ? v : 'aulas'; if (v === 'perfil') abrePerfil(); if (v === 'comunidade') Comunidade.abre(); else Comunidade.fecha(); if (/^ex\d$/.test(v)) { carregaMeus(v); revelaSeJa(v); }
    if (v === 'recursos') Recursos.abre(aulas); if (v === 'duvidas') vistoDuvidas();
    document.querySelectorAll('.tabs button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-v') === aba); });
    try { history.replaceState(null, '', '#' + hash); } catch (e) {}
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('.tabs button').forEach(function (b) { b.addEventListener('click', function () { mostra(b.getAttribute('data-v')); if (b.getAttribute('data-v') === 'aulas') render(); }); });
  $('av').addEventListener('click', function () { mostra('perfil'); });
  document.querySelectorAll('.volta').forEach(function (b) { b.addEventListener('click', function () { render(); mostra('aulas'); }); });

  // ===== perfil
  var novaFoto = null, tirarFoto = false;
  function abrePerfil() {
    novaFoto = null; tirarFoto = false; $('pfoto').value = ''; $('pfoto').dispatchEvent(new Event('change')); $('psenha').value = '';
    $('pnome').value = U.nome; $('pturma').value = U.turma; $('pemail').value = U.email; msg('pfmsg', '');
    API.avatar($('pfav'), U.nome, U.avatar); $('pfrem').hidden = !U.avatar;
  }
  $('pfoto').addEventListener('change', function () {
    var f = $('pfoto').files[0]; novaFoto = f || null;
    if (f) { tirarFoto = false; var el = $('pfav'); el.removeAttribute('data-c'); el.innerHTML = ''; var im = document.createElement('img'); im.alt = 'Prévia da foto'; im.src = URL.createObjectURL(f); el.appendChild(im); $('pfrem').hidden = false; }
    else if (!tirarFoto) { API.avatar($('pfav'), $('pnome').value || U.nome, U.avatar); $('pfrem').hidden = !U.avatar; }
  });
  $('pfrem').addEventListener('click', function () {
    tirarFoto = true; novaFoto = null; $('pfoto').value = ''; $('pfoto').dispatchEvent(new Event('change'));
    var el = $('pfav'); el.removeAttribute('data-c'); el.innerHTML = ''; el.textContent = ($('pnome').value || U.nome).trim().charAt(0).toUpperCase(); $('pfrem').hidden = true;
  });
  $('psalva').addEventListener('click', function () {
    var n = $('pnome').value.trim().replace(/\s+/g, ' '), t = $('pturma').value.trim(), se = $('psenha').value, b = $('psalva');
    if (n.length < 2 || !t) { msg('pfmsg', 'Preencha o nome completo e a turma.', 'err'); return; }
    if (se && se.length < 6) { msg('pfmsg', 'A nova senha precisa ter pelo menos 6 caracteres.', 'err'); return; }
    b.disabled = true; msg('pfmsg', 'Salvando…');
    var antigo = U.avatar, avatar = U.avatar, p = Promise.resolve();
    if (novaFoto) p = API.quadrado(novaFoto, 320).then(function (blob) { var path = U.id + '/foto-' + Date.now() + '.jpg'; return API.enviarArquivo('avatares', path, blob).then(function () { avatar = path; }); });
    else if (tirarFoto) avatar = '';
    p.then(function () { return API.atualizarPerfil({ nome: n, turma: t, avatar: avatar }, se); })
      .then(function () {
        if (antigo && antigo !== avatar) API.removerArquivo('avatares', antigo).catch(function () {});
        U = API.usuario(); cabecalho(); render(); novaFoto = null; tirarFoto = false; $('pfoto').value = ''; $('pfoto').dispatchEvent(new Event('change')); $('psenha').value = '';
        API.avatar($('pfav'), U.nome, U.avatar); $('pfrem').hidden = !U.avatar; msg('pfmsg', 'Perfil salvo às ' + hora() + ' ✓', 'ok');
      })
      .catch(function (e) { if (!expirou(e)) msg('pfmsg', 'Não foi possível salvar: ' + tradu(e), 'err'); }).then(function () { b.disabled = false; });
  });

  // ===== montagem
  /* montagens 3 e 4: primeiro o rascunho (sem passos); o passo a passo aparece quando o aluno pede ou se já marcou algum passo */
  function chaveRev(id) { return 'revela-' + (U ? U.id : '') + '-' + id; }
  function revela(id) { var pp = $('pp-' + id), rb = $('rb-' + id); if (!pp) return; pp.hidden = false; if (rb) rb.hidden = true; }
  function revelaSeJa(id) { var ja = false; try { ja = localStorage.getItem(chaveRev(id)) === '1'; } catch (e) {} if (ja || (prog[id] || []).length) revela(id); }
  document.querySelectorAll('[data-revela]').forEach(function (b) {
    b.addEventListener('click', function () {
      var id = b.getAttribute('data-revela'); try { localStorage.setItem(chaveRev(id), '1'); } catch (e) {}
      revela(id); $('pp-' + id).scrollIntoView({ behavior: 'smooth' });
    });
  });
  var timers = {};
  function feitos(id) { var r = []; document.querySelectorAll('.passo[data-ex="' + id + '"]').forEach(function (li) { if (li.querySelector('input').checked) r.push(+li.getAttribute('data-i')); }); return r; }
  function aplica(id, f) { document.querySelectorAll('.passo[data-ex="' + id + '"]').forEach(function (li) { li.querySelector('input').checked = f.indexOf(+li.getAttribute('data-i')) >= 0; }); atualiza(id); }
  function atualiza(id) {
    var l = document.querySelectorAll('.passo[data-ex="' + id + '"]'), d = 0;
    l.forEach(function (li) { var c = li.querySelector('input').checked; li.classList.toggle('ok', c); if (c) d++; });
    $('b-' + id).style.width = (100 * d / l.length) + '%'; $('p-' + id).textContent = d + ' de ' + l.length + ' passos';
  }
  function enviaProg(id) {
    msg('s-' + id, 'Enviando…');
    return API.inserir('resultados', { nome: U.nome, turma: U.turma, tipo: 'progresso', ref: id, dados: { feitos: feitos(id), total: nPassos(id) } })
      .then(function () { msg('s-' + id, 'Progresso salvo às ' + hora() + ' ✓', 'ok'); })
      .catch(function (e) { if (!expirou(e)) msg('s-' + id, 'Não salvou (' + e.message + '). Toque em "Salvar agora".', 'err'); });
  }
  document.querySelectorAll('.passo input').forEach(function (c) {
    c.addEventListener('change', function () {
      var li = c.closest('.passo'), id = li.getAttribute('data-ex'); atualiza(id);
      prog[id] = feitos(id); gravaProg();
      var a = ativPorRef(id, 'montagem'); if (a) marca(a.id, prontoMont(id));
      clearTimeout(timers[id]); msg('s-' + id, 'Alteração pendente…'); timers[id] = setTimeout(function () { enviaProg(id); }, 2000);
    });
  });
  document.querySelectorAll('[data-envia]').forEach(function (b) { b.addEventListener('click', function () { var id = b.getAttribute('data-envia'); clearTimeout(timers[id]); enviaProg(id); }); });
  // prints (vários por vez, com lista dos já enviados e avaliação do professor)
  var MAXP = 5;
  function limpaPrints(id) { var i = $('parq-' + id); i.value = ''; i.dispatchEvent(new Event('change')); }
  document.querySelectorAll('[data-parq]').forEach(function (inp) {
    inp.addEventListener('change', function () {
      var id = inp.getAttribute('data-parq'), f = inp.files, box = $('prevs-' + id); box.innerHTML = '';
      if (f.length > MAXP) { API.toast('Escolha no máximo ' + MAXP + ' imagens por vez.', 'err'); limpaPrints(id); return; }
      Array.prototype.forEach.call(f, function (x) { var im = document.createElement('img'); im.src = URL.createObjectURL(x); im.alt = 'Prévia do print'; box.appendChild(im); });
    });
  });
  var STATUS = { visto: ['✓ Visto pelo professor', 'ok'], ajustar: ['Precisa de ajustes', 'aj'] };
  function carregaMeus(id) {
    var box = $('meus-' + id); if (!box) return;
    Promise.all([API.listar('resultados', 'tipo=eq.print&ref=eq.' + id + '&select=id,arquivo,criado_em&order=criado_em.desc'), API.listar('avaliacoes', 'select=resultado_id,status,comentario')]).then(function (r) {
      var av = {}; (r[1] || []).forEach(function (a) { av[a.resultado_id] = a; }); var l = r[0] || [];
      $('meusT-' + id).textContent = l.length ? 'Meus prints desta montagem (' + l.length + ')' : 'Meus prints desta montagem';
      box.innerHTML = l.map(function (p, k) {
        var a = av[p.id], st = a ? STATUS[a.status] : null;
        return '<figure class="mp"><button type="button" class="mp-i" data-k="' + k + '" aria-label="Ampliar print"><span class="pth-ph">Carregando…</span></button><figcaption><small>' + dh(p.criado_em) + '</small>' + (st ? '<span class="chip st ' + st[1] + '">' + st[0] + '</span>' : '<span class="chip st">Aguardando análise</span>') + (a && a.comentario ? '<p class="mp-c">“' + esc(a.comentario) + '”</p>' : '') + '<button type="button" class="link mp-x" data-del="' + p.id + '" data-arq="' + esc(p.arquivo) + '">Apagar</button></figcaption></figure>';
      }).join('') || '<p class="vazio">Você ainda não enviou prints desta montagem.</p>';
      l.forEach(function (p, k) { var b = box.querySelector('.mp-i[data-k="' + k + '"]'); API.url('prints', p.arquivo).then(function (u) { var im = document.createElement('img'); im.alt = 'Print enviado'; im.src = u; b.innerHTML = ''; b.appendChild(im); }).catch(function () { b.textContent = 'Indisponível'; }); });
      box._l = l;
    }).catch(function (e) { if (!expirou(e)) box.innerHTML = '<p class="msg err">Não foi possível carregar seus prints (' + esc(e.message) + ').</p>'; });
  }
  document.querySelectorAll('.meus').forEach(function (box) {
    var id = box.id.replace('meus-', '');
    box.addEventListener('click', function (ev) {
      var i = ev.target.closest('.mp-i'), d = ev.target.closest('[data-del]');
      if (i) { Lb.abre((box._l || []).map(function (p) { return { path: p.arquivo, titulo: 'Meu print', sub: dh(p.criado_em) }; }), +i.getAttribute('data-k')); }
      else if (d) { API.confirma('Apagar este print?', 'O professor não verá mais esta imagem.', 'Apagar', true).then(function (ok) { if (!ok) return; API.apagar('resultados', d.getAttribute('data-del')).then(function () { API.removerArquivo('prints', d.getAttribute('data-arq')).catch(function () {}); API.toast('Print apagado.'); carregaMeus(id); }).catch(function (e) { API.toast('Não foi possível apagar: ' + e.message, 'err'); }); }); }
    });
  });
  document.querySelectorAll('[data-penv]').forEach(function (b) {
    b.addEventListener('click', function () {
      var id = b.getAttribute('data-penv'), f = Array.prototype.slice.call($('parq-' + id).files);
      if (!f.length) { msg('pmsg-' + id, 'Escolha pelo menos uma imagem.', 'err'); return; }
      b.disabled = true; var n = 0, falhou = null;
      f.reduce(function (cadeia, arq, i) {
        return cadeia.then(function () {
          msg('pmsg-' + id, 'Enviando ' + (i + 1) + ' de ' + f.length + '…');
          return API.comprimir(arq, 1280).then(function (blob) {
            var path = U.id + '/' + id + '-' + Date.now() + '-' + i + '.jpg';
            return API.enviarArquivo('prints', path, blob).then(function () { return API.inserir('resultados', { nome: U.nome, turma: U.turma, tipo: 'print', ref: id, dados: {}, arquivo: path }); });
          }).then(function () { n++; });
        });
      }, Promise.resolve()).catch(function (e) { falhou = e; }).then(function () {
        b.disabled = false;
        if (n) { msg('pmsg-' + id, n + (n === 1 ? ' print enviado' : ' prints enviados') + ' às ' + hora() + ' ✓' + (falhou ? ' (' + (f.length - n) + ' não enviado(s): ' + falhou.message + ')' : ''), falhou ? 'err' : 'ok'); API.toast(n + (n === 1 ? ' print enviado ✓' : ' prints enviados ✓')); limpaPrints(id); carregaMeus(id); }
        else if (!expirou(falhou)) msg('pmsg-' + id, 'Não enviou: ' + (falhou && falhou.message), 'err');
      });
    });
  });

  // ===== quiz (qualquer quiz cadastrado; não vale nota, serve para revisar)
  var LET = 'ABCD';
  function desenhaQuiz(ref) {
    var z = quizzes[ref], box = $('qbox'); quizAtual = z || null;
    if (!z) { box.innerHTML = '<h2>Quiz não encontrado</h2><p>Este quiz não está disponível. Volte às aulas e tente de novo.</p>'; return; }
    var f = quizFeitos[ref], ps = z.perguntas || [];
    box.innerHTML = '<h2>' + esc(z.titulo) + '</h2>' + (z.descricao ? '<p>' + esc(z.descricao) + '</p>' : '') +
      '<p class="msg">Responda e toque em <b>Ver meu resultado</b>. Não vale nota: é para você revisar. O professor vê o resultado para saber o que explicar de novo.' + (f && f.dados.total ? ' Da última vez você acertou <b>' + f.dados.nota + ' de ' + f.dados.total + '</b> (' + dh(f.em) + ').' : '') + '</p>' +
      '<form id="qz">' + ps.map(function (q, i) {
        return '<fieldset class="q" data-i="' + i + '"><legend>' + (i + 1) + '. ' + esc(q.p) + '</legend>' + (q.ops || []).map(function (o, k) { return '<label><input type="radio" name="q' + i + '" value="' + k + '"> <b>' + LET[k] + '</b>) ' + esc(o) + '</label>'; }).join('') + '<p class="ex" hidden></p></fieldset>';
      }).join('') + '<p class="nota" id="nota" hidden></p><p class="msg" id="qmsg"></p><button class="btn" id="qenv" type="submit">Ver meu resultado</button> <button class="btn sec" id="qrefaz" type="button" hidden>Refazer o quiz</button></form>';
    $('qz').addEventListener('submit', enviaQuiz);
    $('qrefaz').addEventListener('click', function () { desenhaQuiz(ref); window.scrollTo(0, 0); });
  }
  function enviaQuiz(ev) {
    ev.preventDefault(); var z = quizAtual; if (!z) return;
    var Q = z.perguntas || [], resp = [], acertos = 0, falta = 0;
    Q.forEach(function (q, i) { var r = document.querySelector('#qz input[name="q' + i + '"]:checked'); if (!r) { falta++; resp.push(-1); } else resp.push(+r.value); });
    if (falta) { msg('qmsg', falta === 1 ? 'Falta responder 1 pergunta.' : 'Faltam ' + falta + ' perguntas para responder.', 'err'); var pri = resp.indexOf(-1), fsp = document.querySelector('#qz fieldset.q[data-i="' + pri + '"]'); if (fsp) fsp.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    Q.forEach(function (q, i) {
      var fs = document.querySelector('#qz fieldset.q[data-i="' + i + '"]'), ok = resp[i] === q.c; if (ok) acertos++;
      fs.classList.add(ok ? 'certo' : 'errado'); var p = fs.querySelector('.ex'); p.hidden = false; p.textContent = (ok ? 'Certo! ' : 'Resposta certa: ' + LET[q.c] + '. ') + (q.e || '');
      fs.querySelectorAll('input').forEach(function (x) { x.disabled = true; });
    });
    $('nota').hidden = false; $('nota').textContent = 'Você acertou ' + acertos + ' de ' + Q.length;
    $('qenv').hidden = true; $('qrefaz').hidden = false; msg('qmsg', 'Enviando o resultado…');
    var dados = { nota: acertos, total: Q.length, respostas: resp };
    API.inserir('resultados', { nome: U.nome, turma: U.turma, tipo: 'quiz', ref: z.ref, dados: dados })
      .then(function () { msg('qmsg', 'Resultado enviado ao professor às ' + hora() + ' ✓', 'ok'); quizFeitos[z.ref] = { dados: dados, em: new Date().toISOString() }; var a = ativPorRef(z.ref, 'quiz'); if (a) marca(a.id, true); })
      .catch(function (e) { if (!expirou(e)) msg('qmsg', 'O resultado não foi enviado (' + e.message + '). Tente refazer mais tarde.', 'err'); });
  }

  // ===== dúvidas
  function popCombos() {
    var da = $('daula'), cur = da.value;
    da.innerHTML = '<option value="">Assunto geral (nenhuma aula)</option>' + aulas.map(function (a) { return '<option value="' + a.id + '">' + a.data.split('-').reverse().slice(0, 2).join('/') + ' • ' + esc(a.titulo) + '</option>'; }).join('');
    if (cur) da.value = cur; popAtiv();
  }
  function popAtiv() {
    var au = $('daula').value, da = $('dativ'), l;
    if (au) l = '<option value="">Nenhum exercício ou atividade em especial</option>' + porAula(au).map(function (a) { return '<option value="' + a.id + '">' + esc(a.titulo) + '</option>'; }).join('');
    else l = '<option value="">Nenhum exercício ou atividade em especial</option>' + aulas.map(function (a) { var p = porAula(a.id); return p.length ? '<optgroup label="' + esc(a.titulo) + '">' + p.map(function (x) { return '<option value="' + x.id + '">' + esc(x.titulo) + '</option>'; }).join('') + '</optgroup>' : ''; }).join('');
    da.innerHTML = l;
  }
  $('daula').addEventListener('change', popAtiv);
  $('dativ').addEventListener('change', function () { var a = ativs.filter(function (x) { return x.id === $('dativ').value; })[0]; if (a && a.aula_id && $('daula').value !== a.aula_id) { $('daula').value = a.aula_id; popAtiv(); $('dativ').value = a.id; } });
  function miniaturas(paths, cont) {
    paths.forEach(function (p) {
      var im = document.createElement('img'); im.alt = 'Print enviado'; im.style.cssText = 'width:110px;height:110px;object-fit:cover;border-radius:10px;border:1px solid #E5E7EB;cursor:zoom-in';
      cont.appendChild(im);
      API.url('prints', p).then(function (u) { im.src = u; im.addEventListener('click', function () { window.open(u, '_blank'); }); }).catch(function () { im.remove(); });
    });
  }
  $('dprint').addEventListener('change', function () {
    var f = $('dprint').files, box = $('dprev'); box.innerHTML = '';
    if (f.length > 3) { msg('dmsg', 'Escolha no máximo 3 imagens.', 'err'); $('dprint').value = ''; $('dprint').dispatchEvent(new Event('change')); return; }
    msg('dmsg', '');
    Array.prototype.forEach.call(f, function (x) { var im = document.createElement('img'); im.src = URL.createObjectURL(x); im.alt = 'Pré-visualização'; im.style.cssText = 'width:110px;height:110px;object-fit:cover;border-radius:10px;border:1px solid var(--ln)'; box.appendChild(im); });
  });
  /* selo na aba Dúvidas quando o professor responde (guarda no aparelho quando o aluno viu pela última vez) */
  var nRespAnt = -1;
  function chaveDuv() { return 'duv-visto-' + U.id; }
  function lerVistoDuv() { try { return localStorage.getItem(chaveDuv()) || ''; } catch (e) { return ''; } }
  function seloDuv(n) { var el = $('dbadge'); el.textContent = n > 9 ? '9+' : n; el.hidden = !n; }
  function vistoDuvidas() { try { localStorage.setItem(chaveDuv(), new Date().toISOString()); } catch (e) {} seloDuv(0); }
  function carregaDuvidas() {
    API.listar('duvidas', 'select=texto,resposta,respondido_em,criado_em,aula_txt,atividade_txt,arquivos&order=criado_em.desc').then(function (ds) {
      var visto = lerVistoDuv(), novas = ds.filter(function (d) { return d.resposta && d.respondido_em && (!visto || new Date(d.respondido_em).getTime() > new Date(visto).getTime()); }), abertaAgora = !$('v-duvidas').hidden;
      if (nRespAnt >= 0 && novas.length > nRespAnt && !abertaAgora) API.toast('O professor respondeu sua dúvida ✓');
      nRespAnt = novas.length; seloDuv(abertaAgora ? 0 : novas.length); if (abertaAgora) vistoDuvidas();
      var nova = {}; novas.forEach(function (d) { nova[d.criado_em] = 1; });
      $('minhas').innerHTML = ds.length ? ds.map(function (d, i) {
        var onde = [d.aula_txt, d.atividade_txt].filter(Boolean).map(esc).join(' • ') || 'Assunto geral';
        return '<div class="duv"><div class="meta">' + onde + ' • ' + dh(d.criado_em) + '</div><div>' + esc(d.texto) + '</div>' + ((d.arquivos || []).length ? '<div class="gal" id="dg' + i + '" style="margin-top:8px"></div>' : '') + (d.resposta ? '<div class="resp"><b>Resposta do professor</b>' + (nova[d.criado_em] ? ' <span class="chip hoje">Nova</span>' : '') + ' (' + dh(d.respondido_em) + ')<br>' + esc(d.resposta) + '</div>' : '<div class="meta">Aguardando resposta…</div>') + '</div>';
      }).join('') : '<p>Você ainda não enviou nenhuma dúvida.</p>';
      ds.forEach(function (d, i) { if ((d.arquivos || []).length) miniaturas(d.arquivos, $('dg' + i)); });
    }).catch(function (e) { if (!expirou(e)) $('minhas').innerHTML = '<p class="msg err">Não foi possível carregar (' + esc(e.message) + ').</p>'; });
  }
  $('denv').addEventListener('click', function () {
    var t = $('dtxt').value.trim(); if (t.length < 2) { msg('dmsg', 'Escreva a mensagem.', 'err'); return; }
    var f = $('dprint').files, b = $('denv'); b.disabled = true; msg('dmsg', 'Enviando…');
    var au = aulas.filter(function (x) { return x.id === $('daula').value; })[0], at = ativs.filter(function (x) { return x.id === $('dativ').value; })[0];
    var ts = Date.now(), caminhos = [];
    Promise.all(Array.prototype.map.call(f, function (x, i) {
      return API.comprimir(x, 1280).then(function (blob) { var p = U.id + '/duvida-' + ts + '-' + i + '.jpg'; return API.enviarArquivo('prints', p, blob).then(function () { caminhos.push(p); }); });
    })).then(function () {
      return API.inserir('duvidas', { nome: U.nome, turma: U.turma, ref: at ? (at.ref || 'material') : 'geral', texto: t, aula_id: au ? au.id : null, atividade_id: at ? at.id : null, aula_txt: au ? au.data.split('-').reverse().slice(0, 2).join('/') + ' • ' + au.titulo : null, atividade_txt: at ? at.titulo : null, arquivos: caminhos });
    }).then(function () { msg('dmsg', 'Enviado ✓', 'ok'); $('dtxt').value = ''; $('dprint').value = ''; $('dprint').dispatchEvent(new Event('change')); $('dprev').innerHTML = ''; carregaDuvidas(); })
      .catch(function (e) { if (!expirou(e)) msg('dmsg', 'Não enviou: ' + e.message, 'err'); }).then(function () { b.disabled = false; });
  });
  iniciar();
})();
