(function (w) {
  var C = w.CONFIG || {};
  function configurado() {
    return !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY && C.SUPABASE_URL.indexOf('COLE') < 0 && C.SUPABASE_ANON_KEY.indexOf('COLE') < 0);
  }
  function hdr(tok, extra) {
    var h = { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + (tok || C.SUPABASE_ANON_KEY) };
    for (var k in (extra || {})) h[k] = extra[k];
    return h;
  }
  function check(r) {
    if (r.ok) return Promise.resolve(r);
    return r.text().catch(function () { return ''; }).then(function (t) {
      var e = new Error('Erro ' + r.status + (t ? ': ' + t.slice(0, 160) : '')); e.status = r.status; throw e;
    });
  }
  function slug(s) {
    return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'x';
  }
  function inserir(row) {
    return fetch(C.SUPABASE_URL + '/rest/v1/resultados', {
      method: 'POST', headers: hdr(null, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }), body: JSON.stringify(row)
    }).then(check);
  }
  function enviarArquivo(path, blob) {
    return fetch(C.SUPABASE_URL + '/storage/v1/object/prints/' + path, {
      method: 'POST', headers: hdr(null, { 'Content-Type': blob.type || 'image/jpeg' }), body: blob
    }).then(check);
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
  function login(email, senha) {
    return fetch(C.SUPABASE_URL + '/auth/v1/token?grant_type=password', {
      method: 'POST', headers: hdr(null, { 'Content-Type': 'application/json' }), body: JSON.stringify({ email: email, password: senha })
    }).then(check).then(function (r) { return r.json(); });
  }
  function listar(tok) {
    return fetch(C.SUPABASE_URL + '/rest/v1/resultados?select=id,nome,turma,tipo,ref,dados,arquivo,criado_em&order=criado_em.desc&limit=5000', { headers: hdr(tok) })
      .then(check).then(function (r) { return r.json(); });
  }
  function urlAssinada(tok, path) {
    return fetch(C.SUPABASE_URL + '/storage/v1/object/sign/prints/' + path, {
      method: 'POST', headers: hdr(tok, { 'Content-Type': 'application/json' }), body: JSON.stringify({ expiresIn: 3600 })
    }).then(check).then(function (r) { return r.json(); }).then(function (j) {
      var p = j.signedURL || ''; return C.SUPABASE_URL + '/storage/v1' + (p.charAt(0) === '/' ? p : '/' + p);
    });
  }
  function apagar(tok, id) {
    return fetch(C.SUPABASE_URL + '/rest/v1/resultados?id=eq.' + encodeURIComponent(id), { method: 'DELETE', headers: hdr(tok) }).then(check);
  }
  w.API = { configurado: configurado, slug: slug, inserir: inserir, enviarArquivo: enviarArquivo, comprimir: comprimir, login: login, listar: listar, urlAssinada: urlAssinada, apagar: apagar };
})(window);
