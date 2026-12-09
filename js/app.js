(function (global) {
  'use strict';

  const U = global.FolioUtils;

  function initThemeAndDrawer() {
    const html = document.documentElement;
    const openBtn = document.getElementById('open-drawer-btn');
    const closeBtn = document.getElementById('close-drawer-btn');
    const drawer = document.getElementById('control-drawer');
    const backdrop = document.getElementById('drawer-backdrop');

    try {
      const saved = localStorage.getItem('folio-theme');
      if (saved === 'dark' || saved === 'light') {
        html.setAttribute('data-theme', saved);
        syncThemeButtons(saved);
      }
    } catch (_) {
      // Ignore storage errors in strict sandboxes
    }

    function syncThemeButtons(theme) {
      document.querySelectorAll('#theme-toggle .toggle-btn').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-theme-val') === theme);
      });
    }

    U.initToggleGroup('theme-toggle', function (btn) {
      const theme = btn.getAttribute('data-theme-val');
      html.setAttribute('data-theme', theme);
      syncThemeButtons(theme);
      try {
        localStorage.setItem('folio-theme', theme);
      } catch (_) {}
      if (typeof global._redrawSec11Canvas === 'function') {
        global._redrawSec11Canvas();
      }
    });

    function openDrawer() {
      drawer.hidden = false;
      backdrop.hidden = false;
      drawer.setAttribute('aria-hidden', 'false');
      openBtn.setAttribute('aria-expanded', 'true');
      if (typeof global.requestAnimationFrame === 'function') {
        global.requestAnimationFrame(function () {
          drawer.classList.add('is-open');
        });
      } else {
        drawer.classList.add('is-open');
      }
    }

    function closeDrawer() {
      drawer.classList.remove('is-open');
      drawer.setAttribute('aria-hidden', 'true');
      openBtn.setAttribute('aria-expanded', 'false');
      backdrop.hidden = true;
      setTimeout(function () {
        if (!drawer.classList.contains('is-open')) drawer.hidden = true;
      }, 220);
    }

    openBtn.addEventListener('click', openDrawer);
    closeBtn.addEventListener('click', closeDrawer);
    backdrop.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && drawer.classList.contains('is-open')) {
        closeDrawer();
      }
    });
    document.querySelectorAll('#drawer-toc a').forEach(function (link) {
      link.addEventListener('click', closeDrawer);
    });
  }

  function initScrollSpy() {
    const sections = Array.from(document.querySelectorAll('.folio-section'));
    const pills = Array.from(document.querySelectorAll('#nav-pills .nav-pill'));
    const numEl = document.getElementById('active-sec-num');
    const nameEl = document.getElementById('active-sec-name');

    function setActive(secId, secName) {
      if (numEl) numEl.textContent = secId;
      if (nameEl) nameEl.textContent = secName;
      pills.forEach(function (p) {
        p.classList.toggle('is-active', p.getAttribute('data-sec') === secId);
      });
    }

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        function (entries) {
          const visible = entries
            .filter(function (e) { return e.isIntersecting; })
            .sort(function (a, b) { return b.intersectionRatio - a.intersectionRatio; });
          if (visible.length > 0) {
            const target = visible[0].target;
            setActive(target.getAttribute('data-sec'), target.getAttribute('data-sec-name'));
          }
        },
        { rootMargin: '-25% 0px -60% 0px', threshold: [0, 0.15, 0.4] }
      );
      sections.forEach(function (s) { observer.observe(s); });
    }

    // Fallback check on scroll near top/bottom
    window.addEventListener('scroll', function () {
      if (window.scrollY < 80 && sections[0]) {
        setActive('01', 'Overview');
      } else if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 40) {
        const last = sections[sections.length - 1];
        if (last) setActive(last.getAttribute('data-sec'), last.getAttribute('data-sec-name'));
      }
    }, { passive: true });
  }

  function renderAuditPanel(checks) {
    const host = document.getElementById('audit-list');
    if (!host) return;
    host.innerHTML = '';
    checks.forEach(function (c) {
      const li = U.htmlEl('li', 'audit-item');
      const left = U.htmlEl('span', '', c.label + ' (' + c.actual + ')');
      const badge = U.htmlEl('span', c.pass ? 'badge-pass mono' : 'badge-fail mono', c.pass ? 'PASS' : 'FAIL');
      li.appendChild(left);
      li.appendChild(badge);
      host.appendChild(li);
    });
  }

  async function boot() {
    initThemeAndDrawer();
    initScrollSpy();
    U.initTableToggles();

    const loaderBar = document.getElementById('loader-bar');
    const loaderStatus = document.getElementById('loader-status');
    const loaderPct = document.getElementById('loader-pct');
    const loaderFill = document.getElementById('loader-fill');
    const protocolWarn = document.getElementById('protocol-warning');

    const store = await global.FolioData.loadAllData(function (prog) {
      if (loaderStatus) loaderStatus.textContent = prog.label;
      if (loaderPct) loaderPct.textContent = prog.pct + '%';
      if (loaderFill) loaderFill.style.width = prog.pct + '%';
    });

    if (store.fileProtocolError && protocolWarn) {
      protocolWarn.hidden = false;
    }

    if (loaderBar) {
      loaderBar.classList.add('is-done');
    }

    renderAuditPanel(store.audit || []);
    global.FolioOverview.render(store);
    if (global.FolioGeo) {
      global.FolioGeo.render(store);
    }
    global.FolioDeep.render(store);

    let resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (typeof global._redrawSec11Canvas === 'function') {
          global._redrawSec11Canvas();
        }
      }, 150);
    });
  }

  document.addEventListener('DOMContentLoaded', boot);
})(window);

