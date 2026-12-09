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

  function openDetail(gp, store, contextNote) {
    if (!gp) return;
    ensureWired();

    const panel = document.getElementById('gp-detail');
    const backdrop = document.getElementById('gp-detail-backdrop');
    const body = document.getElementById('gp-detail-body');
    const kicker = document.getElementById('gp-drawer-kicker');
    if (!panel || !backdrop || !body) return;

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
        const barColor = z > 0 ? 'var(--tier-top)' : 'var(--tier-mid)';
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
      ? 'Falls in the <b>top 20%</b> of ' + esc(gp.districtTitle) + ' (at or above the 80th-percentile cutoff).'
      : gp.priorityLevel === 'Low priority'
        ? 'Falls in the <b>bottom 20%</b> of ' + esc(gp.districtTitle) + ' (at or below the 20th-percentile cutoff).'
        : 'Falls in the <b>middle 60%</b> of ' + esc(gp.districtTitle) + ' (between the 20th and 80th percentile cutoffs).';

    const prioHtml =
      '<div class="gp-sec-block">' +
        '<h3>3. Priority score &amp; district tier rule</h3>' +
        '<div class="gp-formula-box">' +
          '<div><strong>Priority score:</strong> (Social rank ' + gp.socialRank.toFixed(1) + ' + Hardship rank ' + gp.hardshipRank.toFixed(1) + ') ÷ 2 = ' +
            '<b>' + gp.priorityScore.toFixed(1) + '</b></div>' +
          '<div><strong>Within ' + esc(gp.districtTitle) + ':</strong> ' + tierExplain + '</div>' +
        '</div>' +
        (topCut !== null && lowCut !== null
          ? '<div class="gp-cutoff-grid">' +
              '<div class="gp-cutoff-pill"><span class="muted-note">80th pct cutoff (Top 20%)</span><br><b class="mono">≥ ' + topCut.toFixed(1) + '</b> · ranks 1–' + distInfo.top + '</div>' +
              '<div class="gp-cutoff-pill"><span class="muted-note">20th pct cutoff (Low 20%)</span><br><b class="mono">≤ ' + lowCut.toFixed(1) + '</b> · ranks ' + (distInfo.gps - distInfo.low + 1) + '–' + distInfo.gps + '</div>' +
            '</div>'
          : '') +
      '</div>';

    const headerHtml =
      '<div class="gp-head-card">' +
        '<div class="gp-head-title-row">' +
          '<h2 tabindex="-1">' + esc(gp.gpTitle) + ' GP</h2>' +
          '<span class="' + tierTagClass(gp.priorityLevel) + '">' + esc(gp.priorityLevel) + '</span>' +
        '</div>' +
        '<div class="gp-meta-line">' + esc(gp.blockTitle) + ' block, ' + esc(gp.districtTitle) + ' · ' + esc(gp.region) + '</div>' +
        '<div class="gp-rank-strip">' +
          '<div class="gp-rank-cell"><b class="mono">' + U.formatIndianNumber(gp.stateRank) + '</b><span>State rank (of ' + U.formatIndianNumber(totalGPs) + ')</span></div>' +
          '<div class="gp-rank-cell"><b class="mono">' + U.formatIndianNumber(gp.rankInDistrict) + '</b><span>Rank in ' + esc(gp.districtTitle) + ' (of ' + U.formatIndianNumber(distGPs) + ')</span></div>' +
          '<div class="gp-rank-cell"><b class="mono">' + gp.priorityScore.toFixed(1) + '</b><span>Priority score / 100</span></div>' +
        '</div>' +
      '</div>';

    body.innerHTML = headerHtml + socialHtml + hardshipHtml + prioHtml;

    backdrop.hidden = false;
    panel.hidden = false;
    panel.setAttribute('aria-hidden', 'false');
    panel.scrollTop = 0;
    if (typeof global.requestAnimationFrame === 'function') {
      global.requestAnimationFrame(function () {
        panel.classList.add('is-open');
      });
    } else {
      panel.classList.add('is-open');
    }
    const h2 = body.querySelector('h2');
    if (h2 && typeof h2.focus === 'function') {
      h2.focus({ preventScroll: true });
    }
  }

  global.FolioGPPanel = {
    open: openDetail,
    tierTagClass: tierTagClass
  };
})(window);

