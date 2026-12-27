/* Ролевые PWA-манифесты: /a — Логист, /v — Водитель, /z — Заказчик.
   Запускается в <head> сразу после <link rel="manifest">, чтобы Chrome/Safari
   получили правильные name/иконку/тему ещё до установки. Хаб (/) не трогает. */
(function () {
  'use strict';
  var ROLES = {
    a: {
      manifest: '/manifest-a.webmanifest',
      icon: '/icons/role/armada-logist-180.png',
      title: 'Армада Логист',
      theme: '#E5242A'
    },
    v: {
      manifest: '/manifest-v.webmanifest',
      icon: '/icons/role/armada-driver-180.png',
      title: 'Армада Водитель',
      theme: '#2A2F33'
    },
    z: {
      manifest: '/manifest-z.webmanifest',
      icon: '/icons/role/armada-customer-180.png',
      title: 'Армада Заказчик',
      theme: '#4A5A68'
    }
  };
  var match = /^\/([avz])(?:\/|$)/i.exec(location.pathname || '');
  var roleKey = match ? match[1].toLowerCase() : null;
  var role = roleKey ? ROLES[roleKey] : null;

  window.__armadaRolePwa = {
    role: roleKey,
    manifest: role ? role.manifest : '/manifest.webmanifest',
    icon: role ? role.icon : '/icons/apple-touch-icon.png',
    title: role ? role.title : 'АРМАДА',
    theme: role ? role.theme : '#EF4444'
  };
  if (!role) return;

  function appBuild() {
    try {
      var meta = document.querySelector('meta[name="app-build"]');
      return (meta && meta.getAttribute('content')) || '';
    } catch (_) {
      return '';
    }
  }
  function withBuild(url) {
    var build = appBuild();
    return build ? url + '?v=' + encodeURIComponent(build) : url;
  }
  function setMeta(name, value) {
    var el = document.querySelector('meta[name="' + name + '"]');
    if (el) el.setAttribute('content', value);
  }
  function apply() {
    var manifest = document.querySelector('link[rel="manifest"]');
    if (!manifest) return false;
    manifest.setAttribute('href', withBuild(role.manifest));
    var touch = document.querySelector('link[rel="apple-touch-icon"]');
    if (touch) touch.setAttribute('href', withBuild(role.icon));
    setMeta('apple-mobile-web-app-title', role.title);
    setMeta('application-name', role.title);
    setMeta('theme-color', role.theme);
    return true;
  }

  if (!apply()) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', apply, { once: true });
    }
  }
})();
