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

  const OFFICIAL_W = {};
  SIGNS.forEach(function (s) { OFFICIAL_W[s.key] = s.weight; });

  function initTheme() {
    const html = document.documentElement;
    try {
      const saved = localStorage.getItem('folio-theme');
      if (saved === 'dark' || saved === 'light') {
        html.setAttribute('data-theme', saved);
      }
    } catch (_) {}

    const grp = document.getElementById('wi-theme-toggle');
    if (!grp) return;
    const sync = function (t) {
      grp.querySelectorAll('.topbar-theme-btn').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-theme-val') === t);
      });
    };
    sync(html.getAttribute('data-theme') || 'light');
    grp.addEventListener('click', function (e) {
      const b = e.target.closest('.topbar-theme-btn');
      if (!b) return;
      const t = b.getAttribute('data-theme-val');
      html.setAttribute('data-theme', t);
      sync(t);
      try { localStorage.setItem('folio-theme', t); } catch (_) {}
    });
  }

  function pctRank(vals) {
    const idx = vals.map(function (_, i) { return i; }).sort(function (a, b) { return vals[a] - vals[b]; });
    const out = new Array(vals.length);
    for (let i = 0; i < idx.length;) {
      let j = i;
      while (j + 1 < idx.length && vals[idx[j + 1]] === vals[idx[i]]) j++;
      const val = (100 * ((i + j) / 2 + 1)) / vals.length;
      for (let k = i; k <= j; k++) out[idx[k]] = val;
      i = j + 1;
    }
    return out;
  }

  function bootWeights() {
    initTheme();

    const raw = global.GP_DATA || [];
    const ranked = raw.filter(function (r) { return r.reliable === 'Yes'; });
    const FX = global.GP_FACTORS || {};
    const outlines = global.GP_OUTLINES;
    if (!ranked.length || !global.d3) return;

    const W = Object.assign({}, OFFICIAL_W);
    const wt = { bal: 50, custom: false, weightsChanged: false };
    let activeDistrict = 'All';

    // District counts for exact top/bottom 20% tiers
    const distCounts = {};
    ranked.forEach(function (r) {
      distCounts[r.district] = (distCounts[r.district] || 0) + 1;
      r._off = {
        score: r.score,
        level: r.level,
        rank: r.rank,
        rank_in_district: r.rank_in_district,
        dri: r.dri,
        dri_rank: r.dri_rank
      };
    });

    function levelFor(district, rid) {
      const n = distCounts[district];
      const cut = Math.floor(0.2 * n);
      return rid <= cut ? 'Top priority' : (rid > n - cut ? 'Low priority' : 'Middle');
    }

    function sumAbsW(w) {
      return SIGNS.reduce(function (acc, s) { return acc + Math.abs(w[s.key]); }, 0) || 1;
    }

    function rawPts(fx, w) {
      if (!fx) return 0;
      const denom = sumAbsW(w);
      return SIGNS.reduce(function (acc, s) {
        return acc + (w[s.key] * (fx['z_' + s.key] || 0)) / denom;
      }, 0);
    }

    const clamp100 = function (v) { return Math.max(0, Math.min(100, v)); };

    function scoreWith(w, bal, adjust) {
      let dri = pctRank(ranked.map(function (r) { return rawPts(FX[r.gp_code], w); })).map(Math.round);
      let driRank = pctRank(dri).map(function (v) { return Math.round(v * 10) / 10; });
      if (adjust) {
        dri = dri.map(function (v, i) { return Math.round(clamp100(ranked[i]._off.dri + v - ranked[i]._base.dri)); });
        driRank = driRank.map(function (v, i) {
          return Math.round(clamp100(ranked[i]._off.dri_rank + v - ranked[i]._base.dri_rank) * 10) / 10;
        });
      }
      const res = ranked.map(function (r, i) {
        return {
          r: r,
          dri: dri[i],
          dri_rank: driRank[i],
          score: Math.round((bal * r.dropout_rank + (100 - bal) * driRank[i]) / 10) / 10
        };
      });
      const order = res.slice().sort(function (a, b) {
        return b.score - a.score || b.r.dropout_rank - a.r.dropout_rank;
      });
      const inDist = {};
      order.forEach(function (o, idx) {
        o.rank = idx + 1;
        inDist[o.r.district] = (inDist[o.r.district] || 0) + 1;
        o.rank_in_district = inDist[o.r.district];
        o.level = levelFor(o.r.district, o.rank_in_district);
      });
      return res;
    }

    const baseline = scoreWith(OFFICIAL_W, 50, false);
    ranked.forEach(function (r, i) { r._base = baseline[i]; });

    function rescore() {
      wt.weightsChanged = SIGNS.some(function (s) { return W[s.key] !== OFFICIAL_W[s.key]; });
      wt.custom = wt.weightsChanged || wt.bal !== 50;
      if (!wt.custom) {
        ranked.forEach(function (r) { Object.assign(r, r._off); });
        return;
      }
      scoreWith(W, wt.bal, true).forEach(function (o) {
        Object.assign(o.r, {
          dri: o.dri,
          dri_rank: o.dri_rank,
          score: o.score,
          rank: o.rank,
          level: o.level,
          rank_in_district: o.rank_in_district
        });
      });
    }

    // Side panel wiring
    const gpPanel = document.getElementById('gp-detail');
    const gpBackdrop = document.getElementById('gp-detail-backdrop');
    const gpClose = document.getElementById('gp-detail-close');
    const gpBody = document.getElementById('gp-detail-body');

    function closePanel() {
      gpPanel.classList.remove('is-open');
      gpPanel.setAttribute('aria-hidden', 'true');
      gpBackdrop.hidden = true;
      setTimeout(function () {
        if (!gpPanel.classList.contains('is-open')) gpPanel.hidden = true;
      }, 220);
    }
    gpClose.addEventListener('click', closePanel);
    gpBackdrop.addEventListener('click', closePanel);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && gpPanel.classList.contains('is-open')) closePanel();
    });

    function openDetail(r) {
      if (!r) return;
      const fx = FX[String(r.gp_code)] || null;
      const dN = distCounts[r.district];
      const tagCls = r.level === 'Top priority' ? 'tier-tag tier-tag-top' : (r.level === 'Middle' ? 'tier-tag tier-tag-mid' : 'tier-tag tier-tag-low');
      const denom = sumAbsW(W);
      let signsHtml = '';
      if (fx) {
        const rows = SIGNS.map(function (s) {
          const v = Number(fx['v_' + s.key]);
          const z = Number(fx['z_' + s.key]);
          const wtVal = W[s.key];
          const wPct = Math.min(50, (Math.abs(z) / 3.5) * 50);
          const col = z > 0 ? '#E5553A' : '#5B4BE0';
          const st = z >= 0 ? 'left:50%;width:' + wPct.toFixed(1) + '%;background:' + col : 'right:50%;width:' + wPct.toFixed(1) + '%;background:' + col;
          return '<tr><td>' + s.label + '</td><td class="num-col mono">' + v.toFixed(1) + '%</td>' +
            '<td class="num-col mono"><span class="gp-z-track"><span class="gp-z-mid"></span><span class="gp-z-bar" style="' + st + '"></span></span>' +
            (z > 0 ? '+' : '') + z.toFixed(2) + '</td><td class="num-col mono">' + wtVal + '</td></tr>';
        }).join('');
        signsHtml =
          '<div class="gp-sec-block"><h3>Hardship working (current weights)</h3>' +
          '<div class="table-scroll"><table class="folio-table"><thead><tr><th>Sign</th><th class="num-col">GP %</th><th class="num-col">z-score</th><th class="num-col">Wt</th></tr></thead><tbody>' +
          rows + '</tbody></table></div>' +
          '<div class="gp-formula-box">Weighted sum ÷ ' + denom + ' = <b>' + rawPts(fx, W).toFixed(3) + '</b> → Hardship score <b>' + r.dri + ' / 100</b></div></div>';
      }

      gpBody.innerHTML =
        '<div class="gp-head-card">' +
          '<div class="gp-head-title-row"><h2>' + r.gp + ' GP</h2><span class="' + tagCls + '">' + U.tierLabel(r.level) + '</span></div>' +
          '<div class="gp-meta-line">' + r.block + ' block, ' + r.district + (wt.custom ? ' · Custom weights (Baseline rank #' + U.formatIndianNumber(r._off.rank) + ', ' + U.tierLabel(r._off.level) + ')' : '') + '</div>' +
          '<div class="gp-rank-strip">' +
            '<div class="gp-rank-cell"><b class="mono">' + U.formatIndianNumber(r.rank) + '</b><span>Rank of ' + U.formatIndianNumber(ranked.length) + '</span></div>' +
            '<div class="gp-rank-cell"><b class="mono">' + U.formatIndianNumber(r.rank_in_district) + '</b><span>In ' + r.district + ' (of ' + U.formatIndianNumber(dN) + ')</span></div>' +
            '<div class="gp-rank-cell"><b class="mono">' + r.score.toFixed(1) + '</b><span>Priority score</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="gp-sec-block"><h3>Priority formula</h3>' +
          '<div class="gp-formula-box">' +
            '<div><b>Social score:</b> Guess A ' + r.guess_a.toFixed(1) + '% + Guess B ' + r.guess_b.toFixed(1) + '% → <b>' + r.dropout_pct.toFixed(1) + '%</b> (' + U.formatIndianNumber(r.kids_dropping_out) + ' children at risk)</div>' +
            '<div><b>Priority score:</b> ' + wt.bal + '% × Social rank (' + r.dropout_rank.toFixed(1) + ') + ' + (100 - wt.bal) + '% × Hardship rank (' + r.dri_rank.toFixed(1) + ') = <b>' + r.score.toFixed(1) + '</b></div>' +
          '</div>' +
        '</div>' +
        signsHtml;

      gpBackdrop.hidden = false;
      gpPanel.hidden = false;
      gpPanel.setAttribute('aria-hidden', 'false');
      if (typeof global.requestAnimationFrame === 'function') {
        global.requestAnimationFrame(function () {
          gpPanel.classList.add('is-open');
        });
      } else {
        gpPanel.classList.add('is-open');
      }
    }

    // Controls
    const distSel = document.getElementById('f-district');
    const distNames = Array.from(new Set(ranked.map(function (r) { return r.district; }))).sort();
    distSel.innerHTML = '';
    const optAll = document.createElement('option');
    optAll.value = 'All';
    optAll.textContent = 'All ' + distNames.length + ' districts';
    distSel.appendChild(optAll);
    distNames.forEach(function (d) {
      const o = document.createElement('option');
      o.value = d;
      o.textContent = d;
      distSel.appendChild(o);
    });
    distSel.value = 'All';

    const signsHost = document.getElementById('w-signs');
    SIGNS.forEach(function (s) {
      const row = U.htmlEl('div', 'wi-sign-row');
      row.appendChild(U.htmlEl('span', '', s.label));
      const stepper = U.htmlEl('span', 'wi-stepper');
      const btnDec = U.htmlEl('button', '', '−');
      btnDec.type = 'button';
      btnDec.setAttribute('data-k', s.key);
      btnDec.setAttribute('data-d', '-1');
      btnDec.setAttribute('aria-label', 'Decrease weight for ' + s.label);
      const valEl = U.htmlEl('b', '', String(s.weight));
      valEl.setAttribute('id', 'wv-' + s.key);
      const btnInc = U.htmlEl('button', '', '+');
      btnInc.type = 'button';
      btnInc.setAttribute('data-k', s.key);
      btnInc.setAttribute('data-d', '1');
      btnInc.setAttribute('aria-label', 'Increase weight for ' + s.label);
      stepper.appendChild(btnDec);
      stepper.appendChild(valEl);
      stepper.appendChild(btnInc);
      row.appendChild(stepper);
      signsHost.appendChild(row);
    });

    const inScope = function (r) { return activeDistrict === 'All' || r.district === activeDistrict; };

    function drawKPIs() {
      const rs = ranked.filter(inScope);
      const top = rs.filter(function (r) { return r.level === 'Top priority'; });
      const was = rs.filter(function (r) { return r._off.level === 'Top priority'; });
      const into = top.filter(function (r) { return r._off.level !== 'Top priority'; }).length;
      const out = was.filter(function (r) { return r.level !== 'Top priority'; }).length;
      const kidsNow = top.reduce(function (a, r) { return a + r.kids_dropping_out; }, 0);
      const kidsWas = was.reduce(function (a, r) { return a + r.kids_dropping_out; }, 0);

      document.getElementById('k-top').textContent = U.formatIndianNumber(top.length);
      document.getElementById('k-top-d').textContent = top.length === was.length
        ? 'Same as baseline (' + U.formatIndianNumber(was.length) + ')'
        : (top.length > was.length ? '+' : '−') + U.formatIndianNumber(Math.abs(top.length - was.length)) + ' vs baseline';
      document.getElementById('k-kids').textContent = U.formatIndianShort(kidsNow);
      document.getElementById('k-kids-d').textContent = kidsNow === kidsWas
        ? 'Same as baseline (' + U.formatIndianNumber(kidsWas) + ')'
        : (kidsNow > kidsWas ? '+' : '−') + U.formatIndianNumber(Math.abs(kidsNow - kidsWas)) + ' vs baseline';
      document.getElementById('k-in').textContent = U.formatIndianNumber(into);
      document.getElementById('k-out').textContent = U.formatIndianNumber(out);
    }

    function drawMap() {
      const el = document.getElementById('c-map');
      el.innerHTML = '';
      if (!outlines) return;
      const sel = function (f) { return activeDistrict === 'All' || f.properties.district === activeDistrict; };
      const distFeats = outlines.districts.features.filter(sel);
      const blockFeats = outlines.blocks.features.filter(sel);
      const order = { 'Low priority': 0, 'Middle': 1, 'Top priority': 2 };
      const pts = ranked
        .filter(function (r) { return typeof r.lon === 'number' && typeof r.lat === 'number' && inScope(r); })
        .sort(function (a, b) { return order[a.level] - order[b.level]; });

      const W = 680;
      const H = 460;
      const projection = d3.geoMercator().fitExtent([[14, 14], [W - 14, H - 14]], { type: 'FeatureCollection', features: distFeats });
      const path = d3.geoPath(projection);
      const svg = d3.select(el).append('svg').attr('viewBox', '0 0 ' + W + ' ' + H).attr('preserveAspectRatio', 'xMidYMid meet');
      const layer = svg.append('g');

      layer.append('g').selectAll('path').data(blockFeats).join('path')
        .attr('d', path).attr('fill', 'var(--bg)').attr('stroke', 'var(--hairline)').attr('stroke-width', 0.6);
      layer.append('g').selectAll('path').data(distFeats).join('path')
        .attr('d', path).attr('fill', 'none').attr('stroke', 'var(--muted)').attr('stroke-width', 1.2);

      const xy = pts.map(function (r) { return projection([r.lon, r.lat]); });
      const dotScale = activeDistrict === 'All' ? 0.55 : 1.05;
      layer.append('g').selectAll('circle').data(pts).join('circle')
        .attr('cx', function (_, i) { return xy[i][0]; })
        .attr('cy', function (_, i) { return xy[i][1]; })
        .attr('r', function (d) { return (d.level === 'Top priority' ? 3.2 : 2.3) * dotScale; })
        .attr('fill', function (d) { return U.TIER_COLORS[d.level]; })
        .attr('fill-opacity', function (d) {
          if (d.level === 'Top priority') return 0.92;
          if (d.level === 'Middle') return 0.90;
          return 0.84;
        })
        .attr('stroke', function (d) { return d.level === 'Middle' ? '#16161D' : 'none'; })
        .attr('stroke-width', function (d) { return d.level === 'Middle' ? 0.55 : 0; })
        .attr('stroke-opacity', function (d) { return d.level === 'Middle' ? 0.55 : 0; });

      if (wt.custom) {
        const movedIn = pts.filter(function (p) { return p.level === 'Top priority' && p._off.level !== 'Top priority'; });
        layer.append('g').selectAll('circle').data(movedIn).join('circle')
          .attr('cx', function (d) { return projection([d.lon, d.lat])[0]; })
          .attr('cy', function (d) { return projection([d.lon, d.lat])[1]; })
          .attr('r', 4.5)
          .attr('fill', 'var(--tier-top)')
          .attr('stroke', 'var(--ink)')
          .attr('stroke-width', 1.4);
      }

      if (pts.length) {
        const delaunay = d3.Delaunay.from(xy);
        let t = d3.zoomIdentity;
        svg.call(
          d3.zoom()
            .scaleExtent([1, 16])
            .extent([[0, 0], [W, H]])
            .translateExtent([[0, 0], [W, H]])
            .on('zoom', function (ev) {
              t = ev.transform;
              layer.attr('transform', t);
            })
        );
        const nearest = function (ev) {
          const inv = t.invert(d3.pointer(ev, svg.node()));
          const i = delaunay.find(inv[0], inv[1]);
          return i != null && Math.hypot(xy[i][0] - inv[0], xy[i][1] - inv[1]) * t.k <= 16 ? i : -1;
        };
        svg.on('mousemove', function (ev) {
          const i = nearest(ev);
          if (i < 0) { U.hideTooltip(); return; }
          const r = pts[i];
          U.showTooltip(ev, r.gp + ' GP', [
            ['Block / District', r.block + ', ' + r.district],
            ['Current level', U.tierLabel(r.level) + ' (#' + U.formatIndianNumber(r.rank) + ')'],
            ['Baseline level', U.tierLabel(r._off.level) + ' (#' + U.formatIndianNumber(r._off.rank) + ')'],
            ['Score', r.score.toFixed(1)]
          ]);
        }).on('mouseleave', U.hideTooltip).on('click', function (ev) {
          const i = nearest(ev);
          if (i >= 0) openDetail(pts[i]);
        });
      }
    }

    function drawTop10() {
      const host = document.getElementById('t-top10-wrap');
      const rows = ranked.filter(inScope).sort(function (a, b) { return a.rank - b.rank; }).slice(0, 10);
      U.renderTable(
        host,
        [
          { key: 'rank', label: '#', numeric: true, format: function (_, r) { return rows.indexOf(r) + 1; } },
          { key: 'gp', label: 'Gram Panchayat' },
          { key: 'block', label: 'Block' },
          { key: 'district', label: 'District' },
          { key: 'dropout_pct', label: 'Dropout risk %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
          { key: 'kids_dropping_out', label: 'At risk', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
          { key: 'baseRank', label: 'Baseline rank', numeric: true, sortValue: function (r) { return r._off.rank; }, render: function (r) { return '#' + U.formatIndianNumber(r._off.rank); } },
          {
            key: 'delta',
            label: 'Change',
            numeric: true,
            sortValue: function (r) { return r._off.rank - r.rank; },
            render: function (r) {
              const d = r._off.rank - r.rank;
              if (d === 0) return '—';
              const span = U.htmlEl('span', d > 0 ? 'wi-up mono' : 'wi-down mono', (d > 0 ? '↑ ' : '↓ ') + U.formatIndianNumber(Math.abs(d)));
              return span;
            }
          }
        ],
        rows,
        { defaultSort: null, onRowClick: openDetail }
      );
    }

    function drawMovers() {
      const host = document.getElementById('w-movers');
      const scope = ranked.filter(inScope);
      const into = scope.filter(function (r) { return r.level === 'Top priority' && r._off.level !== 'Top priority'; }).sort(function (a, b) { return a.rank - b.rank; });
      const out = scope.filter(function (r) { return r.level !== 'Top priority' && r._off.level === 'Top priority'; }).sort(function (a, b) { return a._off.rank - b._off.rank; });

      host.innerHTML = '';
      const buildBox = function (title, list) {
        const box = U.htmlEl('div', 'wi-movers-box');
        box.appendChild(U.htmlEl('h3', '', title + ' (' + U.formatIndianNumber(list.length) + ')'));
        if (!list.length) {
          box.appendChild(U.htmlEl('p', 'muted-note', 'No GPs moved under current weights.'));
          return box;
        }
        const wrap = U.htmlEl('div', 'table-scroll');
        wrap.style.maxHeight = '280px';
        U.renderTable(
          wrap,
          [
            { key: 'gp', label: 'GP' },
            { key: 'block', label: 'Block' },
            { key: 'district', label: 'District' },
            { key: 'base', label: 'Baseline', numeric: true, render: function (r) { return '#' + U.formatIndianNumber(r._off.rank); } },
            { key: 'rank', label: 'Now', numeric: true, format: function (v) { return '#' + U.formatIndianNumber(v); } }
          ],
          list.slice(0, 100),
          { defaultSort: null, onRowClick: openDetail }
        );
        box.appendChild(wrap);
        return box;
      };
      host.appendChild(buildBox('Moved into High vulnerability', into));
      host.appendChild(buildBox('Moved out of High vulnerability', out));
    }

    function drawBlocks() {
      const el = document.getElementById('c-blocks');
      el.innerHTML = '';
      const map = new Map();
      ranked.filter(inScope).forEach(function (r) {
        const k = r.block + '|' + r.district;
        if (!map.has(k)) map.set(k, { block: r.block, district: r.district, gps: 0, top: 0, was: 0 });
        const o = map.get(k);
        o.gps++;
        if (r.level === 'Top priority') o.top++;
        if (r._off.level === 'Top priority') o.was++;
      });
      const rows = Array.from(map.values())
        .filter(function (d) { return d.top > 0 || (wt.custom && d.was > 0); })
        .sort(function (a, b) { return b.top - a.top; })
        .slice(0, 12);

      if (!rows.length) {
        el.appendChild(U.htmlEl('p', 'muted-note', 'No High-vulnerability GPs in this scope.'));
        return;
      }

      const W = 660;
      const padL = 178;
      const padR = 130;
      const rowH = 28;
      const H = rows.length * rowH + 14;
      const maxV = Math.max.apply(null, rows.map(function (d) { return Math.max(d.top, d.was); }));
      const plotW = W - padL - padR;

      const svg = U.svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
      rows.forEach(function (d, i) {
        const y = 6 + i * rowH;
        const lbl = activeDistrict === 'All' ? d.block + ' (' + d.district + ')' : d.block;
        svg.appendChild(U.svgEl('text', { x: padL - 8, y: y + 17, fill: 'var(--ink)', 'font-size': '11.5', 'text-anchor': 'end' }, lbl));
        const w = (d.top / maxV) * plotW;
        svg.appendChild(U.svgEl('rect', { x: padL, y: y + 5, width: Math.max(2, w), height: 16, fill: 'var(--tier-top)' }));
        if (wt.custom) {
          const bx = padL + (d.was / maxV) * plotW;
          svg.appendChild(U.svgEl('line', { x1: bx, y1: y + 2, x2: bx, y2: y + 24, stroke: 'var(--ink)', 'stroke-width': '2' }));
        }
        svg.appendChild(U.svgEl('text', { x: padL + w + 8, y: y + 17, fill: 'var(--muted)', 'font-size': '11', class: 'mono' },
          d.top + ' / ' + d.gps + (wt.custom && d.was !== d.top ? ' (was ' + d.was + ')' : '')));
      });
      el.appendChild(svg);
    }

    function updateWeightUI() {
      SIGNS.forEach(function (s) {
        const b = document.getElementById('wv-' + s.key);
        const changed = W[s.key] !== OFFICIAL_W[s.key];
        b.textContent = W[s.key];
        b.closest('.wi-sign-row').classList.toggle('is-changed', changed);
      });
      document.getElementById('w-bal-val').textContent = wt.bal === 50
        ? 'Equal (50% Social · 50% Hardship)'
        : wt.bal + '% Social · ' + (100 - wt.bal) + '% Hardship';
      document.getElementById('w-banner').hidden = !wt.custom;
      document.getElementById('w-reset').hidden = !wt.custom;

      const scope = ranked.filter(inScope);
      const into = scope.filter(function (r) { return r.level === 'Top priority' && r._off.level !== 'Top priority'; }).length;
      const out = scope.filter(function (r) { return r.level !== 'Top priority' && r._off.level === 'Top priority'; }).length;
      document.getElementById('w-result').textContent = !wt.custom
        ? 'Showing baseline ranking.'
        : (into ? U.formatIndianNumber(into) + ' moved into High, ' + U.formatIndianNumber(out) + ' moved out.' : 'No GPs switched High vulnerability yet.');
    }

    function redrawAll() {
      drawKPIs();
      drawMap();
      drawTop10();
      drawMovers();
      drawBlocks();
      updateWeightUI();
    }

    let raf = 0;
    function scheduleRecalc() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () {
        rescore();
        redrawAll();
      });
    }

    signsHost.addEventListener('click', function (e) {
      const btn = e.target.closest('button[data-k]');
      if (!btn) return;
      const k = btn.getAttribute('data-k');
      const d = Number(btn.getAttribute('data-d'));
      W[k] = Math.max(0, Math.min(3, W[k] + d));
      scheduleRecalc();
    });

    document.getElementById('w-bal').addEventListener('input', function (e) {
      wt.bal = 100 - Number(e.target.value);
      scheduleRecalc();
    });

    distSel.addEventListener('change', function () {
      activeDistrict = distSel.value;
      redrawAll();
    });

    function resetAll() {
      Object.assign(W, OFFICIAL_W);
      wt.bal = 50;
      document.getElementById('w-bal').value = 50;
      scheduleRecalc();
    }
    document.getElementById('w-reset').addEventListener('click', resetAll);
    document.getElementById('w-banner-reset').addEventListener('click', resetAll);

    redrawAll();
  }

  document.addEventListener('DOMContentLoaded', bootWeights);
})(window);
