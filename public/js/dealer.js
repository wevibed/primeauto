(function () {
  var el = PA.el, money = PA.money;
  var GEARS = ['Automatic', 'Manual'], FUELS = ['Diesel', 'Petrol', 'Hybrid', 'Electric'];
  var KINDS = Object.keys(PA.KIND_LABEL), COLORS = Object.keys(PA.COLORS), TAGS = ['', 'Just in', 'Price drop'];
  var S = { cars: [], confirmDel: null, openPhotos: null, busy: false };
  function $(id) { return document.getElementById(id); }

  function api(path, opts) {
    opts = opts || {};
    opts.credentials = 'same-origin';
    return fetch(path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (r.status === 401 && path !== '/api/login') { showLogin(); throw new Error('Please sign in.'); }
        if (!r.ok) throw new Error(d.error || 'Something went wrong. Try again.');
        return d;
      });
    });
  }
  function sendJson(method, path, body) {
    return api(path, { method: method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  }

  function showLogin() { $('loginView').hidden = false; $('panelView').hidden = true; $('logout').hidden = true; }
  function showPanel() { $('loginView').hidden = true; $('panelView').hidden = false; $('logout').hidden = false; loadCars(); }

  function loadCars() {
    return api('/api/cars?all=1').then(function (d) { S.cars = d.cars || []; render(); }).catch(function (e) { PA.toast(e.message); });
  }
  function replaceCar(car) {
    S.cars = S.cars.map(function (c) { return c.id === car.id ? car : c; });
    render();
  }
  function patch(id, body) {
    return sendJson('PATCH', '/api/cars/' + id, body).then(function (d) { replaceCar(d.car); }).catch(function (e) { PA.toast(e.message); });
  }

  /* shrink phone photos before upload: faster on mobile data, smaller storage */
  function shrink(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var max = 1600, w = img.naturalWidth, h = img.naturalHeight, s = Math.min(1, max / Math.max(w, h));
        var c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? resolve(b) : reject(new Error('Could not read that photo.')); }, 'image/jpeg', 0.82);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('Could not read that photo. Try a JPEG or PNG.')); };
      img.src = url;
    });
  }
  function uploadPhotos(files) {
    var keys = [], chain = Promise.resolve();
    Array.prototype.forEach.call(files, function (f) {
      chain = chain.then(function () { return shrink(f); }).then(function (blob) {
        return api('/api/photos', { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob });
      }).then(function (d) { keys.push(d.key); });
    });
    return chain.then(function () { return keys; });
  }

  function opt(sel, list, label) {
    list.forEach(function (v) { sel.appendChild(el('option', { value: v, text: label ? label(v) : v })); });
  }

  function render() {
    var n = { available: 0, reserved: 0, sold: 0 };
    S.cars.forEach(function (c) { if (n[c.status] != null) n[c.status]++; });
    var st = $('stats'); st.textContent = '';
    [['Available', n.available], ['Reserved', n.reserved], ['Sold', n.sold]].forEach(function (p) {
      st.appendChild(el('div', { 'class': 'stat' }, el('b', { text: String(p[1]) }), el('span', { text: p[0] })));
    });
    var box = $('list'); box.textContent = '';
    if (!S.cars.length) { box.appendChild(el('div', { 'class': 'empty' }, el('b', { text: 'No cars yet' }), 'Use the form above to add your first car. It appears on the public site straight away.')); return; }
    var rows = el('div', { 'class': 'rows' });
    S.cars.forEach(function (c) { rows.appendChild(row(c)); });
    box.appendChild(rows);
  }

  function row(c) {
    var hasPhoto = c.photos && c.photos.length;
    var seg = el('div', { 'class': 'st', role: 'group', 'aria-label': 'Status of ' + c.name });
    [['available', 'Available'], ['reserved', 'Reserved'], ['sold', 'Sold']].forEach(function (p) {
      seg.appendChild(el('button', { type: 'button', 'class': p[0], 'aria-pressed': c.status === p[0] ? 'true' : 'false', text: p[1], onclick: function () { if (c.status !== p[0]) patch(c.id, { status: p[0] }); } }));
    });
    var price = el('input', { type: 'number', min: '1', step: '1', value: String(c.price), 'aria-label': 'Price of ' + c.name });
    price.addEventListener('change', function () { var v = Number(price.value); if (Number.isInteger(v) && v > 0) patch(c.id, { price: v }); else price.value = c.price; });
    var photosBtn = el('button', { type: 'button', 'class': 'small', text: 'Photos (' + (c.photos ? c.photos.length : 0) + ')', onclick: function () { S.openPhotos = S.openPhotos === c.id ? null : c.id; render(); } });
    var del = S.confirmDel === c.id
      ? el('button', { type: 'button', 'class': 'del', text: 'Tap again to delete', onclick: function () { remove(c.id); } })
      : el('button', { type: 'button', 'class': 'del', text: 'Delete', 'aria-label': 'Delete ' + c.name, onclick: function () { S.confirmDel = c.id; render(); setTimeout(function () { if (S.confirmDel === c.id) { S.confirmDel = null; render(); } }, 4000); } });
    var r = el('div', { 'class': 'row' },
      el('div', { 'class': 'thumb' + (hasPhoto ? '' : ' drawing') }, PA.carPicture(c, 0)),
      el('div', { 'class': 'info' }, el('b', { text: c.name }), el('span', { 'class': 'meta', text: PA.specs(c) })),
      el('div', { 'class': 'ctl' }, price, seg, photosBtn, del));
    if (S.openPhotos === c.id) r.appendChild(photoManager(c));
    return r;
  }

  function photoManager(c) {
    var box = el('div', { 'class': 'photomgr' });
    (c.photos || []).forEach(function (k, i) {
      var actions = [];
      if (i > 0) actions.push(el('button', { type: 'button', 'class': 'small', text: 'Make cover', onclick: function () { patch(c.id, { photos: [k].concat(c.photos.filter(function (x) { return x !== k; })) }); } }));
      actions.push(el('button', { type: 'button', 'class': 'small', text: 'Remove', onclick: function () { patch(c.id, { photos: c.photos.filter(function (x) { return x !== k; }) }); } }));
      var pm = el('div', { 'class': 'pm' }, el('img', { src: PA.photoUrl(k), alt: 'Photo ' + (i + 1) + (i === 0 ? ' (cover)' : '') }));
      actions.forEach(function (a) { pm.appendChild(a); });
      box.appendChild(pm);
    });
    var input = el('input', { type: 'file', accept: 'image/*', multiple: 'multiple', 'aria-label': 'Add photos to ' + c.name });
    input.addEventListener('change', function () {
      var room = 12 - (c.photos ? c.photos.length : 0);
      if (!input.files.length) return;
      if (room <= 0) { PA.toast('A car can have up to 12 photos.'); return; }
      var files = Array.prototype.slice.call(input.files, 0, room);
      PA.toast('Uploading ' + files.length + ' photo' + (files.length > 1 ? 's' : '') + '…');
      uploadPhotos(files).then(function (keys) { return patch(c.id, { photos: (c.photos || []).concat(keys) }); }).catch(function (e) { PA.toast(e.message); });
    });
    box.appendChild(el('div', { 'class': 'field', style: 'min-width:220px;flex:1' }, el('label', { text: 'Add photos' }), input));
    return box;
  }

  function remove(id) {
    S.confirmDel = null;
    api('/api/cars/' + id, { method: 'DELETE' }).then(function () { S.cars = S.cars.filter(function (c) { return c.id !== id; }); render(); PA.toast('Car removed'); }).catch(function (e) { PA.toast(e.message); });
  }

  function init() {
    opt($('aGear'), GEARS); opt($('aFuel'), FUELS); opt($('aKind'), KINDS, function (k) { return PA.KIND_LABEL[k]; });
    opt($('aColor'), COLORS); opt($('aTag'), TAGS, function (t) { return t || 'None'; });

    $('loginForm').addEventListener('submit', function (e) {
      e.preventDefault(); $('loginErr').textContent = '';
      sendJson('POST', '/api/login', { password: $('pw').value }).then(function () { $('pw').value = ''; showPanel(); }).catch(function (err) { $('loginErr').textContent = err.message; });
    });
    $('logout').addEventListener('click', function () { api('/api/logout', { method: 'POST' }).then(showLogin); });

    $('addForm').addEventListener('submit', function (e) {
      e.preventDefault();
      if (S.busy) return;
      var files = $('aPhotos').files;
      if (files.length > 12) { PA.toast('Choose up to 12 photos.'); return; }
      S.busy = true; $('addBtn').textContent = files.length ? 'Uploading…' : 'Saving…';
      var body = {
        name: $('aName').value.trim(), km: Number($('aKm').value) || 0, price: Number($('aPrice').value),
        gear: $('aGear').value, fuel: $('aFuel').value, kind: $('aKind').value, color: $('aColor').value,
        tag: $('aTag').value, description: $('aDesc').value.trim()
      };
      uploadPhotos(files).then(function (keys) { body.photos = keys; return sendJson('POST', '/api/cars', body); })
        .then(function (d) { S.cars.unshift(d.car); $('addForm').reset(); render(); PA.toast('Added. Customers can see it now.'); })
        .catch(function (err) { PA.toast(err.message); })
        .then(function () { S.busy = false; $('addBtn').textContent = 'Add to stock'; });
    });

    api('/api/me').then(function (d) { d.dealer ? showPanel() : showLogin(); }).catch(function () { showLogin(); });
  }
  init();
})();
