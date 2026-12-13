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
    const topbar = document.getElementById('topbar');

    let currentSec = '';
    function setActive(secId, secName) {
      if (!secId || secId === currentSec) return;
      currentSec = secId;
      if (numEl) numEl.textContent = secId;
      if (nameEl) nameEl.textContent = secName || '';
      pills.forEach(function (p) {
        p.classList.toggle('is-active', p.getAttribute('data-sec') === secId);
      });
    }

    function updateActive() {
      if (!sections.length) return;
      if (window.scrollY < 40) {
        setActive(sections[0].getAttribute('data-sec'), sections[0].getAttribute('data-sec-name'));
        return;
      }
      const docBottom = Math.max(
        document.documentElement ? document.documentElement.scrollHeight : 0,
        document.body ? document.body.offsetHeight : 0
      );
      if (docBottom > 0 && window.innerHeight + window.scrollY >= docBottom - 24) {
        const last = sections[sections.length - 1];
        setActive(last.getAttribute('data-sec'), last.getAttribute('data-sec-name'));
        return;
      }

      const topbarH = topbar ? (topbar.getBoundingClientRect().height || 54) : 54;
      const availH = Math.max(240, window.innerHeight - topbarH);
      const probeY = topbarH + Math.min(280, Math.max(100, Math.round(availH * 0.32)));

      let active = sections[0];
      for (let i = 0; i < sections.length; i++) {
        const rect = sections[i].getBoundingClientRect();
        if (rect.top <= probeY) {
          active = sections[i];
        } else {
          break;
        }
      }
      setActive(active.getAttribute('data-sec'), active.getAttribute('data-sec-name'));
    }

    let rafPending = false;
    function scheduleUpdate() {
      if (rafPending) return;
      rafPending = true;
      if (typeof global.requestAnimationFrame === 'function') {
        global.requestAnimationFrame(function () {
          rafPending = false;
          updateActive();
        });
      } else {
        rafPending = false;
        updateActive();
      }
    }

    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    window.addEventListener('hashchange', function () {
      setTimeout(updateActive, 60);
    });

    pills.forEach(function (p) {
      p.addEventListener('click', function () {
        const id = p.getAttribute('data-sec');
        const target = document.getElementById('sec-' + id);
        if (target) {
          setActive(id, target.getAttribute('data-sec-name'));
        }
      });
    });

    updateActive();
    return updateActive;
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
    const syncScrollSpy = initScrollSpy();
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
    if (global.FolioTrends) {
      global.FolioTrends.render(store);
    }
    syncScrollSpy();
  }

  document.addEventListener('DOMContentLoaded', boot);
})(window);

