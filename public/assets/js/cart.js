/* Rentobots global site: cart, checkout and order page. No dependencies.
   The cart lives in this browser (localStorage). Prices shown here come from /shop/catalog,
   and the server works out the real total again when the order is sent. */
(function () {
  'use strict';
  var KEY = 'rb-cart', CUR = 'rb-currency';
  var I18N = (window.RB_I18N && window.RB_I18N.t) || {};
  function T(s) { return I18N[s] || s; }
  var lang = document.documentElement.lang || 'en';
  var prefix = (location.pathname.match(/^\/([a-z]{2})(\/|$)/) || [])[1];
  if (prefix === 'en') prefix = '';
  function url(p) { return (prefix ? '/' + prefix : '') + p; }

  // ---------- storage ----------
  function load() { try { var c = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(c) ? c : []; } catch (e) { return []; } }
  function save(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} badge(); }
  function currency() {
    var c = '';
    try { c = localStorage.getItem(CUR) || ''; } catch (e) {}
    if (c === 'EUR' || c === 'USD') return c;
    return /^en-US|^es-(MX|US|AR|CO|CL|PE)/.test(navigator.language || '') ? 'USD' : 'EUR';
  }
  function setCurrency(c) { try { localStorage.setItem(CUR, c); } catch (e) {} }
  function count() { return load().reduce(function (s, i) { return s + (i.qty || 1); }, 0); }
  function sameItem(a, b) { return a.type === b.type && (a.id || '') === (b.id || ''); }

  function fmt(n, cur) {
    try { return new Intl.NumberFormat(lang, { style: 'currency', currency: cur, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n); }
    catch (e) { return cur + ' ' + n; }
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var catalog = null;
  function getCatalog() {
    if (!catalog) catalog = fetch('/shop/catalog').then(function (r) { return r.json(); }).catch(function () { return { products: {}, tour: null }; });
    return catalog;
  }
  function entryOf(cat, it) { return it.type === 'tour' ? cat.tour : (cat.products || {})[it.id]; }
  function priceOf(e, cur) { return e ? (cur === 'EUR' ? e.eur : e.usd) : null; }

  // ---------- prices on product cards ----------
  function showPrices() {
    var cur = currency();
    document.querySelectorAll('[data-price-eur],[data-price-usd]').forEach(function (el) {
      var v = Number(el.getAttribute(cur === 'EUR' ? 'data-price-eur' : 'data-price-usd'));
      var other = Number(el.getAttribute(cur === 'EUR' ? 'data-price-usd' : 'data-price-eur'));
      if (v > 0) el.textContent = fmt(v, cur);
      else if (other > 0) el.textContent = fmt(other, cur === 'EUR' ? 'USD' : 'EUR');
    });
  }

  // ---------- floating cart button ----------
  var fab;
  function badge() {
    var n = count();
    if (!fab) {
      if (!n || /\/cart$/.test(location.pathname)) return;
      fab = document.createElement('a');
      fab.className = 'rb-cart-fab';
      fab.href = url('/cart');
      fab.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.5"></circle><circle cx="18" cy="20" r="1.5"></circle><path d="M2.5 3h3l2.6 12.2a1.5 1.5 0 0 0 1.5 1.2h8.3a1.5 1.5 0 0 0 1.5-1.1L21.5 8H6.4"></path></svg><span class="rb-cart-n"></span>';
      document.body.appendChild(fab);
    }
    fab.hidden = !n;
    fab.setAttribute('aria-label', T('Cart') + ' (' + n + ')');
    fab.querySelector('.rb-cart-n').textContent = n;
  }

  function toast(msg) {
    var t = document.createElement('div');
    t.className = 'rb-toast';
    t.setAttribute('role', 'status');
    t.innerHTML = esc(msg) + ' <a href="' + url('/cart') + '">' + esc(T('View cart')) + ' →</a>';
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add('on'); }, 10);
    setTimeout(function () { t.classList.remove('on'); setTimeout(function () { t.remove(); }, 300); }, 3500);
  }

  function add(type, id) {
    var c = load(), it = { type: type, id: id || '', qty: 1 }, found = false;
    c.forEach(function (x) { if (sameItem(x, it)) { x.qty = (x.qty || 1) + 1; found = true; } });
    if (!found) c.push(it);
    save(c);
    toast(T('Added to your cart.'));
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-add-to-cart]');
    if (!b) return;
    e.preventDefault();
    add(b.getAttribute('data-type') || 'product', b.getAttribute('data-id'));
  });

  // "Reserve a seat" on the tour page shows only when a seat price is set in the admin
  // (CSS hides it until <html> gets the class rb-tour-on). The page may redraw it, so watch for that.
  function revealTour() {
    if (!document.querySelector('[data-add-to-cart][data-type="tour"]')) return;
    getCatalog().then(function (cat) {
      var e = cat.tour;
      if (!e) return;
      var cur = priceOf(e, currency()) ? currency() : (e.eur ? 'EUR' : 'USD');
      var text = fmt(priceOf(e, cur), cur);
      var fill = function () {
        document.querySelectorAll('[data-add-to-cart][data-type="tour"] [data-price]').forEach(function (p) { if (p.textContent !== text) p.textContent = text; });
      };
      document.documentElement.classList.add('rb-tour-on');
      fill();
      new MutationObserver(fill).observe(document.body, { childList: true, subtree: true });
    });
  }

  // ---------- cart page ----------
  function cartPage(root) {
    getCatalog().then(function (cat) {
      var cur = currency();
      var lines = load().filter(function (it) { return entryOf(cat, it); });
      save(lines); // drop things that are no longer for sale
      var missing = lines.filter(function (it) { return !priceOf(entryOf(cat, it), cur); });
      if (!lines.length) {
        root.innerHTML = '<div class="rb-shop-empty"><p>' + esc(T('Your cart is empty.')) + '</p><div class="rb-shop-actions"><a class="rb-btn" href="' + url('/products') + '">' + esc(T('Browse products')) + '</a><a class="rb-ghost" href="' + url('/china-tour') + '">' + esc(T('China tour')) + '</a></div></div>';
        return;
      }
      var total = 0;
      var rows = lines.map(function (it, i) {
        var e = entryOf(cat, it), p = priceOf(e, cur) || 0, max = e.max || 10;
        total += p * it.qty;
        return '<li class="rb-cart-line">' +
          (e.img ? '<img src="' + esc(e.img) + '" alt="" width="72" height="72" loading="lazy">' : '<span class="rb-cart-ph" aria-hidden="true"></span>') +
          '<div class="rb-cart-main"><a href="' + esc(url(e.url || '/products')) + '">' + esc(e.name) + '</a><span>' + (p ? esc(fmt(p, cur)) + ' ' + esc(T('each')) : esc(T('Not available in this currency'))) + '</span></div>' +
          '<div class="rb-cart-qty"><button type="button" data-q="-1" data-i="' + i + '" aria-label="' + esc(T('One less')) + '">−</button><span aria-live="polite">' + it.qty + '</span><button type="button" data-q="1" data-i="' + i + '" aria-label="' + esc(T('One more')) + '"' + (it.qty >= max ? ' disabled' : '') + '>+</button></div>' +
          '<strong class="rb-cart-sum">' + (p ? esc(fmt(p * it.qty, cur)) : '—') + '</strong>' +
          '<button type="button" class="rb-cart-rm" data-rm="' + i + '" aria-label="' + esc(T('Remove')) + '">×</button></li>';
      }).join('');

      root.innerHTML =
        '<div class="rb-cart-grid">' +
        '<div><div class="rb-cur" role="group" aria-label="' + esc(T('Currency')) + '">' +
        ['EUR', 'USD'].map(function (c) { return '<button type="button" data-cur="' + c + '" aria-pressed="' + (c === cur) + '">' + c + '</button>'; }).join('') + '</div>' +
        '<ul class="rb-cart-lines">' + rows + '</ul>' +
        '<div class="rb-cart-total"><span>' + esc(T('Total')) + '</span><strong>' + esc(fmt(total, cur)) + '</strong></div>' +
        '<p class="rb-shop-note">' + esc(T('Prices exclude shipping, import duties and local taxes, which we confirm with you before payment.')) + '</p></div>' +
        '<form class="rb-checkout" novalidate>' +
        '<h2>' + esc(T('Your details')) + '</h2>' +
        field('name', T('Full name'), 'text', 'name', true) +
        field('email', T('Email'), 'email', 'email', true) +
        field('phone', T('Phone / WhatsApp'), 'tel', 'tel', false) +
        field('company', T('Company (optional)'), 'text', 'organization', false) +
        field('vatId', T('VAT number (optional)'), 'text', 'off', false) +
        field('country', T('Country'), 'text', 'country-name', true) +
        '<label class="rb-f"><span>' + esc(T('Delivery address')) + '</span><textarea name="address" rows="3" autocomplete="street-address"></textarea></label>' +
        '<label class="rb-f"><span>' + esc(T('Notes (optional)')) + '</span><textarea name="notes" rows="3"></textarea></label>' +
        '<input type="text" name="website" tabindex="-1" autocomplete="off" class="rb-hp" aria-hidden="true">' +
        '<label class="rb-check"><input type="checkbox" name="agree" required> <span>' + esc(T('I agree that Rentobots may contact me about this order.')) + '</span></label>' +
        '<p class="rb-shop-err" role="alert" hidden></p>' +
        '<button type="submit" class="rb-btn"' + (missing.length ? ' disabled' : '') + '>' + esc(T('Place order')) + '</button>' +
        '<p class="rb-shop-note">' + esc(T('After you place the order you get an order page with a secure payment link. Nothing is charged yet.')) + '</p>' +
        '</form></div>';

      root.querySelectorAll('[data-cur]').forEach(function (b) { b.onclick = function () { setCurrency(b.getAttribute('data-cur')); cartPage(root); }; });
      root.querySelectorAll('[data-q]').forEach(function (b) {
        b.onclick = function () {
          var c = load(), i = +b.getAttribute('data-i');
          if (!c[i]) return;
          c[i].qty = Math.max(1, Math.min(entryOf(cat, c[i]).max || 10, (c[i].qty || 1) + +b.getAttribute('data-q')));
          save(c); cartPage(root);
        };
      });
      root.querySelectorAll('[data-rm]').forEach(function (b) { b.onclick = function () { var c = load(); c.splice(+b.getAttribute('data-rm'), 1); save(c); cartPage(root); }; });

      var form = root.querySelector('.rb-checkout');
      form.onsubmit = function (ev) {
        ev.preventDefault();
        var err = form.querySelector('.rb-shop-err'), btn = form.querySelector('[type=submit]');
        var d = {};
        ['name', 'email', 'phone', 'company', 'vatId', 'country', 'address', 'notes', 'website'].forEach(function (k) { d[k] = form.elements[k].value; });
        var problem = !d.name.trim() ? T('Please enter your name.') : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim()) ? T('Please enter a valid email address.') : !d.country.trim() ? T('Please enter your country.') : !form.elements.agree.checked ? T('Please tick the box to continue.') : '';
        if (problem) { err.textContent = problem; err.hidden = false; return; }
        err.hidden = true; btn.disabled = true; btn.textContent = T('Sending…');
        fetch('/shop/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ currency: cur, items: load(), customer: d, website: d.website }),
        }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); }).then(function (res) {
          if (!res.ok) throw new Error(res.j.error || 'error');
          save([]);
          location.href = url('/order') + '?n=' + encodeURIComponent(res.j.number) + '&k=' + res.j.token + '&new=1';
        }).catch(function (e2) {
          err.textContent = T(e2.message && e2.message !== 'error' ? e2.message : 'Something went wrong. Please try again or contact us.');
          err.hidden = false; btn.disabled = false; btn.textContent = T('Place order');
        });
      };
    });
  }
  function field(name, label, type, ac, req) {
    return '<label class="rb-f"><span>' + esc(label) + '</span><input name="' + name + '" type="' + type + '" autocomplete="' + ac + '"' + (req ? ' required' : '') + '></label>';
  }

  // ---------- order page ----------
  var STATUS = { pending: 'Awaiting payment', paid: 'Paid', fulfilled: 'Delivered', cancelled: 'Cancelled', refunded: 'Refunded' };
  function orderPage(root) {
    var q = new URLSearchParams(location.search);
    fetch('/shop/order?n=' + encodeURIComponent(q.get('n') || '') + '&k=' + encodeURIComponent(q.get('k') || ''), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('nf'); return r.json(); })
      .then(function (o) {
        var cur = o.currency;
        var rows = o.items.map(function (i) {
          return '<li class="rb-cart-line rb-order-line"><div class="rb-cart-main"><span class="rb-order-name">' + esc(i.name) + '</span><span>' + i.qty + ' × ' + esc(fmt(i.unitPrice, cur)) + '</span></div><strong class="rb-cart-sum">' + esc(fmt(i.unitPrice * i.qty, cur)) + '</strong></li>';
        }).join('');
        var pay = o.status === 'pending'
          ? '<div class="rb-pay"><h2>' + esc(T('Payment')) + '</h2><p>' + esc(T('Online payment is being set up. We will send you a secure payment link by email or WhatsApp within one working day, after confirming delivery and any taxes.')) + '</p><a class="rb-ghost" href="#contact" data-contact="' + esc('Hi Rentobots, about my order ' + o.number + '.') + '">' + esc(T('Contact us about this order')) + '</a></div>'
          : '';
        root.innerHTML =
          (q.get('new') ? '<p class="rb-order-thanks">' + esc(T('Thank you! Your order has been received.')) + '</p>' : '') +
          '<div class="rb-order-meta"><div><span>' + esc(T('Order number')) + '</span><strong>' + esc(o.number) + '</strong></div><div><span>' + esc(T('Status')) + '</span><strong class="rb-st rb-st-' + esc(o.status) + '">' + esc(T(STATUS[o.status] || o.status)) + '</strong></div><div><span>' + esc(T('Date')) + '</span><strong>' + esc(new Date(o.createdAt).toLocaleDateString(lang)) + '</strong></div></div>' +
          '<ul class="rb-cart-lines">' + rows + '</ul>' +
          '<div class="rb-cart-total"><span>' + esc(T('Total')) + '</span><strong>' + esc(fmt(o.total, cur)) + '</strong></div>' +
          pay +
          '<p class="rb-shop-note">' + esc(T('Keep this page’s link: it is your private link to this order.')) + '</p>';
      })
      .catch(function () {
        root.innerHTML = '<p>' + esc(T('We could not find this order. Please check the link, or contact us.')) + '</p><a class="rb-ghost" href="#contact">' + esc(T('Contact us')) + '</a>';
      });
  }

  function start() {
    badge();
    showPrices();
    revealTour();
    var root = document.querySelector('[data-shop]');
    if (root) (root.getAttribute('data-shop') === 'cart' ? cartPage : orderPage)(root);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
