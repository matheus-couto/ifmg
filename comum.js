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
  function tok() {
    var s = ler(); if (!s) return Promise.reject(Object.assign(new Error('Faça login.'), { status: 401 }));
    if (Date.now() < s.exp) return Promise.resolve(s.access_token);
    return fetch(C.SUPABASE_URL + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: hdr(null, { 'Content-Type': 'application/json' }), body: JSON.stringify({ refresh_token: s.refresh_token }) })
      .then(check).then(function (r) { return r.json(); }).then(function (j) { return gravar(j).access_token; })
      .catch(function (e) { limpar(); e.status = 401; throw e; });
  }
  // ---- dados
  function rest(caminho, op) {
    op = op || {};
    return tok().then(function (t) {
      return fetch(C.SUPABASE_URL + '/rest/v1/' + caminho, { method: op.method || 'GET', headers: hdr(t, op.headers), body: op.body }).then(check);
    }).then(function (r) { return r.status === 204 || r.status === 201 || r.headers.get('content-length') === '0' ? null : r.json().catch(function () { return null; }); });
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
  var avCache = {};
  /* Mostra a foto no elemento (círculo .av); sem foto, mostra a inicial do nome. */
  function avatar(el, nome, caminho) {
    var ini = String(nome || '?').trim().charAt(0).toUpperCase();
    el.textContent = ini; el.removeAttribute('data-foto');
    if (!caminho) return;
    var pronto = function (u) { if (el.getAttribute('data-c') !== caminho) return; el.textContent = ''; var im = document.createElement('img'); im.alt = ''; im.src = u; im.onerror = function () { el.textContent = ini; }; el.appendChild(im); el.setAttribute('data-foto', '1'); };
    el.setAttribute('data-c', caminho);
    if (avCache[caminho]) { pronto(avCache[caminho]); return; }
    urlAssinada('avatares', caminho).then(function (u) { avCache[caminho] = u; pronto(u); }).catch(function () {});
  }
  w.API = { configurado: configurado, slug: slug, nomeArquivo: nomeArquivo, usuario: usuario, cadastrar: cadastrar, entrar: entrar, sair: sair, inserir: inserir, inserirIgnora: inserirIgnora, apagarFiltro: apagarFiltro, listar: listar, atualizar: atualizar, apagar: apagar, enviarArquivo: enviarArquivo, urlAssinada: urlAssinada, atualizarPerfil: atualizarPerfil, quadrado: quadrado, avatar: avatar, removerArquivo: removerArquivo, comprimir: comprimir };
})(window);
