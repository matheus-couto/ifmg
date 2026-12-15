/* Painel do professor: visão geral, prints (avaliação), comunidade (moderação), alunos (administração), presença e avisos. */
(function () {
  var esc = API.esc, fmt = API.fmt;
  function $(i) { return document.getElementById(i); }
  function hojeISO() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dbr(d) { var p = d.split('-'); return p[2] + '/' + p[1]; }
  var S = { carregado: false, aulas: [], perfis: {}, pub: {}, res: [], aval: {}, pres: [], fb: [], posts: [], coms: [], curt: [], den: [], avisos: [], duv: [] }, atual = 'geral', erros = [];
  var ROT = { ex1: 'Montagem 1', ex2: 'Montagem 2' }; function rot(r) { return ROT[r] || r || 'Print'; }
  function q(t, query) { return API.listarTodos(t, query).catch(function (e) { erros.push(t + ': ' + e.message); return []; }); }
  function alunos() { return Object.keys(S.pub).filter(function (k) { return !S.pub[k].professor; }).map(function (k) { var p = S.pub[k], f = S.perfis[k] || {}; return { id: k, nome: p.nome || f.nome || '?', turma: p.turma || f.turma || '-', avatar: p.avatar, email: f.email || '', silenciado: !!p.silenciado }; }).sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); }); }
  function pessoa(id) { var p = S.pub[id] || {}; return { nome: p.nome || 'Aluno(a)', turma: p.turma || '', avatar: p.avatar }; }
  function carrega() {
    erros = [];
    return Promise.all([q('aulas', 'select=*&order=data.asc'), q('perfis', 'select=*&order=user_id'), q('perfis_publicos', 'select=*&order=user_id'),
      q('resultados', 'select=id,user_id,nome,turma,tipo,ref,arquivo,criado_em&order=criado_em.desc,id.desc'), q('avaliacoes', 'select=*&order=resultado_id'),
      q('presencas', 'select=*&order=criado_em,user_id'), q('feedback_aula', 'select=*&order=aula_id,user_id'), q('posts', 'select=*&order=criado_em.desc,id'), q('comentarios', 'select=*&order=criado_em.asc,id'),
      q('curtidas', 'select=post_id,user_id&order=post_id,user_id'), q('denuncias', 'select=*&order=criado_em.desc,id'), q('avisos', 'select=*&order=criado_em.desc,id'), q('duvidas', 'select=id,user_id,nome,resposta,criado_em&order=criado_em.desc,id')
    ]).then(function (r) {
      S.aulas = r[0]; S.perfis = {}; r[1].forEach(function (x) { S.perfis[x.user_id] = x; }); S.pub = {}; r[2].forEach(function (x) { S.pub[x.user_id] = x; });
      S.res = r[3]; S.aval = {}; r[4].forEach(function (x) { S.aval[x.resultado_id] = x; }); S.pres = r[5]; S.fb = r[6]; S.posts = r[7]; S.coms = r[8]; S.curt = r[9]; S.den = r[10]; S.avisos = r[11]; S.duv = r[12];
      S.carregado = true; badges();
    });
  }
  function badges() {
    var pr = S.res.filter(function (x) { return x.tipo === 'print' && !S.aval[x.id]; }).length, dn = S.den.filter(function (d) { return !d.resolvida; }).length;
    setB('nprints', pr); setB('ncom', dn);
  }
  function setB(id, n) { var e = $(id); if (e) e.textContent = n ? ' (' + n + ')' : ''; }
  function abre(id) { atual = id; if (!S.carregado) return; var m = { geral: geral, prints: prints, com: com, alunos: alunosTab, pres: presenca, avisos: avisosTab }[id]; if (m) m(); }
  function recarrega() { return carrega().then(function () { abre(atual); if (erros.length) API.toast('Alguns dados não carregaram: ' + erros[0], 'err'); }); }
  document.addEventListener('prof-pronto', function () { carrega().then(function () { abre(atual); if (erros.length) API.toast('Alguns dados não carregaram: ' + erros[0], 'err'); }); });
  document.addEventListener('aba', function (e) { abre(e.detail); });
  function irPara(aba) { var b = document.querySelector('.tabs button[data-aba="' + aba + '"]'); if (b) b.click(); }
  function csv(nome, linhas) {
    var t = '﻿' + linhas.map(function (r) { return r.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(';'); }).join('\r\n');
    var u = URL.createObjectURL(new Blob([t], { type: 'text/csv;charset=utf-8' })), a = document.createElement('a'); a.href = u; a.download = nome; a.click(); URL.revokeObjectURL(u);
  }
  function av(el, id) { var p = pessoa(id); API.avatar(el, p.nome, p.avatar); }
  function pintaAvatares(raiz) { (raiz || document).querySelectorAll('.av[data-u]').forEach(function (el) { av(el, el.getAttribute('data-u')); }); }
  function agoraErro(e) { API.toast('Não foi possível concluir: ' + e.message, 'err'); }

  // ================= VISÃO GERAL
  function geral() {
    var al = alunos(), hoje = hojeISO(), aulaHoje = S.aulas.filter(function (a) { return a.data === hoje; })[0];
    var presHoje = aulaHoje ? S.pres.filter(function (p) { return p.aula_id === aulaHoje.id; }).length : 0;
    var semAval = S.res.filter(function (x) { return x.tipo === 'print' && !S.aval[x.id]; }).length, duvP = S.duv.filter(function (d) { return !d.resposta; }).length, den = S.den.filter(function (d) { return !d.resolvida; }).length;
    var d24 = S.posts.filter(function (p) { return Date.now() - new Date(p.criado_em).getTime() < 864e5; }).length;
    function card(ic, n, rot2, aba, destaque) { return '<button type="button" class="stat' + (destaque && n ? ' alerta' : '') + '" data-ir="' + aba + '"><span class="st-i">' + ic + '</span><b>' + n + '</b><small>' + rot2 + '</small></button>'; }
    var h = '<div class="stats">' + card('👥', al.length, 'alunos cadastrados', 'alunos') + card('✋', aulaHoje ? presHoje + '/' + al.length : '–', aulaHoje ? 'presentes hoje' : 'sem aula hoje', 'pres') + card('🖼️', semAval, 'prints sem avaliação', 'prints', true) + card('❓', duvP, 'dúvidas sem resposta', 'duv', true) + card('🚩', den, 'denúncias abertas', 'com', true) + card('💬', d24, 'publicações em 24 h', 'com') + '</div>';
    // termômetro
    var comFb = S.aulas.filter(function (a) { return S.fb.some(function (f) { return f.aula_id === a.id; }); }), sel = (window._geralAula && comFb.some(function (a) { return a.id === window._geralAula; })) ? window._geralAula : (comFb.length ? comFb[comFb.length - 1].id : '');
    h += '<div class="grid2"><div class="card"><h3>Termômetro da aula</h3>';
    if (!comFb.length) h += '<p class="vazio">Ainda não há respostas. Na aula, os alunos respondem “Como está sendo a aula?” na tela inicial.</p>';
    else {
      var fs = S.fb.filter(function (f) { return f.aula_id === sel; }), c = { 1: 0, 2: 0, 3: 0 }; fs.forEach(function (f) { c[f.nivel]++; });
      h += '<select id="gAula" aria-label="Aula">' + comFb.map(function (a) { return '<option value="' + a.id + '"' + (a.id === sel ? ' selected' : '') + '>' + dbr(a.data) + ' • ' + esc(a.titulo) + '</option>'; }).join('') + '</select>';
      h += '<div class="termo">' + [[3, '😀', 'Entendi bem', 'ok'], [2, '🙂', 'Mais ou menos', 'md'], [1, '😕', 'Perdido(a)', 'ruim']].map(function (o) { var pc = fs.length ? Math.round(100 * c[o[0]] / fs.length) : 0; return '<div class="tr"><span>' + o[1] + ' ' + o[2] + '</span><div class="tbar"><i class="' + o[3] + '" style="width:' + pc + '%"></i></div><b>' + c[o[0]] + '</b></div>'; }).join('') + '</div><p class="msg">' + fs.length + ' resposta(s)</p>';
      var cm = fs.filter(function (f) { return f.comentario; }); if (cm.length) h += '<h4>Comentários</h4>' + cm.map(function (f) { return '<div class="cmt"><span class="av mdp" data-u="' + f.user_id + '"></span><div><b>' + esc(pessoa(f.user_id).nome) + '</b> <small>' + ['', '😕', '🙂', '😀'][f.nivel] + '</small><p>' + esc(f.comentario) + '</p></div></div>'; }).join('');
    }
    h += '</div>';
    // atenção
    var ativos = {}; S.res.forEach(function (x) { ativos[x.user_id] = 1; }); S.pres.forEach(function (p) { ativos[p.user_id] = 1; });
    var parados = al.filter(function (a) { return !ativos[a.id]; }), silenc = al.filter(function (a) { return a.silenciado; });
    var ajust = {}; S.res.filter(function (x) { return x.tipo === 'print' && S.aval[x.id] && S.aval[x.id].status === 'ajustar'; }).forEach(function (x) { ajust[x.user_id] = 1; });
    h += '<div class="card"><h3>Precisa de atenção</h3>';
    var itens = []; parados.forEach(function (a) { itens.push([a, 'Ainda não fez nenhuma atividade']); }); Object.keys(ajust).forEach(function (u) { if (S.pub[u]) itens.push([{ id: u, nome: pessoa(u).nome }, 'Print com ajustes pedidos']); }); silenc.forEach(function (a) { itens.push([a, 'Silenciado(a) na comunidade']); });
    h += itens.length ? itens.slice(0, 12).map(function (i) { return '<div class="atn"><span class="av mdp" data-u="' + i[0].id + '"></span><div><b>' + esc(i[0].nome) + '</b><small>' + i[1] + '</small></div></div>'; }).join('') + (itens.length > 12 ? '<p class="msg">e mais ' + (itens.length - 12) + '…</p>' : '') : '<p class="vazio">Tudo certo por aqui. 🎉</p>';
    h += '</div></div>';
    // atividade recente
    var ev = [];
    S.res.filter(function (x) { return x.tipo === 'print'; }).slice(0, 8).forEach(function (x) { ev.push({ t: x.criado_em, ic: '🖼️', u: x.user_id, tx: 'enviou um print de ' + rot(x.ref), ir: 'prints' }); });
    S.duv.slice(0, 8).forEach(function (d) { ev.push({ t: d.criado_em, ic: '❓', u: d.user_id, tx: 'enviou uma dúvida' + (d.resposta ? '' : ' (sem resposta)'), ir: 'duv' }); });
    S.posts.slice(0, 8).forEach(function (p) { ev.push({ t: p.criado_em, ic: '💬', u: p.user_id, tx: 'publicou “' + p.titulo + '”', ir: 'com' }); });
    S.pres.slice().sort(function (a, b) { return a.criado_em < b.criado_em ? 1 : -1; }).slice(0, 6).forEach(function (p) { ev.push({ t: p.criado_em, ic: '✋', u: p.user_id, tx: 'marcou presença', ir: 'pres' }); });
    ev.sort(function (a, b) { return a.t < b.t ? 1 : -1; });
    h += '<div class="card"><h3>Atividade recente</h3>' + (ev.slice(0, 14).map(function (e) { return '<button type="button" class="ev" data-ir="' + e.ir + '"><span class="av mdp" data-u="' + e.u + '"></span><span><b>' + esc(pessoa(e.u).nome) + '</b> ' + esc(e.tx) + '<small>' + API.tempo(e.t) + '</small></span><span class="ev-i">' + e.ic + '</span></button>'; }).join('') || '<p class="vazio">Nada por enquanto.</p>') + '</div>';
    var box = $('aba-geral'); box.innerHTML = '<div class="bar"><h2 style="margin:0;flex:1">Visão geral</h2><button class="btn sec mini" id="gAtual" type="button">Atualizar</button></div>' + h;
    pintaAvatares(box);
    box.querySelectorAll('[data-ir]').forEach(function (b) { b.addEventListener('click', function () { irPara(b.getAttribute('data-ir')); }); });
    $('gAtual').addEventListener('click', function () { recarrega().then(function () { API.toast('Atualizado.'); }); });
    if ($('gAula')) $('gAula').addEventListener('change', function () { window._geralAula = $('gAula').value; geral(); });
  }

  // ================= PRINTS
  var pf = { turma: '', aluno: '', ref: '', status: '', grupo: '', ordem: 'novos' };
  function listaPrints() {
    return S.res.filter(function (x) { return x.tipo === 'print'; }).filter(function (x) {
      var p = pessoa(x.user_id), a = S.aval[x.id];
      if (pf.turma && p.turma !== pf.turma) return false; if (pf.aluno && x.user_id !== pf.aluno) return false; if (pf.ref && x.ref !== pf.ref) return false;
      if (pf.status === 'sem' && a) return false; if ((pf.status === 'visto' || pf.status === 'ajustar') && (!a || a.status !== pf.status)) return false; return true;
    }).sort(function (a, b) { return pf.ordem === 'velhos' ? (a.criado_em < b.criado_em ? -1 : 1) : (a.criado_em < b.criado_em ? 1 : -1); });
  }
  function prints() {
    var todos = S.res.filter(function (x) { return x.tipo === 'print'; }), turmas = {}, alunosM = {}, refs = {};
    todos.forEach(function (x) { var p = pessoa(x.user_id); turmas[p.turma] = 1; alunosM[x.user_id] = p.nome; refs[x.ref] = 1; });
    function opt(l, v, sel) { return '<option value="' + esc(v) + '"' + (sel === v ? ' selected' : '') + '>' + esc(l) + '</option>'; }
    var box = $('aba-prints'), n = { sem: 0, visto: 0, ajustar: 0 }; todos.forEach(function (x) { var a = S.aval[x.id]; n[a ? a.status : 'sem']++; });
    box.innerHTML = '<div class="card"><div class="bar"><h2 style="margin:0;flex:1">Prints dos alunos</h2><button class="btn sec mini" id="pxAtual" type="button">Atualizar</button></div>' +
      '<div class="resumo-pr"><button type="button" data-st="sem" class="rp' + (pf.status === 'sem' ? ' on' : '') + '"><b>' + n.sem + '</b> sem avaliação</button><button type="button" data-st="visto" class="rp ok' + (pf.status === 'visto' ? ' on' : '') + '"><b>' + n.visto + '</b> vistos</button><button type="button" data-st="ajustar" class="rp aj' + (pf.status === 'ajustar' ? ' on' : '') + '"><b>' + n.ajustar + '</b> pedem ajuste</button><button type="button" data-st="" class="rp' + (pf.status === '' ? ' on' : '') + '"><b>' + todos.length + '</b> total</button></div>' +
      '<div class="bar"><select id="pxTurma" aria-label="Turma"><option value="">Todas as turmas</option>' + Object.keys(turmas).sort().map(function (t) { return opt(t, t, pf.turma); }).join('') + '</select><select id="pxAluno" aria-label="Aluno"><option value="">Todos os alunos</option>' + Object.keys(alunosM).sort(function (a, b) { return alunosM[a].localeCompare(alunosM[b], 'pt-BR'); }).map(function (k) { return opt(alunosM[k], k, pf.aluno); }).join('') + '</select><select id="pxRef" aria-label="Atividade"><option value="">Todas as atividades</option>' + Object.keys(refs).sort().map(function (r) { return opt(rot(r), r, pf.ref); }).join('') + '</select><select id="pxGrupo" aria-label="Agrupar"><option value="">Sem agrupar</option>' + opt('Agrupar por aluno', 'aluno', pf.grupo) + opt('Agrupar por atividade', 'ref', pf.grupo) + '</select><select id="pxOrdem" aria-label="Ordem">' + opt('Mais recentes primeiro', 'novos', pf.ordem) + opt('Mais antigos primeiro', 'velhos', pf.ordem) + '</select></div>' +
      '<div class="bar"><span class="msg" id="pxCont" style="margin:0;flex:1"></span><button class="btn sec mini" id="pxVistos" type="button">Marcar os exibidos sem avaliação como vistos</button></div><div id="pxGrade"></div></div>';
    ['Turma', 'Aluno', 'Ref', 'Grupo', 'Ordem'].forEach(function (k) { $('px' + k).addEventListener('change', function () { pf[k.toLowerCase()] = $('px' + k).value; prints(); }); });
    box.querySelectorAll('[data-st]').forEach(function (b) { b.addEventListener('click', function () { pf.status = b.getAttribute('data-st'); prints(); }); });
    $('pxAtual').addEventListener('click', function () { recarrega().then(function () { API.toast('Atualizado.'); }); });
    $('pxVistos').addEventListener('click', function () {
      var l = listaPrints().filter(function (x) { return !S.aval[x.id]; }); if (!l.length) { API.toast('Nada para marcar.'); return; }
      API.confirma('Marcar ' + l.length + ' print(s) como vistos?', 'Os alunos verão “Visto pelo professor”. Você ainda poderá mudar cada um depois.', 'Marcar como vistos').then(function (ok) {
        if (!ok) return; Promise.all(l.map(function (x) { return salvaAval(x, 'visto', ''); })).then(function () { API.toast(l.length + ' marcados como vistos ✓'); prints(); }).catch(agoraErro);
      });
    });
    desenhaGrade();
  }
  function salvaAval(x, status, coment) {
    var row = { resultado_id: x.id, user_id: x.user_id, status: status, comentario: coment || null, atualizado_em: new Date().toISOString() };
    return API.upsert('avaliacoes', row, 'resultado_id').then(function () { S.aval[x.id] = row; badges(); });
  }
  function desenhaGrade() {
    var l = listaPrints(); $('pxCont').textContent = l.length + (l.length === 1 ? ' print' : ' prints');
    function cartao(x, k) {
      var p = pessoa(x.user_id), a = S.aval[x.id], st = a ? (a.status === 'visto' ? '<span class="chip st ok">✓ Visto</span>' : '<span class="chip st aj">Ajustar</span>') : '<span class="chip st">Novo</span>';
      return '<figure class="pc"><button class="pth" type="button" data-k="' + k + '" aria-label="Abrir print de ' + esc(p.nome) + '"><span class="pth-ph">Carregando…</span><span class="pth-st">' + st + '</span></button><figcaption><span class="av mdp" data-u="' + x.user_id + '"></span><span><b>' + esc(p.nome) + '</b><small>' + esc(rot(x.ref)) + ' • ' + fmt(x.criado_em) + '</small></span></figcaption></figure>';
    }
    var h = '';
    if (!l.length) h = '<p class="vazio">Nenhum print com esses filtros.</p>';
    else if (!pf.grupo) h = '<div class="pgrid">' + l.map(function (x, k) { return cartao(x, k); }).join('') + '</div>';
    else {
      var gr = {}, ord = []; l.forEach(function (x) { var ch = pf.grupo === 'aluno' ? x.user_id : x.ref; if (!gr[ch]) { gr[ch] = []; ord.push(ch); } gr[ch].push(x); });
      ord.sort(function (a, b) { return pf.grupo === 'aluno' ? pessoa(a).nome.localeCompare(pessoa(b).nome, 'pt-BR') : a.localeCompare(b); });
      var idx = {}; l.forEach(function (x, k) { idx[x.id] = k; });
      h = ord.map(function (ch) { return '<h4 class="grp">' + (pf.grupo === 'aluno' ? '<span class="av mdp" data-u="' + ch + '"></span>' + esc(pessoa(ch).nome) + ' <small>' + esc(pessoa(ch).turma) + '</small>' : esc(rot(ch))) + ' <span class="chip st">' + gr[ch].length + '</span></h4><div class="pgrid">' + gr[ch].map(function (x) { return cartao(x, idx[x.id]); }).join('') + '</div>'; }).join('');
    }
    $('pxGrade').innerHTML = h; pintaAvatares($('pxGrade'));
    $('pxGrade').querySelectorAll('.pth').forEach(function (b) {
      var x = l[+b.getAttribute('data-k')];
      API.url('prints', x.arquivo).then(function (u) { var im = document.createElement('img'); im.alt = ''; im.src = u; b.insertBefore(im, b.firstChild); var ph = b.querySelector('.pth-ph'); if (ph) ph.remove(); }).catch(function () { b.querySelector('.pth-ph').textContent = 'Não foi possível abrir'; });
      b.addEventListener('click', function () { abreVisualizador(l, +b.getAttribute('data-k')); });
    });
  }
  function abreVisualizador(l, i) {
    var itens = l.map(function (x) { var p = pessoa(x.user_id); return { path: x.arquivo, titulo: p.nome + (p.turma && p.turma !== '-' ? ' • ' + p.turma : ''), sub: rot(x.ref) + ' • ' + fmt(x.criado_em), x: x }; });
    Lb.abre(itens, i, { aoFechar: function () { desenhaGrade(); badges(); }, painel: painelAval });
  }
  function painelAval(it, el) {
    var x = it.x, a = S.aval[x.id] || {}, st = a.status || '';
    el.innerHTML = '<div class="av-pn"><div class="av-bt"><button type="button" class="btn mini ok' + (st === 'visto' ? ' on' : '') + '" data-s="visto">✓ Visto</button><button type="button" class="btn mini aj' + (st === 'ajustar' ? ' on' : '') + '" data-s="ajustar">Precisa de ajustes</button><span class="sp"></span><button type="button" class="link av-x" data-s="apagar">Apagar print</button></div><textarea id="avC" maxlength="500" rows="2" placeholder="Comentário para o aluno (opcional). Ex.: faltou o Padding no botão.">' + esc(a.comentario || '') + '</textarea><small id="avM" class="av-m">' + (st ? 'Avaliado em ' + fmt(a.atualizado_em) + '. Ao salvar, vai para o próximo.' : 'Escolha uma opção para salvar e ir para o próximo.') + '</small></div>';
    el.querySelectorAll('[data-s]').forEach(function (b) {
      b.addEventListener('click', function () {
        var s = b.getAttribute('data-s');
        if (s === 'apagar') {
          API.confirma('Apagar este print?', 'A imagem e o registro serão removidos. Não dá para desfazer.', 'Apagar', true).then(function (ok) {
            if (!ok) return;
            API.apagar('resultados', x.id).then(function () {
              API.removerArquivo('prints', x.arquivo).catch(function () {}); S.res = S.res.filter(function (r) { return r.id !== x.id; }); badges(); API.toast('Print apagado.');
              var l = Lb.itens(), k = Lb.indice(); l.splice(k, 1);
              if (!l.length) { document.getElementById('lbFecha').click(); desenhaGrade(); } else Lb.abre(l, Math.min(k, l.length - 1), { aoFechar: function () { desenhaGrade(); badges(); }, painel: painelAval });
            }).catch(agoraErro);
          });
          return;
        }
        b.disabled = true;
        salvaAval(x, s, $('avC').value.trim()).then(function () { API.toast(s === 'visto' ? 'Marcado como visto ✓' : 'Pedido de ajuste enviado ✓'); if (Lb.itens().length > 1) Lb.proximo(); else painelAval(it, el); }).catch(function (e) { b.disabled = false; agoraErro(e); });
      });
    });
  }

  // ================= COMUNIDADE (moderação)
  var cf = { filtro: 'todos', busca: '' }, abertosC = {}, moderarLigado = false;
  function denAbertas(alvo, id) { return S.den.filter(function (d) { return !d.resolvida && d.alvo === alvo && d.alvo_id === id; }); }
  function com() {
    var box = $('aba-com'), abertas = S.den.filter(function (d) { return !d.resolvida; }).length;
    var nc = {}, ncom = {}; S.curt.forEach(function (c) { nc[c.post_id] = (nc[c.post_id] || 0) + 1; }); S.coms.forEach(function (c) { (ncom[c.post_id] = ncom[c.post_id] || []).push(c); });
    var l = S.posts.filter(function (p) {
      var dn = denAbertas('post', p.id).length + (ncom[p.id] || []).reduce(function (s, c) { return s + denAbertas('comentario', c.id).length; }, 0);
      if (cf.filtro === 'den' && !dn) return false; if (cf.filtro === 'oculto' && !p.oculto) return false; if (cf.filtro === 'fixo' && !p.fixado) return false;
      if (cf.busca && (p.titulo + ' ' + (p.texto || '') + ' ' + pessoa(p.user_id).nome).toLowerCase().indexOf(cf.busca.toLowerCase()) < 0) return false; p._dn = dn; return true;
    });
    if (cf.filtro === 'den') l.sort(function (a, b) { return b._dn - a._dn; }); else l.sort(function (a, b) { return a.fixado !== b.fixado ? (a.fixado ? -1 : 1) : (a.criado_em < b.criado_em ? 1 : -1); });
    var h = '<div class="card"><div class="bar"><h2 style="margin:0;flex:1">Comunidade</h2><button class="btn sec mini" id="cmAtual" type="button">Atualizar</button></div>' +
      '<details class="novo-post"><summary>Publicar como professor (desafio, orientação, destaque)</summary><div class="grid2"><div><label class="f" for="cmTipo">Tipo</label><select id="cmTipo"><option value="dica">✨ Dica</option><option value="ideia">💡 Ideia</option><option value="projeto">🚀 Projeto</option><option value="pergunta">❓ Pergunta</option></select></div><div><label class="f" for="cmTit">Título</label><input type="text" id="cmTit" maxlength="120"></div></div><label class="f" for="cmTxt">Texto</label><textarea id="cmTxt" maxlength="2000"></textarea><label class="chk" style="margin-top:10px"><input type="checkbox" id="cmFix" checked> Fixar no topo</label><p><button class="btn" id="cmPub" type="button">Publicar</button></p></details>' +
      '<div class="cfil" id="cmFiltros"><button data-f="todos" class="' + (cf.filtro === 'todos' ? 'on' : '') + '" type="button">Todas (' + S.posts.length + ')</button><button data-f="den" class="' + (cf.filtro === 'den' ? 'on' : '') + '" type="button">🚩 Denunciadas' + (abertas ? ' (' + abertas + ')' : '') + '</button><button data-f="oculto" class="' + (cf.filtro === 'oculto' ? 'on' : '') + '" type="button">Ocultas</button><button data-f="fixo" class="' + (cf.filtro === 'fixo' ? 'on' : '') + '" type="button">📌 Fixadas</button></div>' +
      '<div class="bar"><input type="search" id="cmBusca" placeholder="Buscar publicação ou aluno" value="' + esc(cf.busca) + '" style="flex:1;min-width:180px"></div></div>';
    h += l.map(function (p) {
      var a = pessoa(p.user_id), sil = S.pub[p.user_id] && S.pub[p.user_id].silenciado, cs = ncom[p.id] || [], ds = denAbertas('post', p.id);
      var s = '<article class="post mod' + (p.fixado ? ' fixo' : '') + (p.oculto ? ' oculto' : '') + '" data-id="' + p.id + '"><header class="ph"><span class="av mdp" data-u="' + p.user_id + '"></span><div class="pq"><b>' + esc(a.nome) + '</b>' + (S.pub[p.user_id] && S.pub[p.user_id].professor ? ' <span class="chip prof">Professor</span>' : '') + (sil ? ' <span class="chip st aj">Silenciado(a)</span>' : '') + '<small>' + esc(a.turma) + ' • ' + fmt(p.criado_em) + '</small></div>' + (p.fixado ? '<span class="chip fx">📌 Fixado</span>' : '') + (p.oculto ? '<span class="chip st aj">Oculto</span>' : '') + '<span class="chip tp ' + p.tipo + '">' + esc(p.tipo) + '</span></header><h3 class="pt">' + esc(p.titulo) + '</h3>' + (p.texto ? '<p class="px">' + esc(p.texto) + '</p>' : '') + (p.link ? '<a class="plink" href="' + esc(p.link) + '" target="_blank" rel="noopener noreferrer">🔗 ' + esc(p.link.slice(0, 60)) + '</a>' : '') +
        ((p.imagens || []).length ? '<div class="cimgs n' + p.imagens.length + '">' + p.imagens.map(function (_, i) { return '<button type="button" data-img="' + i + '">Carregando…</button>'; }).join('') + '</div>' : '') +
        (ds.length ? '<div class="den-bx">🚩 <b>' + ds.length + ' denúncia(s) nesta publicação</b>' + ds.map(function (d) { return '<small> • “' + esc(d.motivo || 'sem motivo') + '” — ' + esc(pessoa(d.user_id).nome) + '</small>'; }).join('') + '</div>' : '') +
        '<footer class="pa2"><span class="msg" style="margin:0">🤍 ' + (S.curt.filter(function (c) { return c.post_id === p.id; }).length) + ' • 💬 ' + cs.length + '</span><span class="sp"></span><button class="pb" data-m="fixar">' + (p.fixado ? 'Desafixar' : 'Fixar') + '</button><button class="pb" data-m="ocultar">' + (p.oculto ? 'Mostrar' : 'Ocultar') + '</button>' + (p.user_id !== (API.usuario() || {}).id ? '<button class="pb" data-m="silenciar">' + (sil ? 'Reativar autor(a)' : 'Silenciar autor(a)') + '</button>' : '') + (cs.length ? '<button class="pb' + (abertosC[p.id] ? ' on' : '') + '" data-m="coms">Comentários (' + cs.length + ')</button>' : '') + (p._dn ? '<button class="pb" data-m="resolver">Marcar denúncias como resolvidas</button>' : '') + '<button class="pb leve" data-m="apagar">Apagar</button></footer>';
      if (abertosC[p.id]) s += '<div class="thread">' + cs.map(function (c) { var b = pessoa(c.user_id), dc = denAbertas('comentario', c.id); return '<div class="cm' + (c.oculto ? ' oculto' : '') + '" data-c="' + c.id + '"><span class="av mdp" data-u="' + c.user_id + '"></span><div class="cb"><b>' + esc(b.nome) + '</b> <small>' + fmt(c.criado_em) + (c.oculto ? ' • oculto' : '') + '</small><p>' + esc(c.texto) + '</p>' + (dc.length ? '<small class="den-in">🚩 ' + dc.length + ' denúncia(s): ' + dc.map(function (d) { return '“' + esc(d.motivo || 'sem motivo') + '”'; }).join(', ') + '</small>' : '') + '<span class="cac"><button data-mc="ocultar">' + (c.oculto ? 'Mostrar' : 'Ocultar') + '</button> <button data-mc="apagar">Apagar</button>' + (dc.length ? ' <button data-mc="resolver">Resolver denúncia</button>' : '') + '</span></div></div>'; }).join('') + '</div>';
      return s + '</article>';
    }).join('') || '<div class="card vazio-g"><div class="vz">🧹</div><h3>Nenhuma publicação nesta lista</h3></div>';
    box.innerHTML = h; pintaAvatares(box);
    box.querySelectorAll('.post').forEach(function (art) { var p = S.posts.filter(function (x) { return x.id === art.getAttribute('data-id'); })[0]; art.querySelectorAll('[data-img]').forEach(function (b) { var i = +b.getAttribute('data-img'); API.url('comunidade', p.imagens[i]).then(function (u) { var im = document.createElement('img'); im.src = u; im.alt = ''; b.innerHTML = ''; b.appendChild(im); }).catch(function () { b.textContent = 'Indisponível'; }); b.addEventListener('click', function () { Lb.abre(p.imagens.map(function (x) { return { bucket: 'comunidade', path: x, titulo: p.titulo, sub: pessoa(p.user_id).nome }; }), i); }); }); });
    $('cmAtual').addEventListener('click', function () { recarrega().then(function () { API.toast('Atualizado.'); }); });
    $('cmFiltros').addEventListener('click', function (e) { var b = e.target.closest('button[data-f]'); if (b) { cf.filtro = b.getAttribute('data-f'); com(); } });
    $('cmBusca').addEventListener('input', function () { cf.busca = $('cmBusca').value; var pos = $('cmBusca').selectionStart; com(); $('cmBusca').focus(); $('cmBusca').setSelectionRange(pos, pos); });
    $('cmPub').addEventListener('click', function () {
      var ti = $('cmTit').value.trim(); if (ti.length < 2) { API.toast('Dê um título.', 'err'); return; }
      API.inserirRet('posts', { user_id: API.usuario().id, tipo: $('cmTipo').value, titulo: ti, texto: $('cmTxt').value.trim() || null, fixado: $('cmFix').checked }).then(function (r) { if (r) S.posts.unshift(r); cf.filtro = 'todos'; API.toast('Publicado na comunidade ✓'); com(); }).catch(agoraErro);
    });
    if (!moderarLigado) { moderarLigado = true; box.addEventListener('click', moderar); }
  }

  function moderar(e) {
    var b = e.target.closest('[data-m],[data-mc]'); if (!b) return; var art = b.closest('.post'), id = art.getAttribute('data-id'), p = S.posts.filter(function (x) { return x.id === id; })[0];
    if (b.hasAttribute('data-mc')) {
      var cid = b.closest('.cm').getAttribute('data-c'), c = S.coms.filter(function (x) { return x.id === cid; })[0], m = b.getAttribute('data-mc');
      if (m === 'ocultar') API.mudar('comentarios', 'id=eq.' + cid, { oculto: !c.oculto }).then(function () { c.oculto = !c.oculto; com(); }).catch(agoraErro);
      else if (m === 'apagar') API.confirma('Apagar este comentário?', '', 'Apagar', true).then(function (ok) { if (ok) API.apagar('comentarios', cid).then(function () { S.coms = S.coms.filter(function (x) { return x.id !== cid; }); com(); }).catch(agoraErro); });
      else resolve('comentario', cid);
      return;
    }
    var m2 = b.getAttribute('data-m');
    if (m2 === 'fixar') API.mudar('posts', 'id=eq.' + id, { fixado: !p.fixado }).then(function () { p.fixado = !p.fixado; com(); }).catch(agoraErro);
    else if (m2 === 'ocultar') API.mudar('posts', 'id=eq.' + id, { oculto: !p.oculto }).then(function () { p.oculto = !p.oculto; API.toast(p.oculto ? 'Publicação oculta para a turma.' : 'Publicação visível de novo.'); com(); }).catch(agoraErro);
    else if (m2 === 'coms') { abertosC[id] = !abertosC[id]; com(); }
    else if (m2 === 'apagar') API.confirma('Apagar esta publicação?', 'Os comentários e as imagens também serão removidos. Não dá para desfazer.', 'Apagar', true).then(function (ok) { if (ok) API.apagar('posts', id).then(function () { (p.imagens || []).forEach(function (i) { API.removerArquivo('comunidade', i).catch(function () {}); }); S.posts = S.posts.filter(function (x) { return x.id !== id; }); API.toast('Publicação apagada.'); com(); badges(); }).catch(agoraErro); });
    else if (m2 === 'silenciar') { var pp = S.pub[p.user_id], novo = !(pp && pp.silenciado); API.confirma((novo ? 'Silenciar ' : 'Reativar ') + pessoa(p.user_id).nome + '?', novo ? 'A pessoa não poderá publicar nem comentar até você reativar. Ela ainda lê e curte.' : 'A pessoa volta a poder publicar e comentar.', novo ? 'Silenciar' : 'Reativar', novo).then(function (ok) { if (ok) API.mudar('perfis_publicos', 'user_id=eq.' + p.user_id, { silenciado: novo }).then(function () { pp.silenciado = novo; API.toast(novo ? 'Aluno(a) silenciado(a).' : 'Participação reativada.'); com(); }).catch(agoraErro); }); }
    else if (m2 === 'resolver') {
      var ids = S.den.filter(function (d) { return !d.resolvida && ((d.alvo === 'post' && d.alvo_id === id) || (d.alvo === 'comentario' && S.coms.some(function (c) { return c.id === d.alvo_id && c.post_id === id; }))); }).map(function (d) { return d.id; });
      if (ids.length) API.mudar('denuncias', 'id=in.(' + ids.join(',') + ')', { resolvida: true }).then(function () { S.den.forEach(function (d) { if (ids.indexOf(d.id) >= 0) d.resolvida = true; }); badges(); API.toast('Denúncias resolvidas ✓'); com(); }).catch(agoraErro);
    }
  }
  function resolve(alvo, id) { API.mudar('denuncias', 'alvo=eq.' + alvo + '&alvo_id=eq.' + id, { resolvida: true }).then(function () { S.den.forEach(function (d) { if (d.alvo === alvo && d.alvo_id === id) d.resolvida = true; }); badges(); API.toast('Denúncia resolvida ✓'); com(); }).catch(agoraErro); }

  // ================= ALUNOS (administração)
  var af = { busca: '', turma: '' };
  function alunosTab() {
    var al = alunos(), box = $('aba-alunos'), turmas = {}; al.forEach(function (a) { turmas[a.turma] = 1; });
    var aulasValidas = S.aulas.filter(function (a) { return a.data <= hojeISO(); }), desde = S.pres.length ? S.aulas.filter(function (a) { return S.pres.some(function (p) { return p.aula_id === a.id; }); }).map(function (a) { return a.data; }).sort()[0] : hojeISO(), totAulas = aulasValidas.filter(function (a) { return a.data >= desde; }).length;
    var lista = al.filter(function (a) { return (!af.turma || a.turma === af.turma) && (!af.busca || (a.nome + ' ' + a.email).toLowerCase().indexOf(af.busca.toLowerCase()) >= 0); });
    function dadosDe(a) {
      var pr = S.pres.filter(function (p) { return p.user_id === a.id; }).length, np = S.res.filter(function (x) { return x.user_id === a.id && x.tipo === 'print'; }).length, ultimo = ''; S.res.forEach(function (x) { if (x.user_id === a.id && x.criado_em > ultimo) ultimo = x.criado_em; }); S.pres.forEach(function (x) { if (x.user_id === a.id && x.criado_em > ultimo) ultimo = x.criado_em; });
      return { pr: pr, np: np, ult: ultimo, posts: S.posts.filter(function (x) { return x.user_id === a.id; }).length, duv: S.duv.filter(function (x) { return x.user_id === a.id; }).length };
    }
    box.innerHTML = '<div class="card"><div class="bar"><h2 style="margin:0;flex:1">Alunos (' + al.length + ')</h2><button class="btn sec mini" id="alCsv" type="button">Baixar lista (CSV)</button><button class="btn sec mini" id="alAtual" type="button">Atualizar</button></div><div class="bar"><input type="search" id="alBusca" placeholder="Buscar por nome ou e-mail" value="' + esc(af.busca) + '" style="flex:1;min-width:200px"><select id="alTurma" aria-label="Turma"><option value="">Todas as turmas</option>' + Object.keys(turmas).sort().map(function (t) { return '<option' + (af.turma === t ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></div>' +
      '<div class="tw"><table><thead><tr><th>Aluno</th><th>Turma</th><th>Presenças</th><th>Prints</th><th>Posts</th><th>Dúvidas</th><th>Última atividade</th><th></th></tr></thead><tbody>' + lista.map(function (a) {
        var d = dadosDe(a); return '<tr><td><div class="quem"><span class="av mdp" data-u="' + a.id + '"></span><span><b>' + esc(a.nome) + '</b>' + (a.silenciado ? ' <span class="chip st aj">Silenciado(a)</span>' : '') + '<br><small>' + esc(a.email) + '</small></span></div></td><td>' + esc(a.turma) + '</td><td>' + d.pr + (totAulas ? '/' + totAulas : '') + '</td><td>' + d.np + '</td><td>' + d.posts + '</td><td>' + d.duv + '</td><td>' + (d.ult ? API.tempo(d.ult) : '<span class="msg" style="margin:0">nunca</span>') + '</td><td><button class="btn sec mini" data-ed="' + a.id + '" type="button">Gerenciar</button></td></tr>';
      }).join('') + '</tbody></table></div>' + (lista.length ? '' : '<p class="vazio">Nenhum aluno encontrado.</p>') + '</div>';
    pintaAvatares(box);
    $('alBusca').addEventListener('input', function () { af.busca = $('alBusca').value; var p = $('alBusca').selectionStart; alunosTab(); $('alBusca').focus(); $('alBusca').setSelectionRange(p, p); });
    $('alTurma').addEventListener('change', function () { af.turma = $('alTurma').value; alunosTab(); });
    $('alAtual').addEventListener('click', function () { recarrega().then(function () { API.toast('Atualizado.'); }); });
    $('alCsv').addEventListener('click', function () { csv('alunos.csv', [['Nome', 'E-mail', 'Turma', 'Presenças', 'Prints', 'Posts', 'Dúvidas', 'Silenciado']].concat(al.map(function (a) { var d = dadosDe(a); return [a.nome, a.email, a.turma, d.pr, d.np, d.posts, d.duv, a.silenciado ? 'sim' : 'não']; }))); });
    box.querySelectorAll('[data-ed]').forEach(function (b) { b.addEventListener('click', function () { editaAluno(b.getAttribute('data-ed')); }); });
  }
  function editaAluno(id) {
    var a = alunos().filter(function (x) { return x.id === id; })[0]; if (!a) return;
    var ov = document.createElement('div'); ov.className = 'dlg-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div class="dlg larga"><h3>Gerenciar aluno</h3><p>Corrija dados, redefina a senha ou modere a participação. Alterar e-mail ou senha faz efeito imediatamente.</p><div class="grid2"><div><label class="f" for="eNome">Nome completo</label><input type="text" id="eNome" maxlength="60" value="' + esc(a.nome) + '"></div><div><label class="f" for="eTurma">Turma</label><input type="text" id="eTurma" maxlength="40" value="' + esc(a.turma) + '"></div></div><label class="f" for="eEmail">E-mail</label><input type="text" id="eEmail" value="' + esc(a.email) + '" autocomplete="off"><label class="f" for="eSenha">Nova senha (deixe em branco para manter)</label><input type="text" id="eSenha" autocomplete="off" placeholder="mínimo 6 caracteres"><p class="msg" id="eMsg"></p>' +
      '<div class="dlg-bt" style="justify-content:space-between;flex-wrap:wrap"><span><button type="button" class="btn sec mini" id="eSil">' + (a.silenciado ? 'Reativar na comunidade' : 'Silenciar na comunidade') + '</button> <button type="button" class="btn sec mini perigo-t" id="eDel">Excluir conta</button></span><span><button type="button" class="btn sec mini" id="eFecha">Fechar</button> <button type="button" class="btn mini" id="eSalva">Salvar</button></span></div></div>';
    document.body.appendChild(ov); function fecha() { ov.remove(); }
    ov.addEventListener('click', function (e) { if (e.target === ov) fecha(); }); $('eFecha').addEventListener('click', fecha);
    function msg(t, c) { $('eMsg').textContent = t; $('eMsg').className = 'msg' + (c ? ' ' + c : ''); }
    $('eSalva').addEventListener('click', function () {
      var corpo = { acao: 'atualizar', user_id: id, nome: $('eNome').value.trim(), turma: $('eTurma').value.trim(), email: $('eEmail').value.trim() }; var se = $('eSenha').value; if (se) corpo.senha = se;
      $('eSalva').disabled = true; msg('Salvando…');
      API.edge('admin-alunos', corpo).then(function () { API.toast('Dados salvos ✓'); fecha(); setTimeout(function () { recarrega(); }, 700); }).catch(function (e) { $('eSalva').disabled = false; msg(e.message, 'err'); });
    });
    $('eSil').addEventListener('click', function () { var novo = !a.silenciado; API.mudar('perfis_publicos', 'user_id=eq.' + id, { silenciado: novo }).then(function () { S.pub[id].silenciado = novo; API.toast(novo ? 'Aluno(a) silenciado(a).' : 'Participação reativada.'); fecha(); alunosTab(); }).catch(function (e) { msg(e.message, 'err'); }); });
    $('eDel').addEventListener('click', function () {
      fecha(); API.dialogo({ titulo: 'Excluir a conta de ' + a.nome + '?', texto: 'Isso apaga a conta, os resultados, os prints e as dúvidas dessa pessoa. Não dá para desfazer. Para confirmar, digite EXCLUIR.', ok: 'Excluir conta', perigo: true, campo: { dica: 'EXCLUIR' }, exige: 'EXCLUIR' }).then(function (v) {
        if (!v) return; API.edge('admin-alunos', { acao: 'excluir', user_id: id }).then(function () { API.toast('Conta excluída.'); recarrega(); }).catch(agoraErro);
      });
    });
  }

  // ================= PRESENÇA
  var pr = { aula: '' };
  function presenca() {
    var box = $('aba-pres'), hoje = hojeISO(), passadas = S.aulas.filter(function (a) { return a.data <= hoje; });
    if (!pr.aula || !S.aulas.some(function (a) { return a.id === pr.aula; })) { var h0 = S.aulas.filter(function (a) { return a.data === hoje; })[0]; pr.aula = (h0 || passadas[passadas.length - 1] || S.aulas[S.aulas.length - 1] || {}).id || ''; }
    var au = S.aulas.filter(function (a) { return a.id === pr.aula; })[0], al = alunos();
    if (!au) { box.innerHTML = '<div class="card"><p class="vazio">Nenhuma aula cadastrada.</p></div>'; return; }
    var pres = {}; S.pres.filter(function (p) { return p.aula_id === au.id; }).forEach(function (p) { pres[p.user_id] = p; });
    var n = al.filter(function (a) { return pres[a.id]; }).length, fs = S.fb.filter(function (f) { return f.aula_id === au.id; });
    var desde = S.pres.length ? S.aulas.filter(function (a) { return S.pres.some(function (p) { return p.aula_id === a.id; }); }).map(function (a) { return a.data; }).sort()[0] : hoje, cols = passadas.filter(function (a) { return a.data >= desde; });
    var h = '<div class="card"><div class="bar"><h2 style="margin:0;flex:1">Presença</h2><button class="btn sec mini" id="prAtual" type="button">Atualizar</button></div><div class="bar"><select id="prAula" aria-label="Aula">' + S.aulas.slice().reverse().map(function (a) { return '<option value="' + a.id + '"' + (a.id === au.id ? ' selected' : '') + '>' + dbr(a.data) + ' • ' + esc(a.titulo) + (a.data === hoje ? ' (hoje)' : '') + '</option>'; }).join('') + '</select><button class="btn sec mini" id="prCsv" type="button">Baixar lista da aula (CSV)</button><button class="btn sec mini" id="prCsvG" type="button">Baixar frequência geral (CSV)</button></div>' +
      '<div class="stats pequeno"><div class="stat"><b>' + n + '/' + al.length + '</b><small>presentes (' + (al.length ? Math.round(100 * n / al.length) : 0) + '%)</small></div><div class="stat"><b>' + fs.length + '</b><small>respostas do termômetro</small></div></div>' +
      '<div class="tw"><table><thead><tr><th>Aluno</th><th>Turma</th><th>Situação</th><th>Termômetro</th><th></th></tr></thead><tbody>' + al.map(function (a) {
        var p = pres[a.id], f = fs.filter(function (x) { return x.user_id === a.id; })[0];
        return '<tr><td><div class="quem"><span class="av mdp" data-u="' + a.id + '"></span><b>' + esc(a.nome) + '</b></div></td><td>' + esc(a.turma) + '</td><td>' + (p ? '<span class="chip st ok">✓ Presente ' + new Date(p.criado_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + (p.manual ? ' (manual)' : '') + '</span>' : '<span class="chip st">Ausente</span>') + '</td><td>' + (f ? ['', '😕', '🙂', '😀'][f.nivel] + (f.comentario ? ' <small>' + esc(f.comentario) + '</small>' : '') : '–') + '</td><td><button class="btn sec mini" data-pm="' + a.id + '" type="button">' + (p ? 'Remover presença' : 'Marcar presente') + '</button></td></tr>';
      }).join('') + '</tbody></table></div></div>';
    h += '<div class="card"><h3>Frequência geral (desde ' + dbr(desde) + ')</h3><p class="msg">Considera as aulas a partir da primeira com presença registrada.</p><div class="tw"><table class="mat"><thead><tr><th>Aluno</th>' + cols.map(function (a) { return '<th title="' + esc(a.titulo) + '">' + dbr(a.data) + '</th>'; }).join('') + '<th>%</th></tr></thead><tbody>' + al.map(function (a) { var c = 0; var tds = cols.map(function (au2) { var ok = S.pres.some(function (p) { return p.aula_id === au2.id && p.user_id === a.id; }); if (ok) c++; return '<td class="' + (ok ? 'sim' : 'nao') + '">' + (ok ? '✓' : '·') + '</td>'; }).join(''); return '<tr><td>' + esc(a.nome) + '</td>' + tds + '<td><b>' + (cols.length ? Math.round(100 * c / cols.length) : 0) + '%</b></td></tr>'; }).join('') + '</tbody></table></div></div>';
    box.innerHTML = h; pintaAvatares(box);
    $('prAula').addEventListener('change', function () { pr.aula = $('prAula').value; presenca(); });
    $('prAtual').addEventListener('click', function () { recarrega().then(function () { API.toast('Atualizado.'); }); });
    $('prCsv').addEventListener('click', function () { csv('presenca-' + au.data + '.csv', [['Aluno', 'Turma', 'Presente', 'Hora', 'Registro']].concat(al.map(function (a) { var p = pres[a.id]; return [a.nome, a.turma, p ? 'sim' : 'não', p ? new Date(p.criado_em).toLocaleTimeString('pt-BR') : '', p ? (p.manual ? 'manual' : 'pelo aluno') : '']; }))); });
    $('prCsvG').addEventListener('click', function () { csv('frequencia-geral.csv', [['Aluno', 'Turma'].concat(cols.map(function (a) { return dbr(a.data); })).concat(['Presenças', '%'])].concat(al.map(function (a) { var c = 0, l = cols.map(function (au2) { var ok = S.pres.some(function (p) { return p.aula_id === au2.id && p.user_id === a.id; }); if (ok) c++; return ok ? 'P' : 'F'; }); return [a.nome, a.turma].concat(l).concat([c, cols.length ? Math.round(100 * c / cols.length) + '%' : '0%']); }))); });
    box.querySelectorAll('[data-pm]').forEach(function (b) {
      b.addEventListener('click', function () {
        var uid = b.getAttribute('data-pm'), p = pres[uid]; b.disabled = true;
        (p ? API.apagarFiltro('presencas', 'aula_id=eq.' + au.id + '&user_id=eq.' + uid) : API.inserir('presencas', { aula_id: au.id, user_id: uid, manual: true })).then(function () {
          if (p) S.pres = S.pres.filter(function (x) { return !(x.aula_id === au.id && x.user_id === uid); }); else S.pres.push({ aula_id: au.id, user_id: uid, manual: true, criado_em: new Date().toISOString() }); presenca();
        }).catch(function (e) { b.disabled = false; agoraErro(e); });
      });
    });
  }

  // ================= AVISOS
  function avisosTab() {
    var box = $('aba-avisos');
    box.innerHTML = '<div class="grid2"><div class="card"><h3>Novo aviso</h3><p class="msg">Aparece na tela inicial de todos os alunos.</p><label class="f" for="avTit">Título</label><input type="text" id="avTit" maxlength="120" placeholder="Ex.: Traga o fone amanhã"><label class="f" for="avTxt">Mensagem (opcional)</label><textarea id="avTxt" maxlength="2000"></textarea><label class="chk" style="margin-top:10px"><input type="checkbox" id="avFix"> Fixar no topo</label><p><button class="btn" id="avPub" type="button">Publicar aviso</button></p></div>' +
      '<div class="card"><h3>Avisos publicados (' + S.avisos.length + ')</h3>' + (S.avisos.map(function (a) { return '<div class="aviso-p' + (a.fixado ? ' fixo' : '') + (a.visivel ? '' : ' lido') + '" data-id="' + a.id + '"><div class="ap-ic">' + (a.fixado ? '📌' : '📣') + '</div><div class="ap-tx"><b>' + esc(a.titulo) + '</b><small>' + fmt(a.criado_em) + (a.visivel ? '' : ' • oculto') + '</small>' + (a.texto ? '<p>' + esc(a.texto) + '</p>' : '') + '<span class="cac"><button data-a="fixar">' + (a.fixado ? 'Desafixar' : 'Fixar') + '</button> <button data-a="ocultar">' + (a.visivel ? 'Ocultar' : 'Mostrar') + '</button> <button data-a="apagar">Apagar</button></span></div></div>'; }).join('') || '<p class="vazio">Nenhum aviso ainda.</p>') + '</div></div>';
    $('avPub').addEventListener('click', function () {
      var t = $('avTit').value.trim(); if (t.length < 2) { API.toast('Escreva o título do aviso.', 'err'); return; }
      API.inserirRet('avisos', { titulo: t, texto: $('avTxt').value.trim() || null, fixado: $('avFix').checked }).then(function (r) { if (r) S.avisos.unshift(r); API.toast('Aviso publicado ✓'); avisosTab(); }).catch(agoraErro);
    });
    box.querySelectorAll('[data-a]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.closest('.aviso-p').getAttribute('data-id'), a = S.avisos.filter(function (x) { return x.id === id; })[0], m = b.getAttribute('data-a');
        if (m === 'fixar') API.mudar('avisos', 'id=eq.' + id, { fixado: !a.fixado }).then(function () { a.fixado = !a.fixado; avisosTab(); }).catch(agoraErro);
        else if (m === 'ocultar') API.mudar('avisos', 'id=eq.' + id, { visivel: !a.visivel }).then(function () { a.visivel = !a.visivel; avisosTab(); }).catch(agoraErro);
        else API.confirma('Apagar este aviso?', '', 'Apagar', true).then(function (ok) { if (ok) API.apagar('avisos', id).then(function () { S.avisos = S.avisos.filter(function (x) { return x.id !== id; }); avisosTab(); }).catch(agoraErro); });
      });
    });
  }
})();
