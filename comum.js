(function (w) {
  var C = w.CONFIG || {}, SK = 'aula-sessao';
  function configurado() {
    return !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY && C.SUPABASE_URL.indexOf('COLE') < 0 && C.SUPABASE_ANON_KEY.indexOf('COLE') < 0);
  }
  function hdr(tok, extra) {
    var h = { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + (tok || C.SUPABASE_ANON_KEY) };
    for (var k in (extra || {})) h[k] = extra[k];
    return h;
  }
  function msgErro(t) {
    try { var j = JSON.parse(t); return j.msg || j.error_description || j.message || j.error || t; } catch (e) { return t; }
  }
  function check(r) {
    if (r.ok) return Promise.resolve(r);
    return r.text().catch(function () { return ''; }).then(function (t) {
      var m = msgErro(t) || '';
      var e = new Error(String(m).slice(0, 200) || ('Erro ' + r.status)); e.status = r.status; throw e;
    });
  }
  function slug(s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'x'; }
  function nomeArquivo(n) { var m = /\.([A-Za-z0-9]{1,8})$/.exec(n || ''); return slug((n || 'arquivo').replace(/\.[^.]*$/, '')) + (m ? '.' + m[1].toLowerCase() : ''); }
  // ---- sessão
  function ler() { try { return JSON.parse(localStorage.getItem(SK) || 'null'); } catch (e) { return null; } }
  function gravar(j) {
    var s = { access_token: j.access_token, refresh_token: j.refresh_token, exp: Date.now() + Math.max(60, (j.expires_in || 3600) - 60) * 1000, user: j.user };
    try { localStorage.setItem(SK, JSON.stringify(s)); } catch (e) {} return s;
  }
  function limpar() { try { localStorage.removeItem(SK); } catch (e) {} }
  function jwt(t) { try { var p = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(decodeURIComponent(escape(atob(p)))); } catch (e) { return {}; } }
  function usuario() {
    var s = ler(); if (!s || !s.user) return null;
    var md = s.user.user_metadata || {};
    return { id: s.user.id, email: s.user.email, nome: md.nome || s.user.email, turma: md.turma || '-', avatar: md.avatar || '', papel: (jwt(s.access_token).app_metadata || {}).papel || 'aluno' };
  }
  function cadastrar(email, senha, nome, turma) {
    return fetch(C.SUPABASE_URL + '/auth/v1/signup', { method: 'POST', headers: hdr(null, { 'Content-Type': 'application/json' }), body: JSON.stringify({ email: email, password: senha, data: { nome: nome, turma: turma } }) })
      .then(check).then(function (r) { return r.json(); }).then(function (j) { if (j.access_token) { gravar(j); return { ok: true }; } return { confirmar: true }; });
  }
  function entrar(email, senha) {
    return fetch(C.SUPABASE_URL + '/auth/v1/token?grant_type=password', { method: 'POST', headers: hdr(null, { 'Content-Type': 'application/json' }), body: JSON.stringify({ email: email, password: senha }) })
      .then(check).then(function (r) { return r.json(); }).then(function (j) { gravar(j); });
  }
  function sair() { limpar(); }
  var renovando = null;
  function tok() {
    var s = ler(); if (!s) return Promise.reject(Object.assign(new Error('Faça login.'), { status: 401 }));
    if (Date.now() < s.exp) return Promise.resolve(s.access_token);
    /* uma renovação por vez: várias chamadas em paralelo usariam o mesmo refresh_token e derrubariam a sessão */
    if (renovando) return renovando;
    renovando = fetch(C.SUPABASE_URL + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: hdr(null, { 'Content-Type': 'application/json' }), body: JSON.stringify({ refresh_token: s.refresh_token }) })
      .then(check).then(function (r) { return r.json(); }).then(function (j) { return gravar(j).access_token; })
      .catch(function (e) {
        /* só encerra a sessão se o servidor recusou o token; sem internet, mantém o login para tentar de novo */
        if (e.status === 400 || e.status === 401 || e.status === 403) { limpar(); e.status = 401; }
        else e.message = 'Sem conexão com o servidor. Verifique a internet e tente de novo.';
        throw e;
      })
      .then(function (t) { renovando = null; return t; }, function (e) { renovando = null; throw e; });
    return renovando;
  }
  // ---- dados
  function rest(caminho, op) {
    op = op || {};
    return tok().then(function (t) {
      return fetch(C.SUPABASE_URL + '/rest/v1/' + caminho, { method: op.method || 'GET', headers: hdr(t, op.headers), body: op.body }).then(check);
    }).then(function (r) {
      if (r.status === 204) return null;
      /* 201 com "return=representation" traz a linha criada; com "return=minimal" vem vazio */
      return r.text().then(function (t) { if (!t) return null; try { return JSON.parse(t); } catch (e) { return null; } });
    });
  }
  /* lista tudo, de 1000 em 1000 (o Supabase devolve no máximo 1000 linhas por pedido) */
  function listarTodos(tabela, q) {
    var P = 1000, todos = [];
    function pagina(off) {
      return listar(tabela, (q ? q + '&' : '') + 'limit=' + P + '&offset=' + off).then(function (l) {
        l = l || []; todos = todos.concat(l); return l.length === P ? pagina(off + P) : todos;
      });
    }
    return pagina(0);
  }
  function inserir(tabela, row) { return rest(tabela, { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(row) }); }
  function listar(tabela, q) { return rest(tabela + (q ? '?' + q : '')); }
  function inserirIgnora(tabela, row) { return rest(tabela, { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal,resolution=ignore-duplicates' }, body: JSON.stringify(row) }); }
  function apagarFiltro(tabela, filtro) { return rest(tabela + '?' + filtro, { method: 'DELETE' }); }
  function atualizar(tabela, id, patch) { return rest(tabela + '?id=eq.' + encodeURIComponent(id), { method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(patch) }); }
  function apagar(tabela, id) { return rest(tabela + '?id=eq.' + encodeURIComponent(id), { method: 'DELETE' }); }
  // ---- arquivos
  function enviarArquivo(bucket, path, blob) {
    return tok().then(function (t) { return fetch(C.SUPABASE_URL + '/storage/v1/object/' + bucket + '/' + path, { method: 'POST', headers: hdr(t, { 'Content-Type': blob.type || 'application/octet-stream' }), body: blob }).then(check); });
  }
  function urlAssinada(bucket, path) {
    return tok().then(function (t) {
      return fetch(C.SUPABASE_URL + '/storage/v1/object/sign/' + bucket + '/' + path, { method: 'POST', headers: hdr(t, { 'Content-Type': 'application/json' }), body: JSON.stringify({ expiresIn: 3600 }) }).then(check);
    }).then(function (r) { return r.json(); }).then(function (j) { var p = j.signedURL || ''; return C.SUPABASE_URL + '/storage/v1' + (p.charAt(0) === '/' ? p : '/' + p); });
  }
  function removerArquivo(bucket, path) {
    return tok().then(function (t) { return fetch(C.SUPABASE_URL + '/storage/v1/object/' + bucket + '/' + path, { method: 'DELETE', headers: hdr(t) }).then(check); });
  }
  function comprimir(file, max) {
    return new Promise(function (res, rej) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        var s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(function (b) { URL.revokeObjectURL(u); b ? res(b) : rej(new Error('Não deu para preparar a imagem.')); }, 'image/jpeg', 0.75);
      };
      img.onerror = function () { rej(new Error('Esse arquivo não parece ser uma imagem.')); };
      img.src = u;
    });
  }
  function atualizarPerfil(dados, senha) {
    var corpo = { data: dados }; if (senha) corpo.password = senha;
    return tok().then(function (t) { return fetch(C.SUPABASE_URL + '/auth/v1/user', { method: 'PUT', headers: hdr(t, { 'Content-Type': 'application/json' }), body: JSON.stringify(corpo) }).then(check); })
      .then(function (r) { return r.json(); }).then(function (u) { var s = ler(); if (s) { s.user = u; try { localStorage.setItem(SK, JSON.stringify(s)); } catch (e) {} } return u; });
  }
  function quadrado(file, lado) {
    return new Promise(function (res, rej) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        var m = Math.min(img.width, img.height), c = document.createElement('canvas'); c.width = c.height = lado;
        c.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, lado, lado);
        c.toBlob(function (b) { URL.revokeObjectURL(u); b ? res(b) : rej(new Error('Não deu para preparar a foto.')); }, 'image/jpeg', 0.85);
      };
      img.onerror = function () { rej(new Error('Esse arquivo não parece ser uma imagem.')); };
      img.src = u;
    });
  }
  var cacheUrl = {};
  /* URL assinada com cache (50 min) */
  function url(bucket, path) {
    var k = bucket + '/' + path, c = cacheUrl[k];
    if (c && c.exp > Date.now()) return Promise.resolve(c.u);
    return urlAssinada(bucket, path).then(function (u) { cacheUrl[k] = { u: u, exp: Date.now() + 50 * 60 * 1000 }; return u; });
  }
  /* Mostra a foto no elemento (círculo .av); sem foto, mostra a inicial do nome. */
  function avatar(el, nome, caminho) {
    if (!el) return;
    var ini = String(nome || '?').trim().charAt(0).toUpperCase();
    el.textContent = ini; el.removeAttribute('data-foto');
    if (!caminho) { el.removeAttribute('data-c'); return; }
    el.setAttribute('data-c', caminho);
    url('avatares', caminho).then(function (u) {
      if (el.getAttribute('data-c') !== caminho) return;
      el.textContent = ''; var im = document.createElement('img'); im.alt = ''; im.src = u; im.onerror = function () { el.textContent = ini; }; el.appendChild(im); el.setAttribute('data-foto', '1');
    }).catch(function () {});
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(d) { return new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); }
  function tempo(d) {
    var s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
    if (s < 45) return 'agora'; if (s < 3600) return 'há ' + Math.round(s / 60) + ' min'; if (s < 86400) return 'há ' + Math.round(s / 3600) + ' h';
    if (s < 86400 * 7) return 'há ' + Math.round(s / 86400) + (Math.round(s / 86400) === 1 ? ' dia' : ' dias'); return new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  }
  /* insere e devolve a linha criada */
  function inserirRet(tabela, row) { return rest(tabela, { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: JSON.stringify(row) }).then(function (r) { return r && r[0]; }); }
  function upsert(tabela, row, conflito) { return rest(tabela + '?on_conflict=' + conflito, { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal,resolution=merge-duplicates' }, body: JSON.stringify(row) }); }
  function mudar(tabela, filtro, patch) { return rest(tabela + '?' + filtro, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(patch) }); }
  function edge(nome, corpo) {
    return tok().then(function (t) { return fetch(C.SUPABASE_URL + '/functions/v1/' + nome, { method: 'POST', headers: hdr(t, { 'Content-Type': 'application/json' }), body: JSON.stringify(corpo) }); })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.erro || j.message || ('Erro ' + r.status)); e.status = r.status; throw e; } return j; }); });
  }
  /* aviso rápido no canto da tela */
  function toast(texto, tipo) {
    var box = document.getElementById('toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    var t = document.createElement('div'); t.className = 'toast ' + (tipo || 'ok'); t.textContent = texto; box.appendChild(t);
    setTimeout(function () { t.classList.add('sai'); setTimeout(function () { t.remove(); }, 300); }, tipo === 'err' ? 5000 : 2600);
  }
  /* caixas de diálogo próprias (no lugar de confirm/prompt) */
  function dialogo(o) {
    return new Promise(function (res) {
      var ov = document.createElement('div'); ov.className = 'dlg-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
      var campo = o.campo ? (o.campo.longo ? '<textarea id="dlgC" maxlength="' + (o.campo.max || 500) + '" placeholder="' + esc(o.campo.dica || '') + '"></textarea>' : '<input type="text" id="dlgC" maxlength="' + (o.campo.max || 200) + '" placeholder="' + esc(o.campo.dica || '') + '" autocomplete="off">') : '';
      ov.innerHTML = '<div class="dlg"><h3>' + esc(o.titulo || '') + '</h3>' + (o.texto ? '<p>' + esc(o.texto) + '</p>' : '') + campo + '<div class="dlg-bt"><button type="button" class="btn sec mini" id="dlgN">' + esc(o.cancelar || 'Cancelar') + '</button><button type="button" class="btn mini' + (o.perigo ? ' perigo' : '') + '" id="dlgS">' + esc(o.ok || 'OK') + '</button></div></div>';
      document.body.appendChild(ov); var c = ov.querySelector('#dlgC'), ok = ov.querySelector('#dlgS');
      function fecha(v) { document.removeEventListener('keydown', tecla); ov.remove(); res(v); }
      function valida() { if (o.exige && c) ok.disabled = c.value.trim().toLowerCase() !== String(o.exige).toLowerCase(); }
      function tecla(e) { if (e.key === 'Escape') fecha(null); else if (e.key === 'Enter' && c && c.tagName === 'INPUT' && !ok.disabled) fecha(c.value.trim()); }
      ov.querySelector('#dlgN').addEventListener('click', function () { fecha(null); });
      ok.addEventListener('click', function () { fecha(c ? c.value.trim() : true); });
      ov.addEventListener('click', function (e) { if (e.target === ov) fecha(null); });
      document.addEventListener('keydown', tecla); if (c) { c.addEventListener('input', valida); valida(); c.focus(); } else ok.focus();
    });
  }
  /* janela com vários campos. campos: [{ id, rotulo, tipo: 'text'|'date'|'textarea'|'select', valor, max, opcoes: [[valor, texto]] }]
     o.valida(valores) devolve uma mensagem de erro ou nada. Resolve com { id: valor } ou null se cancelar. */
  function formulario(o) {
    return new Promise(function (res) {
      var ov = document.createElement('div'); ov.className = 'dlg-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
      var h = (o.campos || []).map(function (c, i) {
        var id = 'fmC' + i, v = c.valor == null ? '' : String(c.valor), lab = '<label class="f" for="' + id + '">' + esc(c.rotulo) + '</label>';
        if (c.tipo === 'textarea') return lab + '<textarea id="' + id + '" maxlength="' + (c.max || 2000) + '">' + esc(v) + '</textarea>';
        if (c.tipo === 'select') return lab + '<select id="' + id + '">' + (c.opcoes || []).map(function (op) { return '<option value="' + esc(op[0]) + '"' + (String(op[0]) === v ? ' selected' : '') + '>' + esc(op[1]) + '</option>'; }).join('') + '</select>';
        return lab + '<input type="' + (c.tipo === 'date' ? 'date' : 'text') + '" id="' + id + '" maxlength="' + (c.max || 200) + '" value="' + esc(v) + '" autocomplete="off"' + (c.dica ? ' placeholder="' + esc(c.dica) + '"' : '') + '>';
      }).join('');
      ov.innerHTML = '<div class="dlg larga"><h3>' + esc(o.titulo || '') + '</h3>' + (o.texto ? '<p>' + esc(o.texto) + '</p>' : '') + h + '<p class="msg" id="fmMsg"></p><div class="dlg-bt"><button type="button" class="btn sec mini" id="fmN">Cancelar</button><button type="button" class="btn mini" id="fmS">' + esc(o.ok || 'Salvar') + '</button></div></div>';
      document.body.appendChild(ov);
      function valores() { var r = {}; (o.campos || []).forEach(function (c, i) { var el = ov.querySelector('#fmC' + i); r[c.id] = c.tipo === 'select' ? el.value : el.value.trim(); }); return r; }
      function fecha(v) { document.removeEventListener('keydown', tecla); ov.remove(); res(v); }
      function salva() { var v = valores(), e = o.valida ? o.valida(v) : ''; if (e) { var m = ov.querySelector('#fmMsg'); m.textContent = e; m.className = 'msg err'; return; } fecha(v); }
      function tecla(e) { if (e.key === 'Escape') fecha(null); else if (e.key === 'Enter' && e.target.tagName === 'INPUT') salva(); }
      ov.querySelector('#fmN').addEventListener('click', function () { fecha(null); });
      ov.querySelector('#fmS').addEventListener('click', salva);
      ov.addEventListener('click', function (e) { if (e.target === ov) fecha(null); });
      document.addEventListener('keydown', tecla); var pri = ov.querySelector('#fmC0'); if (pri) pri.focus();
    });
  }
  function confirma(titulo, texto, ok, perigo) { return dialogo({ titulo: titulo, texto: texto, ok: ok || 'Confirmar', perigo: perigo }).then(function (v) { return v === true; }); }
  function pergunta(titulo, texto, dica, ok, longo) { return dialogo({ titulo: titulo, texto: texto, ok: ok || 'Enviar', campo: { dica: dica, longo: longo } }); }
  w.API = { configurado: configurado, slug: slug, nomeArquivo: nomeArquivo, usuario: usuario, cadastrar: cadastrar, entrar: entrar, sair: sair, inserir: inserir, inserirIgnora: inserirIgnora, apagarFiltro: apagarFiltro, listar: listar, listarTodos: listarTodos, atualizar: atualizar, apagar: apagar, enviarArquivo: enviarArquivo, urlAssinada: urlAssinada, url: url, esc: esc, fmt: fmt, tempo: tempo, inserirRet: inserirRet, upsert: upsert, mudar: mudar, edge: edge, toast: toast, dialogo: dialogo, confirma: confirma, pergunta: pergunta, formulario: formulario, atualizarPerfil: atualizarPerfil, quadrado: quadrado, avatar: avatar, removerArquivo: removerArquivo, comprimir: comprimir };
})(window);
