// Small helpers shared by the public site and the dealer page.
(function () {
  var COLORS = { White: '#E9EEEB', Silver: '#C9D0D4', Grey: '#5B6B74', Black: '#23292C', Red: '#A8372F', Blue: '#2F4A63', Green: '#3E7C6B', Beige: '#D8D3C4', Brown: '#6B4A36', Gold: '#B8963E', Yellow: '#E2B72B' };
  var KIND_LABEL = { suv: 'SUV', pickup: 'Pickup', hatch: 'Hatchback', sedan: 'Sedan', van: 'Van' };

  function el(tag, props) {
    var n = document.createElement(tag);
    props = props || {};
    for (var k in props) {
      if (k === 'text') n.textContent = props[k];
      else if (k === 'class') n.className = props[k];
      else if (k.indexOf('on') === 0) n.addEventListener(k.slice(2), props[k]);
      else n.setAttribute(k, props[k]);
    }
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c != null) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return n;
  }
  function money(n) { return '$' + Math.round(Number(n) || 0).toLocaleString('en-US'); }
  function specs(c) { return (Number(c.km) || 0).toLocaleString('en-US') + ' km  ·  ' + c.gear + '  ·  ' + c.fuel; }
  // Uploaded photos come from storage; demo photos ("demo/...") are plain files in the site.
  function photoUrl(key) { return key.indexOf('demo/') === 0 ? '/' + key : '/api/photos/' + encodeURIComponent(key); }

  // Placeholder drawing shown until a car has real photos.
  function carSvg(kind, colorName) {
    var col = COLORS[colorName] || COLORS.White;
    var wheels = function (a, b, r) {
      return '<circle cx="' + a + '" cy="74" r="' + r + '" fill="#15201B"/><circle cx="' + a + '" cy="74" r="' + (r / 2.2) + '" fill="#B8C2BC"/>' +
             '<circle cx="' + b + '" cy="74" r="' + r + '" fill="#15201B"/><circle cx="' + b + '" cy="74" r="' + (r / 2.2) + '" fill="#B8C2BC"/>';
    };
    var g = '#CFE0EA', body;
    if (kind === 'pickup') {
      body = '<path d="M10 72 L10 56 Q10 50 18 48 L42 46 L60 24 Q64 20 70 20 L110 20 Q116 20 120 26 L128 44 L228 44 Q234 44 234 50 L234 72 Z" fill="' + col + '"/><path d="M66 28 L108 28 L116 44 L54 44 Z" fill="' + g + '"/>' + wheels(56, 186, 16);
    } else if (kind === 'hatch') {
      body = '<path d="M16 72 L16 58 Q16 52 24 50 L58 46 L80 26 Q84 22 90 22 L150 22 Q158 22 164 28 L184 46 L220 52 Q228 54 228 62 L228 72 Z" fill="' + col + '"/><path d="M86 30 L92 28 L116 28 L116 46 L72 46 Z" fill="' + g + '"/><path d="M124 28 L150 28 L170 46 L124 46 Z" fill="' + g + '"/>' + wheels(64, 180, 15);
    } else if (kind === 'sedan') {
      body = '<path d="M12 72 L12 58 Q12 52 22 50 L66 46 L88 28 Q92 24 98 24 L142 24 Q150 24 156 30 L176 46 L224 52 Q232 54 232 62 L232 72 Z" fill="' + col + '"/><path d="M92 32 L98 28 L118 28 L118 46 L76 46 Z" fill="' + g + '"/><path d="M126 28 L142 28 L162 46 L126 46 Z" fill="' + g + '"/>' + wheels(62, 180, 15);
    } else if (kind === 'van') {
      body = '<path d="M12 72 L12 30 Q12 22 20 22 L170 22 Q178 22 184 30 L206 50 L230 54 Q234 56 234 64 L234 72 Z" fill="' + col + '"/><path d="M178 30 L200 50 L160 50 L160 30 Z" fill="' + g + '"/><rect x="26" y="32" width="40" height="18" rx="2" fill="' + g + '"/><rect x="74" y="32" width="40" height="18" rx="2" fill="' + g + '"/>' + wheels(62, 186, 16);
    } else {
      body = '<path d="M12 72 L12 56 Q12 50 20 48 L52 44 L72 22 Q76 18 82 18 L158 18 Q166 18 172 24 L192 44 L222 50 Q230 52 230 60 L230 72 Z" fill="' + col + '"/><path d="M78 26 L84 24 L112 24 L112 44 L66 44 Z" fill="' + g + '"/><path d="M120 24 L156 24 L178 44 L120 44 Z" fill="' + g + '"/>' + wheels(62, 180, 16);
    }
    var box = document.createElement('div');
    box.innerHTML = '<svg viewBox="0 0 240 100" width="100%" role="img" aria-label="Placeholder picture of a ' + (KIND_LABEL[kind] || 'car').toLowerCase() + '" xmlns="http://www.w3.org/2000/svg"><ellipse cx="120" cy="90" rx="104" ry="5" fill="#000" fill-opacity="0.14"/>' + body + '</svg>';
    return box.firstChild;
  }

  // A car picture: the first real photo if there is one, else the placeholder drawing.
  function carPicture(car, index) {
    var key = car.photos && car.photos[index || 0];
    if (key) return el('img', { src: photoUrl(key), alt: car.name, loading: 'lazy', "class": 'photo' });
    return carSvg(car.kind, car.color);
  }

  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.hidden = true; }, 3500);
  }

  window.PA = { COLORS: COLORS, KIND_LABEL: KIND_LABEL, el: el, money: money, specs: specs, photoUrl: photoUrl, carSvg: carSvg, carPicture: carPicture, toast: toast };
})();
