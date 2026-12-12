(function (global) {
  'use strict';

  const U = global.FolioUtils;

  const SIGNS = [
    { key: 'nolit', label: 'No literate adult (25+)', weight: 3 },
    { key: 'landless', label: 'Landless manual casual labour', weight: 3 },
    { key: 'inc5', label: 'Highest earner < ₹5,000/month', weight: 3 },
    { key: 'kucha', label: 'Only one kucha room', weight: 2 },
    { key: 'destitute', label: 'Poorest (SECC auto-included)', weight: 2 },
    { key: 'female', label: 'Female-headed, no adult man', weight: 1 },
    { key: 'rainfed', label: 'Farm land that is rainfed', weight: 1 }
  ];

  function esc(val) {
    return String(val === null || val === undefined ? '' : val).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function tierTagClass(level) {
    if (level === 'Top priority') return 'tier-tag tier-tag-top';
    if (level === 'Middle') return 'tier-tag tier-tag-mid';
    return 'tier-tag tier-tag-low';
  }

  function fmtSigned(num, dec) {
    const n = Number(num);
    if (Number.isNaN(n)) return '—';
    const d = typeof dec === 'number' ? dec : 2;
    if (n > 0) return '+' + n.toFixed(d);
    if (n < 0) return '−' + Math.abs(n).toFixed(d);
    return '0.' + '0'.repeat(d);
  }

  let wired = false;
  function ensureWired() {
    if (wired) return;
    wired = true;
    const panel = document.getElementById('gp-detail');
    const backdrop = document.getElementById('gp-detail-backdrop');
    const closeBtn = document.getElementById('gp-detail-close');
    if (!panel || !backdrop || !closeBtn) return;

    function close() {
      panel.classList.remove('is-open');
      panel.classList.remove('is-district');
      panel.setAttribute('aria-hidden', 'true');
      backdrop.hidden = true;
      setTimeout(function () {
        if (!panel.classList.contains('is-open')) panel.hidden = true;
      }, 220);
    }

    closeBtn.addEventListener('click', close);
    backdrop.addEventListener('click', close);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && panel.classList.contains('is-open')) {
        close();
      }
    });
  }

  function presentDrawer(panel, backdrop, body, scrollTop) {
    backdrop.hidden = false;
    panel.hidden = false;
    panel.setAttribute('aria-hidden', 'false');
    panel.scrollTop = 0;
    body.scrollTop = typeof scrollTop === 'number' ? scrollTop : 0;
    if (typeof global.requestAnimationFrame === 'function') {
      global.requestAnimationFrame(function () {
        panel.classList.add('is-open');
        if (typeof scrollTop === 'number' && scrollTop > 0) {
          body.scrollTop = scrollTop;
        }
      });
    } else {
      panel.classList.add('is-open');
    }
    const h2 = body.querySelector('h2');
    if (h2 && typeof h2.focus === 'function') {
      h2.focus({ preventScroll: true });
    }
  }

  function openDetail(gp, store, contextNote, returnState) {
    if (!gp) return;
    ensureWired();

    const panel = document.getElementById('gp-detail');
    const backdrop = document.getElementById('gp-detail-backdrop');
    const body = document.getElementById('gp-detail-body');
    const kicker = document.getElementById('gp-drawer-kicker');
    if (!panel || !backdrop || !body) return;

    panel.classList.remove('is-district');
    panel.setAttribute('aria-label', 'Gram Panchayat detail panel');

    const fx = (global.GP_FACTORS || {})[String(gp.gpCode)] || null;
    const distInfo = store && store.districtMap ? store.districtMap[gp.district] : null;
    const totalGPs = store && store.headlineKPIs ? store.headlineKPIs.gpCount : 27665;
    const distGPs = distInfo ? distInfo.gps : '—';

    if (kicker) {
      kicker.textContent = contextNote || ('GP CODE ' + gp.gpCode + ' · ' + gp.region.toUpperCase());
    }

    // 1. Social Score Working
    const stPct = fx && fx.v_st !== undefined ? fx.v_st : (gp.stShare !== undefined ? gp.stShare * 100 : null);
    const scPct = fx && fx.v_sc !== undefined ? fx.v_sc : (gp.scShare !== undefined ? gp.scShare * 100 : null);
    const othPct = stPct !== null && scPct !== null ? Math.max(0, 100 - stPct - scPct) : null;
    const stoppedPct = fx && fx.stopped !== undefined ? fx.stopped : (gp.stoppedPct !== undefined ? gp.stoppedPct : null);
    const guessA = gp.guessA !== undefined ? gp.guessA : (stPct !== null ? (stPct * 69.85 + scPct * 38.31 + othPct * 34.41) / 100 : null);
    const guessB = gp.guessB !== undefined ? gp.guessB : (stoppedPct !== null ? 38.1845 * (stoppedPct / 53.7558) : null);

    let socialHtml = '<div class="gp-sec-block"><h3>1. Social score working</h3>';
    if (stPct !== null && guessA !== null && guessB !== null) {
      socialHtml +=
        '<div class="gp-formula-box">' +
          '<div><strong>Guess A (SC/ST/Others mix):</strong> ' +
            'ST ' + stPct.toFixed(1) + '% × 69.85 + SC ' + scPct.toFixed(1) + '% × 38.31 + Others ' + othPct.toFixed(1) + '% × 34.41 = ' +
            '<b>' + guessA.toFixed(1) + '%</b></div>' +
          '<div><strong>Guess B (Class 10 attainment):</strong> ' +
            '38.18 × (' + (stoppedPct !== null ? stoppedPct.toFixed(1) + '%' : '—') + ' stopped &lt; Class 10 ÷ 53.76%) = ' +
            '<b>' + guessB.toFixed(1) + '%</b></div>' +
          '<div><strong>Likely dropout %:</strong> (' + guessA.toFixed(1) + ' + ' + guessB.toFixed(1) + ') ÷ 2 = ' +
            '<b>' + gp.likelyDropout.toFixed(1) + '%</b></div>' +
          '<div><strong>Children at risk:</strong> ' + U.formatIndianNumber(gp.children6_15) + ' children 6–15 × ' +
            gp.likelyDropout.toFixed(1) + '% = <b>' + U.formatIndianNumber(gp.childrenAtRisk) + ' children</b></div>' +
        '</div>';
    } else {
      socialHtml +=
        '<div class="gp-formula-box">' +
          '<div><strong>Likely dropout %:</strong> <b>' + gp.likelyDropout.toFixed(1) + '%</b></div>' +
          '<div><strong>Children at risk:</strong> ' + U.formatIndianNumber(gp.children6_15) + ' × ' +
            gp.likelyDropout.toFixed(1) + '% = <b>' + U.formatIndianNumber(gp.childrenAtRisk) + ' children</b></div>' +
        '</div>';
    }
    socialHtml += '<p class="muted-note" style="margin:6px 0 0;">Statewide social rank: <b>' + gp.socialRank.toFixed(1) + '</b> / 100 (100 = highest modelled dropout %).</p></div>';

    // 2. Hardship Working (7 signs from factors.js)
    let hardshipHtml = '<div class="gp-sec-block"><h3>2. Hardship score working (7 SECC signs)</h3>';
    if (fx) {
      let weightedSum = 0;
      const rowsHtml = SIGNS.map(function (s) {
        const v = Number(fx['v_' + s.key]);
        const z = Number(fx['z_' + s.key]);
        const wz = s.weight * z;
        weightedSum += wz;
        const barPct = Math.min(50, (Math.abs(z) / 3.5) * 50);
        const barColor = z > 0 ? '#E5553A' : '#5B4BE0';
        const barStyle = z >= 0
          ? 'left:50%;width:' + barPct.toFixed(1) + '%;background:' + barColor
          : 'right:50%;width:' + barPct.toFixed(1) + '%;background:' + barColor;

        return (
          '<tr>' +
            '<td>' + esc(s.label) + '</td>' +
            '<td class="num-col mono">' + v.toFixed(1) + '%</td>' +
            '<td class="num-col mono">' +
              '<span class="gp-z-track" title="z-score: ' + fmtSigned(z, 2) + '"><span class="gp-z-mid"></span><span class="gp-z-bar" style="' + barStyle + '"></span></span>' +
              fmtSigned(z, 2) +
            '</td>' +
            '<td class="num-col mono">' + s.weight + '</td>' +
            '<td class="num-col mono">' + fmtSigned(wz, 2) + '</td>' +
          '</tr>'
        );
      }).join('');

      const rawHardship = weightedSum / 15;
      hardshipHtml +=
        '<div class="table-scroll" style="margin-bottom:10px;">' +
          '<table class="folio-table">' +
            '<thead><tr><th>SECC sign</th><th class="num-col">GP %</th><th class="num-col">z-score</th><th class="num-col">Wt</th><th class="num-col">Wt × z</th></tr></thead>' +
            '<tbody>' + rowsHtml + '</tbody>' +
          '</table>' +
        '</div>' +
        '<div class="gp-formula-box">' +
          '<div><strong>Weighted sum ÷ 15:</strong> ' + fmtSigned(weightedSum, 2) + ' ÷ 15 = <b>' + fmtSigned(rawHardship, 3) + '</b></div>' +
          '<div><strong>Hardship score (0–100 percentile):</strong> <b>' + Math.round(gp.hardshipScore) + '</b> / 100 (Hardship rank: <b>' + gp.hardshipRank.toFixed(1) + '</b>)</div>' +
        '</div>' +
        '<p class="muted-note" style="margin:6px 0 0;">Coral bars indicate above state average (higher hardship); purple bars indicate below average. SECC households: ' + U.formatIndianNumber(fx.hh) + '.</p>';
    } else {
      hardshipHtml += '<p class="muted-note">Detailed 7-sign breakdown unavailable for GP code ' + esc(gp.gpCode) + '. Hardship score: <b>' + gp.hardshipScore + '</b> / 100.</p>';
    }
    hardshipHtml += '</div>';

    // 3. Priority Working & District 80th / 20th Cut-offs
    const topCut = distInfo && distInfo.topCutoffScore !== null ? distInfo.topCutoffScore : null;
    const lowCut = distInfo && distInfo.lowCutoffScore !== null ? distInfo.lowCutoffScore : null;
    const tierExplain = gp.priorityLevel === 'Top priority'
      ? 'Designated <b>High vulnerability</b> (top 20% in ' + esc(gp.districtTitle) + ', at or above the 80th-percentile cutoff).'
      : gp.priorityLevel === 'Low priority'
        ? 'Designated <b>Low vulnerability</b> (bottom 20% in ' + esc(gp.districtTitle) + ', at or below the 20th-percentile cutoff).'
        : 'Designated <b>Medium vulnerability</b> (60% band in ' + esc(gp.districtTitle) + ', between the 20th and 80th percentile cutoffs).';

    const prioHtml =
      '<div class="gp-sec-block">' +
        '<h3>3. Priority score &amp; district vulnerability rule</h3>' +
        '<div class="gp-formula-box">' +
          '<div><strong>Priority score:</strong> (Social rank ' + gp.socialRank.toFixed(1) + ' + Hardship rank ' + gp.hardshipRank.toFixed(1) + ') ÷ 2 = ' +
            '<b>' + gp.priorityScore.toFixed(1) + '</b></div>' +
          '<div><strong>Within ' + esc(gp.districtTitle) + ':</strong> ' + tierExplain + '</div>' +
        '</div>' +
        (topCut !== null && lowCut !== null
          ? '<div class="gp-cutoff-grid">' +
              '<div class="gp-cutoff-pill"><span class="muted-note">80th pct cutoff (High, top 20%)</span><br><b class="mono">≥ ' + topCut.toFixed(1) + '</b> · ranks 1–' + distInfo.top + '</div>' +
              '<div class="gp-cutoff-pill"><span class="muted-note">20th pct cutoff (Low, bottom 20%)</span><br><b class="mono">≤ ' + lowCut.toFixed(1) + '</b> · ranks ' + (distInfo.gps - distInfo.low + 1) + '–' + distInfo.gps + '</div>' +
            '</div>'
          : '') +
      '</div>';

    const backBarHtml = returnState && returnState.distObj
      ? '<div class="gp-back-bar">' +
          '<button type="button" class="square-btn gp-back-btn" id="gp-back-to-district">&#8592; Back to ' + esc(returnState.distObj.districtTitle) + '</button>' +
        '</div>'
      : '';

    const headerHtml =
      '<div class="gp-head-card">' +
        '<div class="gp-head-title-row">' +
          '<h2 tabindex="-1">' + esc(gp.gpTitle) + ' GP</h2>' +
          '<span class="' + tierTagClass(gp.priorityLevel) + '">' + esc(U.tierLabel(gp.priorityLevel)) + '</span>' +
        '</div>' +
        '<div class="gp-meta-line">' + esc(gp.blockTitle) + ' block, ' + esc(gp.districtTitle) + ' · ' + esc(gp.region) + '</div>' +
        '<div class="gp-rank-strip">' +
          '<div class="gp-rank-cell"><b class="mono">' + U.formatIndianNumber(gp.stateRank) + '</b><span>State rank (of ' + U.formatIndianNumber(totalGPs) + ')</span></div>' +
          '<div class="gp-rank-cell"><b class="mono">' + U.formatIndianNumber(gp.rankInDistrict) + '</b><span>Rank in ' + esc(gp.districtTitle) + ' (of ' + U.formatIndianNumber(distGPs) + ')</span></div>' +
          '<div class="gp-rank-cell"><b class="mono">' + gp.priorityScore.toFixed(1) + '</b><span>Priority score / 100</span></div>' +
        '</div>' +
      '</div>';

    body.innerHTML = backBarHtml + headerHtml + socialHtml + hardshipHtml + prioHtml;

    if (returnState && returnState.distObj) {
      const backBtn = document.getElementById('gp-back-to-district');
      if (backBtn) {
        backBtn.addEventListener('click', function () {
          openDistrict(returnState.distObj, store, returnState);
        });
      }
    }

    presentDrawer(panel, backdrop, body, 0);
  }

  function openDistrict(distObj, store, restoreState) {
    if (!distObj) return;
    ensureWired();

    const panel = document.getElementById('gp-detail');
    const backdrop = document.getElementById('gp-detail-backdrop');
    const body = document.getElementById('gp-detail-body');
    const kicker = document.getElementById('gp-drawer-kicker');
    if (!panel || !backdrop || !body) return;

    panel.classList.add('is-district');
    panel.setAttribute('aria-label', distObj.districtTitle + ' district profile panel');
    if (kicker) {
      kicker.textContent = 'DISTRICT PROFILE · ' + distObj.region.toUpperCase();
    }

    const allDistGPs = (store && store.rankedGPs ? store.rankedGPs : [])
      .filter(function (g) { return g.district === distObj.district; })
      .sort(function (a, b) {
        if (a.rankInDistrict !== b.rankInDistrict) return a.rankInDistrict - b.rankInDistrict;
        return a.stateRank - b.stateRank;
      });

    const over50Count = allDistGPs.reduce(function (acc, g) {
      return acc + (g.likelyDropout > 50 ? 1 : 0);
    }, 0);
    const over50Pct = allDistGPs.length ? (over50Count / allDistGPs.length) * 100 : 0;

    const regColor = (U.REGION_COLORS && U.REGION_COLORS[distObj.region]) || 'var(--accent)';

    const headerHtml =
      '<div class="gp-head-card">' +
        '<div class="gp-head-title-row">' +
          '<h2 tabindex="-1">' + esc(distObj.districtTitle) + '</h2>' +
          '<span class="dist-region-tag"><i class="reg-dot" style="background:' + esc(regColor) + '"></i>' + esc(distObj.region) + '</span>' +
        '</div>' +
        '<div class="dist-over50-line">' +
          '<strong class="mono">' + over50Pct.toFixed(1) + '%</strong> of GPs (' +
          '<span class="mono">' + U.formatIndianNumber(over50Count) + '</span> of ' +
          '<span class="mono">' + U.formatIndianNumber(allDistGPs.length) + '</span>) have over 50% likely dropout' +
        '</div>' +
        '<div class="dist-stat-grid">' +
          '<div class="gp-rank-cell"><b class="mono">' + U.formatIndianNumber(distObj.gps) + '</b><span>GPs ranked</span></div>' +
          '<div class="gp-rank-cell"><b class="mono">' + U.formatIndianNumber(distObj.children6_15) + '</b><span>Children 6–15</span></div>' +
          '<div class="gp-rank-cell"><b class="mono">' + U.formatIndianNumber(distObj.childrenAtRisk) + '</b><span>Children at risk (<strong class="mono">' + distObj.riskRate.toFixed(1) + '%</strong>)</span></div>' +
          '<div class="gp-rank-cell"><b class="mono">' + U.formatIndianNumber(distObj.top) + '</b><span>High-vulnerability GPs</span></div>' +
        '</div>' +
      '</div>';

    // Biggest hardship signs vs state (top 3 highest average GP z-scores in district)
    const fxMap = global.GP_FACTORS || {};
    const signStats = SIGNS.map(function (s) {
      let sumZ = 0;
      let sumV = 0;
      let n = 0;
      for (let i = 0; i < allDistGPs.length; i++) {
        const fx = fxMap[String(allDistGPs[i].gpCode)];
        if (fx && fx['z_' + s.key] !== undefined) {
          sumZ += Number(fx['z_' + s.key]);
          sumV += Number(fx['v_' + s.key]);
          n++;
        }
      }
      return {
        key: s.key,
        label: s.label,
        avgZ: n > 0 ? sumZ / n : 0,
        avgV: n > 0 ? sumV / n : null,
        n: n
      };
    });
    signStats.sort(function (a, b) { return b.avgZ - a.avgZ; });
    const topSigns = signStats.slice(0, 3);

    let signsHtml = '<div class="gp-sec-block"><h3>Biggest hardship signs vs state</h3><div class="dist-signs-list">';
    topSigns.forEach(function (s) {
      const z = s.avgZ;
      const pct = z === 0 ? 0 : Math.max(2, Math.min(50, (Math.abs(z) / 1.8) * 50));
      const barColor = z > 0 ? '#E5553A' : '#5B4BE0';
      const barStyle = z >= 0
        ? 'left:50%;width:' + pct.toFixed(1) + '%;background:' + barColor
        : 'right:50%;width:' + pct.toFixed(1) + '%;background:' + barColor;

      signsHtml +=
        '<div class="dist-sign-row">' +
          '<div class="dist-sign-info">' +
            '<span class="dist-sign-name">' + esc(s.label) + '</span>' +
            (s.avgV !== null ? '<span class="dist-sign-avg mono">' + s.avgV.toFixed(1) + '% avg</span>' : '') +
          '</div>' +
          '<div class="dist-sign-meter">' +
            '<span class="gp-z-track" title="District average z-score: ' + fmtSigned(z, 2) + '"><span class="gp-z-mid"></span><span class="gp-z-bar" style="' + barStyle + '"></span></span>' +
            '<span class="dist-sign-z mono">' + fmtSigned(z, 2) + '</span>' +
          '</div>' +
        '</div>';
    });
    signsHtml += '</div><p class="muted-note" style="margin:8px 0 0;">Top 3 SECC 2011 signs by mean z-score across ' + U.formatIndianNumber(allDistGPs.length) + ' GPs (0 = state baseline; coral = above state average).</p></div>';

    const listHtml =
      '<div class="gp-sec-block">' +
        '<div class="dist-gp-head">' +
          '<h3>All Gram Panchayats (' + U.formatIndianNumber(allDistGPs.length) + ')</h3>' +
          '<span class="mono muted-note" id="dist-gp-showing"></span>' +
        '</div>' +
        '<div class="dist-gp-controls">' +
          '<input type="search" id="dist-gp-search" class="text-input" placeholder="Search GP or block…" aria-label="Search Gram Panchayats in ' + esc(distObj.districtTitle) + '">' +
          '<div class="toggle-group" id="dist-gp-tier-toggle" role="group" aria-label="Filter GPs by vulnerability level">' +
            '<button type="button" class="toggle-btn is-active" data-level="All">All</button>' +
            '<button type="button" class="toggle-btn" data-level="Top priority">High</button>' +
            '<button type="button" class="toggle-btn" data-level="Middle">Medium</button>' +
            '<button type="button" class="toggle-btn" data-level="Low priority">Low</button>' +
          '</div>' +
        '</div>' +
        '<div class="table-scroll" id="dist-gp-table-host"></div>' +
        '<div class="dist-gp-footer">' +
          '<span class="mono muted-note" id="dist-gp-footer-count"></span>' +
          '<button type="button" class="square-btn" id="dist-gp-show-more" hidden>Show more</button>' +
        '</div>' +
      '</div>';

    body.innerHTML = headerHtml + signsHtml + listHtml;

    let query = restoreState && typeof restoreState.query === 'string' ? restoreState.query : '';
    let activeTier = restoreState && restoreState.activeTier ? restoreState.activeTier : 'All';
    let sortCol = restoreState && restoreState.sortCol ? restoreState.sortCol : 'rankInDistrict';
    let sortDir = restoreState && restoreState.sortDir ? restoreState.sortDir : 'asc';
    let visibleCount = restoreState && restoreState.visibleCount ? restoreState.visibleCount : 20;

    const searchInput = document.getElementById('dist-gp-search');
    const tierGroup = document.getElementById('dist-gp-tier-toggle');
    const tableHost = document.getElementById('dist-gp-table-host');
    const showingTopEl = document.getElementById('dist-gp-showing');
    const showingFootEl = document.getElementById('dist-gp-footer-count');
    const showMoreBtn = document.getElementById('dist-gp-show-more');

    if (searchInput) searchInput.value = query;
    if (tierGroup) {
      tierGroup.querySelectorAll('.toggle-btn').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-level') === activeTier);
      });
    }

    const tierOrderRank = { 'Top priority': 1, 'Middle': 2, 'Low priority': 3 };
    const cols = [
      { key: 'rankInDistrict', label: 'Rank', numeric: true },
      { key: 'gpTitle', label: 'GP' },
      { key: 'blockTitle', label: 'Block' },
      { key: 'likelyDropout', label: 'Dropout risk %', numeric: true },
      { key: 'hardshipScore', label: 'Hardship', numeric: true },
      {
        key: 'priorityLevel',
        label: 'Level',
        sortValue: function (g) { return tierOrderRank[g.priorityLevel] || 9; }
      },
      { key: 'childrenAtRisk', label: 'Children at risk', numeric: true }
    ];

    function drawGpList() {
      const q = query.trim().toLowerCase();
      const filtered = allDistGPs.filter(function (g) {
        if (activeTier !== 'All' && g.priorityLevel !== activeTier) return false;
        if (!q) return true;
        return (g.gpTitle + ' ' + g.blockTitle + ' ' + g.gpCode).toLowerCase().indexOf(q) !== -1;
      });

      const colDef = cols.find(function (c) { return c.key === sortCol; });
      const sorted = filtered.slice().sort(function (a, b) {
        const va = colDef && colDef.sortValue ? colDef.sortValue(a) : a[sortCol];
        const vb = colDef && colDef.sortValue ? colDef.sortValue(b) : b[sortCol];
        if (typeof va === 'number' && typeof vb === 'number') {
          if (va !== vb) return sortDir === 'asc' ? va - vb : vb - va;
        } else {
          const cmp = String(va).localeCompare(String(vb));
          if (cmp !== 0) return sortDir === 'asc' ? cmp : -cmp;
        }
        return a.rankInDistrict - b.rankInDistrict;
      });

      const shown = sorted.slice(0, visibleCount);
      const countText = filtered.length === 0
        ? '0 matching GPs'
        : 'Showing ' + U.formatIndianNumber(shown.length) + ' of ' + U.formatIndianNumber(filtered.length) + ' GPs';
      if (showingTopEl) showingTopEl.textContent = countText;
      if (showingFootEl) showingFootEl.textContent = countText;
      if (showMoreBtn) {
        showMoreBtn.hidden = shown.length >= filtered.length;
      }

      tableHost.innerHTML = '';
      const table = document.createElement('table');
      table.className = 'folio-table dist-gp-table';

      const thead = document.createElement('thead');
      const trHead = document.createElement('tr');
      cols.forEach(function (col) {
        const th = document.createElement('th');
        th.className = col.numeric ? 'num-col is-sortable' : 'is-sortable';
        th.appendChild(document.createTextNode(col.label));
        const ind = U.htmlEl('span', 'sort-ind', sortCol === col.key ? (sortDir === 'asc' ? '▲' : '▼') : '↕');
        th.appendChild(ind);
        th.addEventListener('click', function () {
          if (sortCol === col.key) {
            sortDir = sortDir === 'asc' ? 'desc' : 'asc';
          } else {
            sortCol = col.key;
            sortDir = col.key === 'rankInDistrict' || !col.numeric ? 'asc' : 'desc';
          }
          drawGpList();
        });
        trHead.appendChild(th);
      });
      thead.appendChild(trHead);
      table.appendChild(thead);

      const tbody = document.createElement('tbody');
      if (shown.length === 0) {
        const trEmpty = document.createElement('tr');
        const tdEmpty = U.htmlEl('td', 'mono', 'No matching GPs');
        tdEmpty.colSpan = cols.length;
        trEmpty.appendChild(tdEmpty);
        tbody.appendChild(trEmpty);
      } else {
        shown.forEach(function (g) {
          const tr = document.createElement('tr');
          tr.className = 'clickable-row';
          tr.tabIndex = 0;
          tr.title = 'Click to open GP calculation panel';

          function activateGP() {
            openDetail(g, store, g.districtTitle + ' · RANK #' + g.rankInDistrict, {
              distObj: distObj,
              query: query,
              activeTier: activeTier,
              sortCol: sortCol,
              sortDir: sortDir,
              visibleCount: visibleCount,
              scrollTop: body.scrollTop
            });
          }

          tr.addEventListener('click', activateGP);
          tr.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              activateGP();
            }
          });

          const tdRank = U.htmlEl('td', 'num-col mono', String(g.rankInDistrict));
          const tdGp = U.htmlEl('td', '', g.gpTitle);
          const tdBlock = U.htmlEl('td', '', g.blockTitle);
          const tdDrop = U.htmlEl('td', 'num-col mono', g.likelyDropout.toFixed(1) + '%');
          const tdHard = U.htmlEl('td', 'num-col mono', String(Math.round(g.hardshipScore)));
          const tdTier = document.createElement('td');
          tdTier.appendChild(U.htmlEl('span', tierTagClass(g.priorityLevel), U.tierLabel(g.priorityLevel)));
          const tdRisk = U.htmlEl('td', 'num-col mono', U.formatIndianNumber(g.childrenAtRisk));

          tr.appendChild(tdRank);
          tr.appendChild(tdGp);
          tr.appendChild(tdBlock);
          tr.appendChild(tdDrop);
          tr.appendChild(tdHard);
          tr.appendChild(tdTier);
          tr.appendChild(tdRisk);
          tbody.appendChild(tr);
        });
      }

      table.appendChild(tbody);
      tableHost.appendChild(table);
    }

    drawGpList();

    if (searchInput) {
      searchInput.addEventListener('input', function () {
        query = searchInput.value;
        visibleCount = 20;
        drawGpList();
      });
    }
    if (tierGroup) {
      tierGroup.addEventListener('click', function (e) {
        const btn = e.target.closest('.toggle-btn');
        if (!btn || !tierGroup.contains(btn)) return;
        tierGroup.querySelectorAll('.toggle-btn').forEach(function (b) {
          b.classList.remove('is-active');
        });
        btn.classList.add('is-active');
        activeTier = btn.getAttribute('data-level') || 'All';
        visibleCount = 20;
        drawGpList();
      });
    }
    if (showMoreBtn) {
      showMoreBtn.addEventListener('click', function () {
        visibleCount += 20;
        drawGpList();
      });
    }

    presentDrawer(panel, backdrop, body, restoreState ? restoreState.scrollTop : 0);
  }

  global.FolioGPPanel = {
    open: openDetail,
    openDistrict: openDistrict,
    tierTagClass: tierTagClass
  };
})(window);

