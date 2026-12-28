/* Мобильный вход: при фокусе на поле и открытии клавиатуры прокручиваем поле в видимую область.
   Слушает только карточки входа (.auth-panel) и формы с data-kb-scroll, поэтому кабинеты не задевает.
   visualViewport — реальная видимая область над клавиатурой; без него — window.innerHeight. */
(function (g) {
  'use strict';
  var FOCUS_DELAY = 220;
  var RESIZE_DELAY = 180;
  var MARGIN = 16;
  var SCOPE = '.auth-panel, [data-kb-scroll]';
  var timer = null;
  var active = null;
  var doc = g.document;
  var win = g;

  function isField(el) {
    if (!el || el.nodeType !== 1) return false;
    var tag = String(el.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select';
  }

  function inScope(el) {
    if (!el || typeof el.closest !== 'function') return false;
    try { return !!el.closest(SCOPE); } catch (_) { return false; }
  }

  function visibleBounds(w) {
    var vv = w && w.visualViewport;
    if (vv && typeof vv.height === 'number') {
      var top = typeof vv.offsetTop === 'number' ? vv.offsetTop : 0;
      return { top: top, bottom: top + vv.height };
    }
    var scrollY = (w && w.scrollY) || 0;
    var inner = (w && w.innerHeight) || 0;
    return { top: scrollY, bottom: scrollY + inner };
  }

  function deltaFor(rect, bounds, margin) {
    if (!rect || !bounds) return 0;
    var m = typeof margin === 'number' ? margin : MARGIN;
    if (rect.bottom + m > bounds.bottom) return Math.ceil(rect.bottom + m - bounds.bottom);
    if (rect.top - m < bounds.top) return Math.floor(rect.top - m - bounds.top);
    return 0;
  }

  function ensureVisible(w, el) {
    if (!w || !el || typeof el.getBoundingClientRect !== 'function') return 0;
    var delta = deltaFor(el.getBoundingClientRect(), visibleBounds(w), MARGIN);
    if (!delta) return 0;
    if (typeof w.scrollBy === 'function') {
      w.scrollBy(0, delta);
    } else if (typeof w.scrollTo === 'function') {
      w.scrollTo(0, ((w.scrollY || 0) + delta));
    } else if (typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'center', inline: 'nearest' });
    } else {
      return 0;
    }
    return delta;
  }

  function schedule(el, delay) {
    if (!el) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () {
      timer = null;
      if (el.isConnected === false) return;
      if (doc && doc.activeElement && doc.activeElement !== el) return;
      ensureVisible(win, el);
    }, delay);
  }

  function onFocus(ev) {
    var el = ev && ev.target;
    if (!isField(el) || !inScope(el)) return;
    active = el;
    schedule(el, FOCUS_DELAY);
  }

  function onFocusOut(ev) {
    var el = ev && ev.target;
    if (!el || el !== active) return;
    var to = ev.relatedTarget;
    if (isField(to) && inScope(to)) return;
    active = null;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function onViewportChange() {
    if (!active) return;
    if (doc && doc.activeElement && doc.activeElement !== active) return;
    schedule(active, RESIZE_DELAY);
  }

  function init() {
    if (!doc || typeof doc.addEventListener !== 'function' || doc.__armadaKbScroll) return;
    doc.__armadaKbScroll = true;
    doc.addEventListener('focusin', onFocus, { passive: true });
    doc.addEventListener('focusout', onFocusOut, { passive: true });
    var vv = win.visualViewport;
    if (vv && typeof vv.addEventListener === 'function') {
      vv.addEventListener('resize', onViewportChange, { passive: true });
      vv.addEventListener('scroll', onViewportChange, { passive: true });
    } else if (typeof win.addEventListener === 'function') {
      win.addEventListener('resize', onViewportChange, { passive: true });
    }
  }

  g.ArmadaEntryKeyboardScroll = {
    init: init,
    isField: isField,
    inScope: inScope,
    visibleBounds: visibleBounds,
    deltaFor: deltaFor,
    ensureVisible: ensureVisible
  };

  if (doc) {
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init, { once: true });
    else init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
