/* Rentobots global site: contact box (WeChat / email / phone instead of WhatsApp)
   and remembering the chosen language. No dependencies. */
(function () {
  'use strict';
  var box = document.getElementById('rb-contact');

  function text(el) { return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; }
  // Text of a translated label, without its English subtitle (used for short notices).
  function label(el) { var t = el && el.querySelector('.i18n-t'); return text(t || el); }

  function copy(value, btn) {
    var done = function () {
      var old = btn.innerHTML;
      btn.textContent = label(box.querySelector('.rb-contact-copied')) || 'Copied';
      setTimeout(function () { btn.innerHTML = old; }, 1600);
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(value).then(done, function () {});
    else {
      var ta = document.createElement('textarea');
      ta.value = value; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) {}
      ta.remove();
    }
  }

  function open(msg) {
    if (!box) return;
    var wrap = box.querySelector('.rb-contact-msg');
    wrap.hidden = !msg;
    wrap.querySelector('pre').textContent = msg || '';
    var mail = box.querySelector('[data-mail]');
    if (mail) {
      var addr = mail.getAttribute('data-mail');
      mail.href = 'mailto:' + addr + '?subject=' + encodeURIComponent('Rentobots enquiry') +
        (msg ? '&body=' + encodeURIComponent(msg) : '');
    }
    if (typeof box.showModal === 'function') box.showModal(); else box.setAttribute('open', '');
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href="#contact"], [data-contact-open]');
    if (a) {
      e.preventDefault();
      // Let the page's own click handler (e.g. saving the booking) run first.
      setTimeout(function () { open(a.getAttribute('data-contact') || ''); }, 0);
      return;
    }
    var c = e.target.closest && e.target.closest('.rb-contact-copy');
    if (c) {
      var v = c.getAttribute('data-copy') === 'msg' ? box.querySelector('.rb-contact-msg pre').textContent : c.getAttribute('data-value');
      copy(v || '', c);
      return;
    }
    // Click on the dark backdrop closes the box.
    if (e.target === box) box.close();

    // Remember the language the visitor picked.
    var l = e.target.closest && e.target.closest('a[data-lang]');
    if (l) document.cookie = 'lang=' + l.getAttribute('data-lang') + ';path=/;max-age=31536000;samesite=lax';
  });

  if (location.hash === '#contact') open('');

  // Text that page scripts add later (pop-ups, the inspection demo ...) in the visitor's language,
  // with the English underneath. rb.js pages translate their own part ([data-rb-root]).
  var dict = window.RB_I18N && window.RB_I18N.t;
  if (dict && window.MutationObserver) {
    var skip = function (n) {
      return n.closest && n.closest('.i18n, [data-rb-root], script, style, textarea, option, svg, .notranslate');
    };
    var fix = function (root) {
      if (!root || skip(root)) return;
      var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [], t;
      while ((t = w.nextNode())) list.push(t);
      list.forEach(function (node) {
        var k = node.data.replace(/\s+/g, ' ').trim(), tr = k && dict[k];
        if (!tr || tr === k || !node.parentNode || skip(node.parentNode)) return;
        var s = document.createElement('span'), a = document.createElement('span'), b = document.createElement('span');
        s.className = 'i18n'; a.className = 'i18n-t'; b.className = 'i18n-en';
        b.setAttribute('lang', 'en'); b.setAttribute('aria-hidden', 'true');
        a.textContent = tr; b.textContent = k;
        s.appendChild(a); s.appendChild(b);
        node.parentNode.replaceChild(s, node);
      });
    };
    fix(document.body);
    new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        if (m.type === 'characterData') { if (m.target.parentNode) fix(m.target.parentNode); return; }
        m.addedNodes.forEach(function (n) { if (n.nodeType === 1 || n.nodeType === 3) fix(n.nodeType === 1 ? n : n.parentNode); });
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
})();
