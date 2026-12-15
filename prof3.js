/* Painel do professor: quizzes (criar, editar, pôr em aulas, ver acertos por pergunta) e recursos (links úteis). */
(function () {
  var esc = API.esc, LET = 'ABCD';
  var Z = { carregado: false, quizzes: [], aulas: [], ativs: [], res: [], rec: [], erroQ: '', erroR: '' }, atual = '', abertoStats = {};
  function $(i) { return document.getElementById(i); }
  function dbr(d) { var p = d.split('-'); return p[2] + '/' + p[1]; }
  function falha(e) { API.toast('Não foi possível concluir: ' + e.message, 'err'); }
  var MIGRA = '<p class="msg err">As tabelas novas ainda não existem no Supabase. Rode o arquivo <b>migracoes/2026-12-15-quizzes-e-recursos.sql</b> no SQL Editor do Supabase e toque em Atualizar.</p>';
  function erroTabela(e) { return /quizzes|recursos|does not exist|42P01|schema cache/i.test(e.message || '') ? 'tabela' : e.message; }

  function carrega() {
    function seg(p) { return p.then(function (v) { return { ok: v || [] }; }, function (e) { return { erro: e }; }); }
    return Promise.all([
      seg(API.listar('quizzes', 'select=*&order=criado_em.asc')),
      seg(API.listar('aulas', 'select=id,data,titulo&order=data.desc')),
      seg(API.listar('atividades', 'select=id,aula_id,tipo,ref,titulo,ordem')),
      seg(API.listarTodos('resultados', 'tipo=eq.quiz&select=user_id,ref,dados,criado_em&order=criado_em.asc,id.asc')),
      seg(API.listar('recursos', 'select=*&order=ordem.asc,criado_em.asc'))
    ]).then(function (r) {
      Z.erroQ = r[0].erro ? erroTabela(r[0].erro) : ''; Z.erroR = r[4].erro ? erroTabela(r[4].erro) : '';
      Z.quizzes = r[0].ok || []; Z.aulas = r[1].ok || []; Z.ativs = r[2].ok || []; Z.res = r[3].ok || []; Z.rec = r[4].ok || [];
      Z.carregado = true;
    });
  }
  function abre(id) { atual = id; if (!Z.carregado) return; if (id === 'quiz') quizzesTab(); else if (id === 'rec') recursosTab(); }
  function recarrega() { return carrega().then(function () { abre(atual); }); }
  document.addEventListener('prof-pronto', function () { carrega().then(function () { abre(atual); }); });
  document.addEventListener('aba', function (e) { atual = e.detail; if (e.detail === 'quiz' || e.detail === 'rec') { if (Z.carregado) abre(e.detail); } });
  function opcoesAula(sel, vazio) { return '<option value="">' + esc(vazio) + '</option>' + Z.aulas.map(function (a) { return '<option value="' + a.id + '"' + (a.id === sel ? ' selected' : '') + '>' + dbr(a.data) + ' • ' + esc(a.titulo) + '</option>'; }).join(''); }
  function nomeAula(id) { var a = Z.aulas.filter(function (x) { return x.id === id; })[0]; return a ? dbr(a.data) + ' • ' + a.titulo : 'Sem aula'; }

  // ================= QUIZZES
  /* primeira tentativa de cada aluno (mostra o que a turma entendeu antes de rever) */
  function primeiras(z) {
    var vistos = {}, l = [], n = (z.perguntas || []).length;
    Z.res.forEach(function (x) { if (x.ref !== z.ref || vistos[x.user_id]) return; var rs = (x.dados || {}).respostas; if (!rs || rs.length !== n) return; vistos[x.user_id] = 1; l.push(rs); });
    return l;
  }
  function pessoas(ref) { var u = {}; Z.res.forEach(function (x) { if (x.ref === ref) u[x.user_id] = 1; }); return Object.keys(u).length; }
  function quizzesTab() {
    var box = $('aba-quiz');
    var h = '<div class="card"><div class="bar"><h2 style="margin:0;flex:1">Quizzes</h2><button class="btn mini" id="qzNovo" type="button">Novo quiz</button><button class="btn sec mini" id="qzAtual" type="button">Atualizar</button></div><p class="msg" style="margin:0">Os quizzes não valem nota: servem para o aluno revisar e para você ver o que a turma ainda não entendeu.</p></div>';
    if (Z.erroQ) { box.innerHTML = h + '<div class="card">' + (Z.erroQ === 'tabela' ? MIGRA : '<p class="msg err">Erro: ' + esc(Z.erroQ) + '</p>') + '</div>'; liga(box); return; }
    h += Z.quizzes.map(function (z) {
      var ps = z.perguntas || [], em = Z.ativs.filter(function (a) { return a.tipo === 'quiz' && a.ref === z.ref; }), pr = primeiras(z), np = pessoas(z.ref);
      var media = pr.length ? Math.round(100 * pr.reduce(function (s, rs) { return s + rs.filter(function (v, i) { return v === ps[i].c; }).length; }, 0) / (pr.length * ps.length)) : null;
      var s = '<div class="card" data-ref="' + esc(z.ref) + '"><div class="bar" style="margin:0"><h3 style="flex:1;margin:0">' + esc(z.titulo) + (z.visivel ? '' : ' <small>(oculto)</small>') + '</h3><button class="btn sec mini" data-q="editar" type="button">Editar</button><button class="btn sec mini" data-q="aula" type="button">Colocar em uma aula</button><button class="btn sec mini" data-q="ver" type="button">' + (z.visivel ? 'Ocultar' : 'Mostrar') + '</button><button class="btn sec mini" data-q="apagar" type="button">Apagar</button></div>' +
        '<p class="msg" style="margin:8px 0 0">' + ps.length + ' pergunta(s) • ' + np + ' aluno(s) fizeram' + (media !== null ? ' • acerto médio na 1ª tentativa: <b>' + media + '%</b>' : '') + '</p>' +
        '<p style="margin:8px 0 0">' + (em.length ? em.map(function (a) { return '<span class="chip em" style="margin:0 6px 6px 0">' + esc(a.aula_id ? nomeAula(a.aula_id) : 'Material do curso') + '</span>'; }).join('') : '<span class="chip st">Ainda não está em nenhuma aula (o aluno não vê)</span>') + '</p>';
      if (pr.length) s += '<p style="margin:10px 0 0"><button class="link" data-q="stats" type="button">' + (abertoStats[z.ref] ? 'Esconder acertos por pergunta' : 'Ver acertos por pergunta') + '</button></p>';
      if (abertoStats[z.ref] && pr.length) s += stats(z, pr);
      return s + '</div>';
    }).join('') || '<div class="card vazio-g"><div class="vz">❓</div><h3>Nenhum quiz ainda</h3><p>Toque em “Novo quiz” para criar o primeiro.</p></div>';
    box.innerHTML = h; liga(box);
  }
  function stats(z, pr) {
    var ps = z.perguntas, linhas = ps.map(function (q, i) {
      var cont = [0, 0, 0, 0], ok = 0; pr.forEach(function (rs) { if (rs[i] >= 0) cont[rs[i]]++; if (rs[i] === q.c) ok++; });
      var pc = Math.round(100 * ok / pr.length), errada = -1; cont.forEach(function (n, k) { if (k !== q.c && n && (errada < 0 || n > cont[errada])) errada = k; });
      return { i: i, q: q, pc: pc, errada: errada, nErr: errada >= 0 ? cont[errada] : 0 };
    });
    var piores = linhas.slice().sort(function (a, b) { return a.pc - b.pc; }).slice(0, 3).filter(function (l) { return l.pc < 70; });
    var h = '<div style="margin-top:12px"><p class="msg">Baseado na primeira tentativa de ' + pr.length + ' aluno(s).</p>';
    if (piores.length) h += '<div class="aviso-p ajuste" style="margin-bottom:12px"><div class="ap-ic">🎯</div><div class="ap-tx"><b>Vale explicar de novo</b>' + piores.map(function (l) { return '<p>' + (l.i + 1) + '. ' + esc(l.q.p) + ' — <b>' + l.pc + '%</b> de acerto' + (l.errada >= 0 ? '; a errada mais escolhida foi “' + LET[l.errada] + ') ' + esc(l.q.ops[l.errada]) + '”' : '') + '</p>'; }).join('') + '</div></div>';
    h += linhas.map(function (l) { return '<div class="qst"><span>' + (l.i + 1) + '. ' + esc(l.q.p) + '</span><div class="tbar"><i class="' + (l.pc >= 70 ? 'ok' : l.pc >= 40 ? 'md' : 'ruim') + '" style="width:' + l.pc + '%"></i></div><b>' + l.pc + '%</b></div>'; }).join('');
    return h + '</div>';
  }
  function liga(box) {
    $('qzAtual').addEventListener('click', function () { recarrega().then(function () { API.toast('Atualizado.'); }); });
    $('qzNovo').addEventListener('click', function () { editor(null); });
    box.querySelectorAll('[data-q]').forEach(function (b) {
      b.addEventListener('click', function () {
        var ref = b.closest('[data-ref]').getAttribute('data-ref'), z = Z.quizzes.filter(function (x) { return x.ref === ref; })[0], m = b.getAttribute('data-q');
        if (m === 'editar') editor(z);
        else if (m === 'stats') { abertoStats[ref] = !abertoStats[ref]; quizzesTab(); }
        else if (m === 'ver') API.mudar('quizzes', 'ref=eq.' + encodeURIComponent(ref), { visivel: !z.visivel }).then(function () { z.visivel = !z.visivel; quizzesTab(); }).catch(falha);
        else if (m === 'aula') colocaEmAula(z);
        else if (m === 'apagar') API.confirma('Apagar o quiz "' + z.titulo + '"?', 'Ele sai de todas as aulas. Os resultados já enviados continuam guardados.', 'Apagar', true).then(function (ok) {
          if (!ok) return;
          API.apagarFiltro('atividades', 'tipo=eq.quiz&ref=eq.' + encodeURIComponent(ref)).then(function () { return API.apagarFiltro('quizzes', 'ref=eq.' + encodeURIComponent(ref)); })
            .then(function () { API.toast('Quiz apagado.'); recarrega(); }).catch(falha);
        });
      });
    });
  }
  function colocaEmAula(z) {
    API.formulario({ titulo: 'Colocar "' + z.titulo + '" em uma aula', texto: 'O quiz aparece como atividade dentro da aula escolhida.', ok: 'Colocar',
      campos: [{ id: 'aula', rotulo: 'Aula', tipo: 'select', valor: (Z.aulas[0] || {}).id || '', opcoes: [['', 'Sem aula (material do curso)']].concat(Z.aulas.map(function (a) { return [a.id, dbr(a.data) + ' • ' + a.titulo]; })) }],
      valida: function (v) { if (Z.ativs.some(function (a) { return a.tipo === 'quiz' && a.ref === z.ref && (a.aula_id || '') === v.aula; })) return 'O quiz já está nessa aula.'; }
    }).then(function (v) {
      if (!v) return;
      var ordem = Z.ativs.reduce(function (m, a) { return Math.max(m, a.ordem || 0); }, 0) + 1;
      API.inserir('atividades', { aula_id: v.aula || null, tipo: 'quiz', titulo: z.titulo, ref: z.ref, ordem: ordem }).then(function () { API.toast('Quiz colocado na aula ✓'); recarrega(); }).catch(falha);
    });
  }

  // ----- editor
  function editor(z) {
    var novo = !z, ed = { titulo: z ? z.titulo : '', descricao: z ? (z.descricao || '') : '', perguntas: z ? JSON.parse(JSON.stringify(z.perguntas || [])) : [{ p: '', ops: ['', '', ''], c: -1, e: '' }] };
    var temRes = z && Z.res.some(function (x) { return x.ref === z.ref; });
    var ov = document.createElement('div'); ov.className = 'dlg-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div class="dlg quiz"><h3>' + (novo ? 'Novo quiz' : 'Editar quiz') + '</h3>' + (temRes ? '<p class="msg">Este quiz já tem respostas. Corrigir o gabarito é tranquilo (os acertos são recalculados), mas apagar ou mudar a ordem das perguntas deixa as estatísticas antigas sem sentido.</p>' : '') +
      '<label class="f" for="qeTit">Título</label><input type="text" id="qeTit" maxlength="120"><label class="f" for="qeDesc">Descrição (opcional)</label><input type="text" id="qeDesc" maxlength="500"><div id="qePs"></div><p><button class="btn sec mini" id="qeAdd" type="button">+ Pergunta</button></p><p class="msg" id="qeMsg"></p>' +
      '<div class="dlg-bt"><button type="button" class="btn sec mini" id="qeCanc">Cancelar</button><button type="button" class="btn mini" id="qeSalva">' + (novo ? 'Criar quiz' : 'Salvar') + '</button></div></div>';
    document.body.appendChild(ov);
    $('qeTit').value = ed.titulo; $('qeDesc').value = ed.descricao;
    function desenha() {
      $('qePs').innerHTML = ed.perguntas.map(function (q, i) {
        return '<div class="qz-p" data-i="' + i + '"><h4>Pergunta ' + (i + 1) + '<span class="sp"></span><button type="button" class="link" data-e="sobe"' + (i ? '' : ' disabled') + ' aria-label="Subir">↑</button><button type="button" class="link" data-e="desce"' + (i < ed.perguntas.length - 1 ? '' : ' disabled') + ' aria-label="Descer">↓</button><button type="button" class="link" data-e="tira">Remover</button></h4>' +
          '<textarea data-f="p" maxlength="500" rows="2" placeholder="Escreva a pergunta">' + esc(q.p) + '</textarea>' +
          q.ops.map(function (o, k) { return '<div class="qz-op"><input type="radio" name="qeC' + i + '" data-f="c" value="' + k + '"' + (q.c === k ? ' checked' : '') + ' aria-label="Marcar ' + LET[k] + ' como certa"><b>' + LET[k] + ')</b><input type="text" data-f="o" data-k="' + k + '" maxlength="200" value="' + esc(o) + '" placeholder="Opção ' + LET[k] + '">' + (q.ops.length > 2 ? '<button type="button" class="link" data-e="tiraop" data-k="' + k + '" aria-label="Remover opção ' + LET[k] + '">✕</button>' : '') + '</div>'; }).join('') +
          (q.ops.length < 4 ? '<p style="margin:6px 0 0"><button type="button" class="link" data-e="maisop">+ Opção</button></p>' : '') +
          '<label class="f">Explicação (aparece depois de responder)</label><input type="text" data-f="e" maxlength="500" value="' + esc(q.e || '') + '" placeholder="Por que esta é a resposta certa?"><small class="msg">Marque a bolinha da opção certa.</small></div>';
      }).join('');
    }
    desenha();
    $('qePs').addEventListener('input', function (e) {
      var t = e.target, bx = t.closest('.qz-p'); if (!bx) return; var q = ed.perguntas[+bx.getAttribute('data-i')], f = t.getAttribute('data-f');
      if (f === 'p') q.p = t.value; else if (f === 'o') q.ops[+t.getAttribute('data-k')] = t.value; else if (f === 'e') q.e = t.value;
    });
    $('qePs').addEventListener('change', function (e) { var t = e.target; if (t.getAttribute('data-f') !== 'c') return; ed.perguntas[+t.closest('.qz-p').getAttribute('data-i')].c = +t.value; });
    $('qePs').addEventListener('click', function (e) {
      var b = e.target.closest('[data-e]'); if (!b) return; var i = +b.closest('.qz-p').getAttribute('data-i'), q = ed.perguntas[i], a = b.getAttribute('data-e');
      if (a === 'sobe' && i) ed.perguntas.splice(i - 1, 0, ed.perguntas.splice(i, 1)[0]);
      else if (a === 'desce' && i < ed.perguntas.length - 1) ed.perguntas.splice(i + 1, 0, ed.perguntas.splice(i, 1)[0]);
      else if (a === 'tira') { if (ed.perguntas.length === 1) { API.toast('O quiz precisa de pelo menos uma pergunta.', 'err'); return; } ed.perguntas.splice(i, 1); }
      else if (a === 'maisop') q.ops.push('');
      else if (a === 'tiraop') { var k = +b.getAttribute('data-k'); q.ops.splice(k, 1); if (q.c === k) q.c = -1; else if (q.c > k) q.c--; }
      desenha();
    });
    $('qeAdd').addEventListener('click', function () { ed.perguntas.push({ p: '', ops: ['', '', ''], c: -1, e: '' }); desenha(); var l = $('qePs').querySelectorAll('.qz-p textarea'); l[l.length - 1].focus(); });
    function fecha() { document.removeEventListener('keydown', tecla); ov.remove(); }
    function tecla(e) { if (e.key === 'Escape') API.confirma('Fechar sem salvar?', 'As mudanças deste quiz serão perdidas.', 'Fechar').then(function (ok) { if (ok) fecha(); }); }
    document.addEventListener('keydown', tecla);
    $('qeCanc').addEventListener('click', fecha);
    $('qeSalva').addEventListener('click', function () {
      var tit = $('qeTit').value.trim(), m = $('qeMsg'), erro = '';
      if (tit.length < 2) erro = 'Escreva o título do quiz.';
      else ed.perguntas.some(function (q, i) {
        q.p = q.p.trim(); q.ops = q.ops.map(function (o) { return o.trim(); }); q.e = (q.e || '').trim();
        if (!q.p) erro = 'A pergunta ' + (i + 1) + ' está sem texto.';
        else if (q.ops.some(function (o) { return !o; })) erro = 'A pergunta ' + (i + 1) + ' tem opção em branco (preencha ou remova).';
        else if (!(q.c >= 0 && q.c < q.ops.length)) erro = 'Marque a resposta certa da pergunta ' + (i + 1) + '.';
        return !!erro;
      });
      if (erro) { m.textContent = erro; m.className = 'msg err'; return; }
      var row = { titulo: tit, descricao: $('qeDesc').value.trim() || null, perguntas: ed.perguntas.map(function (q) { return { p: q.p, ops: q.ops, c: q.c, e: q.e }; }), atualizado_em: new Date().toISOString() };
      $('qeSalva').disabled = true; m.textContent = 'Salvando…'; m.className = 'msg';
      var p = novo ? API.inserir('quizzes', Object.assign({ ref: 'qz-' + Date.now().toString(36) }, row))
        : API.mudar('quizzes', 'ref=eq.' + encodeURIComponent(z.ref), row).then(function () { if (tit !== z.titulo) return API.mudar('atividades', 'tipo=eq.quiz&ref=eq.' + encodeURIComponent(z.ref), { titulo: tit }); });
      p.then(function () { fecha(); API.toast(novo ? 'Quiz criado ✓ Agora coloque-o em uma aula.' : 'Quiz salvo ✓'); recarrega(); })
        .catch(function (e) { $('qeSalva').disabled = false; m.textContent = 'Não foi possível salvar: ' + e.message; m.className = 'msg err'; });
    });
    $('qeTit').focus();
  }

  // ================= RECURSOS
  function normaliza(u) { u = u.trim(); if (u && !/^https?:\/\//i.test(u) && /^[\w-]+(\.[\w-]+)+/.test(u)) u = 'https://' + u; return u; }
  function validaRec(v) { if (v.titulo.length < 2) return 'Escreva o título.'; if (!/^https?:\/\/\S+\.\S+/i.test(normaliza(v.url))) return 'Cole um link válido (https://...).'; if (v.categoria.length < 2) return 'Escreva a categoria.'; }
  function recursosTab() {
    var box = $('aba-rec'), cats = []; Z.rec.forEach(function (r) { if (cats.indexOf(r.categoria) < 0) cats.push(r.categoria); });
    var h = '<div class="grid2"><div class="card"><h3>Novo recurso</h3><p class="msg">Aparece na aba Recursos dos alunos.</p><label class="f" for="rcTit">Título</label><input type="text" id="rcTit" maxlength="120" placeholder="Ex.: Vídeo sobre Row e Column"><label class="f" for="rcUrl">Link</label><input type="text" id="rcUrl" maxlength="500" placeholder="https://..."><label class="f" for="rcDesc">Descrição (opcional)</label><input type="text" id="rcDesc" maxlength="300"><label class="f" for="rcCat">Categoria</label><input type="text" id="rcCat" maxlength="60" list="rcCats" placeholder="Ex.: Layout e widgets"><datalist id="rcCats">' + cats.map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist><label class="f" for="rcAula">Aula (opcional)</label><select id="rcAula">' + opcoesAula('', 'Nenhuma aula em especial') + '</select><p class="msg" id="rcMsg"></p><button class="btn" id="rcAdd" type="button">Adicionar</button></div>' +
      '<div class="card"><div class="bar"><h3 style="margin:0;flex:1">Recursos (' + Z.rec.length + ')</h3><button class="btn sec mini" id="rcAtual" type="button">Atualizar</button></div>';
    if (Z.erroR) h += Z.erroR === 'tabela' ? MIGRA : '<p class="msg err">Erro: ' + esc(Z.erroR) + '</p>';
    else h += cats.map(function (c) {
      var l = Z.rec.filter(function (r) { return r.categoria === c; });
      return '<h4 class="grp">' + esc(c) + ' <span class="chip st">' + l.length + '</span></h4>' + l.map(function (r, k) {
        return '<div class="aviso-p' + (r.visivel ? '' : ' lido') + '" data-id="' + r.id + '"><div class="ap-tx"><b><a href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">' + esc(r.titulo) + '</a></b><small>' + esc(r.url.replace(/^https?:\/\//, '').slice(0, 60)) + (r.aula_id ? ' • ' + esc(nomeAula(r.aula_id)) : '') + (r.visivel ? '' : ' • oculto') + '</small>' + (r.descricao ? '<p>' + esc(r.descricao) + '</p>' : '') +
          '<span class="cac"><button data-r="sobe"' + (k ? '' : ' disabled') + '>↑</button> <button data-r="desce"' + (k < l.length - 1 ? '' : ' disabled') + '>↓</button> <button data-r="editar">Editar</button> <button data-r="ver">' + (r.visivel ? 'Ocultar' : 'Mostrar') + '</button> <button data-r="apagar">Apagar</button></span></div></div>';
      }).join('');
    }).join('') || '<p class="vazio">Nenhum recurso ainda.</p>';
    box.innerHTML = h + '</div></div>';
    $('rcAtual').addEventListener('click', function () { recarrega().then(function () { API.toast('Atualizado.'); }); });
    $('rcAdd').addEventListener('click', function () {
      var v = { titulo: $('rcTit').value.trim(), url: $('rcUrl').value.trim(), descricao: $('rcDesc').value.trim(), categoria: $('rcCat').value.trim(), aula: $('rcAula').value }, e = validaRec(v);
      if (e) { $('rcMsg').textContent = e; $('rcMsg').className = 'msg err'; return; }
      var ordem = Z.rec.reduce(function (m, r) { return Math.max(m, r.ordem || 0); }, 0) + 1;
      API.inserir('recursos', { titulo: v.titulo, url: normaliza(v.url), descricao: v.descricao || null, categoria: v.categoria, aula_id: v.aula || null, ordem: ordem }).then(function () { API.toast('Recurso adicionado ✓'); recarrega(); }).catch(falha);
    });
    box.querySelectorAll('[data-r]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.closest('[data-id]').getAttribute('data-id'), r = Z.rec.filter(function (x) { return x.id === id; })[0], m = b.getAttribute('data-r');
        if (m === 'sobe' || m === 'desce') {
          var l = Z.rec.filter(function (x) { return x.categoria === r.categoria; }), k = l.indexOf(r), o = l[m === 'sobe' ? k - 1 : k + 1]; if (!o) return;
          var a1 = r.ordem, a2 = o.ordem; if (a1 === a2) { a1 = k; a2 = m === 'sobe' ? k - 1 : k + 1; }
          Promise.all([API.atualizar('recursos', r.id, { ordem: a2 }), API.atualizar('recursos', o.id, { ordem: a1 })]).then(recarrega).catch(falha);
        }
        else if (m === 'ver') API.atualizar('recursos', id, { visivel: !r.visivel }).then(recarrega).catch(falha);
        else if (m === 'apagar') API.confirma('Apagar "' + r.titulo + '"?', '', 'Apagar', true).then(function (ok) { if (ok) API.apagar('recursos', id).then(recarrega).catch(falha); });
        else API.formulario({ titulo: 'Editar recurso', campos: [{ id: 'titulo', rotulo: 'Título', valor: r.titulo, max: 120 }, { id: 'url', rotulo: 'Link', valor: r.url, max: 500 }, { id: 'descricao', rotulo: 'Descrição (opcional)', valor: r.descricao || '', max: 300 }, { id: 'categoria', rotulo: 'Categoria', valor: r.categoria, max: 60 }, { id: 'aula', rotulo: 'Aula (opcional)', tipo: 'select', valor: r.aula_id || '', opcoes: [['', 'Nenhuma aula em especial']].concat(Z.aulas.map(function (a) { return [a.id, dbr(a.data) + ' • ' + a.titulo]; })) }], valida: validaRec })
          .then(function (v) { if (v) API.atualizar('recursos', id, { titulo: v.titulo, url: normaliza(v.url), descricao: v.descricao || null, categoria: v.categoria, aula_id: v.aula || null }).then(function () { API.toast('Recurso salvo ✓'); recarrega(); }).catch(falha); });
      });
    });
  }
})();
