(function (global) {
  'use strict';

  const U = global.FolioUtils;

  function renderDeepSections(store) {
    if (store.districtAggs && store.rankedGPs) {
      renderSection09(store);
      renderSection10(store);
    } else {
      ['sec09-stage', 'sec10-stage'].forEach(function (id) {
        U.renderSectionError(id, 'District data unavailable', store.errors.ranking || 'SECC_GP_Ranking.csv failed to load.');
      });
    }

    renderSection12(store);
    renderSection13(store);
    renderSection16(store);
  }

  /* ========================================================================
     SECTION 09 — Correlating Vulnerability with Dropout (34-District Quadrants)
     ======================================================================== */
  function renderSection09(store) {
    const stage = document.getElementById('sec09-stage');
    const statsHost = document.getElementById('sec09-stats');
    const tableWrap = document.getElementById('sec09-table-wrap');
    const districts = store.districtAggs;
    const stateHardship = store.headlineKPIs && typeof store.headlineKPIs.avgHardship === 'number'
      ? store.headlineKPIs.avgHardship
      : 50.0;
    const stateRisk = store.headlineKPIs && typeof store.headlineKPIs.riskRate === 'number'
      ? store.headlineKPIs.riskRate
      : 42.7;

    function getQuadrant(d) {
      if (d.avgHardship >= stateHardship && d.riskRate >= stateRisk) {
        return { key: 'topRight', label: 'Poorer + higher risk: act first' };
      }
      if (d.avgHardship < stateHardship && d.riskRate >= stateRisk) {
        return { key: 'topLeft', label: 'Less poor but high risk: other causes (e.g. tribal)' };
      }
      if (d.avgHardship >= stateHardship && d.riskRate < stateRisk) {
        return { key: 'botRight', label: 'Poorer but lower risk' };
      }
      return { key: 'botLeft', label: 'Better off' };
    }

    const enriched = districts.map(function (d) {
      const q = getQuadrant(d);
      return Object.assign({}, d, { boxKey: q.key, boxLabel: q.label });
    });

    const actFirst = enriched
      .filter(function (d) { return d.boxKey === 'topRight'; })
      .sort(function (a, b) { return b.riskRate - a.riskRate; });

    statsHost.innerHTML = '';
    const card = U.htmlEl('div', 'stat-card');
    card.appendChild(
      U.htmlEl(
        'div',
        'stat-card-headline',
        actFirst.length + ' of ' + enriched.length + ' districts are in Poorer + higher risk'
      )
    );
    card.appendChild(
      U.htmlEl(
        'div',
        'stat-card-label',
        actFirst.map(function (d) { return d.districtTitle; }).join(', ')
      )
    );
    statsHost.appendChild(card);

    const W = 640;
    const H = 420;
    const padL = 56;
    const padR = 22;
    const padT = 20;
    const padB = 48;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const xMin = 8, xMax = 96;
    const yMin = 32, yMax = 61;
    const xScale = function (v) { return padL + ((v - xMin) / (xMax - xMin)) * plotW; };
    const yScale = function (v) { return padT + plotH - ((v - yMin) / (yMax - yMin)) * plotH; };
    const maxCh = Math.max.apply(null, enriched.map(function (d) { return d.children6_15; }));
    const rScale = function (ch) { return 4.5 + Math.sqrt(ch / maxCh) * 13.5; };

    const splitX = xScale(stateHardship);
    const splitY = yScale(stateRisk);

    stage.innerHTML = '';
    const svg = U.svgEl('svg', {
      viewBox: '0 0 ' + W + ' ' + H,
      role: 'img',
      'aria-label': 'District hardship score vs % of children likely to drop out across four quadrants'
    });

    // Quadrant light background shading
    [
      { x: splitX, y: padT, w: (W - padR) - splitX, h: splitY - padT, fill: 'rgba(229, 85, 58, 0.08)' },
      { x: padL, y: padT, w: splitX - padL, h: splitY - padT, fill: 'rgba(106, 87, 232, 0.06)' },
      { x: splitX, y: splitY, w: (W - padR) - splitX, h: (padT + plotH) - splitY, fill: 'rgba(185, 168, 240, 0.08)' },
      { x: padL, y: splitY, w: splitX - padL, h: (padT + plotH) - splitY, fill: 'rgba(22, 22, 29, 0.025)' }
    ].forEach(function (q) {
      svg.appendChild(U.svgEl('rect', {
        x: q.x, y: q.y, width: q.w, height: q.h, fill: q.fill
      }));
    });

    // Subtle gridlines
    [35, 40, 45, 50, 55, 60].forEach(function (t) {
      const y = yScale(t);
      svg.appendChild(U.svgEl('line', {
        x1: padL, y1: y, x2: W - padR, y2: y,
        stroke: 'var(--hairline)', 'stroke-width': '1', 'stroke-dasharray': '2,3'
      }));
      svg.appendChild(U.svgEl('text', {
        x: padL - 8, y: y + 4, fill: 'var(--muted)', 'font-size': '10.5', 'text-anchor': 'end', class: 'mono'
      }, t + '%'));
    });

    [20, 40, 60, 80].forEach(function (t) {
      const x = xScale(t);
      svg.appendChild(U.svgEl('line', {
        x1: x, y1: padT, x2: x, y2: padT + plotH,
        stroke: 'var(--hairline)', 'stroke-width': '1', 'stroke-dasharray': '2,3'
      }));
      svg.appendChild(U.svgEl('text', {
        x: x, y: padT + plotH + 18, fill: 'var(--muted)', 'font-size': '10.5', 'text-anchor': 'middle', class: 'mono'
      }, t));
    });

    svg.appendChild(U.svgEl('line', { x1: padL, y1: padT + plotH, x2: W - padR, y2: padT + plotH, stroke: 'var(--ink)', 'stroke-width': '1.2' }));
    svg.appendChild(U.svgEl('line', { x1: padL, y1: padT, x2: padL, y2: padT + plotH, stroke: 'var(--ink)', 'stroke-width': '1.2' }));

    // State average Hardship & Risk rate dashed split lines
    svg.appendChild(U.svgEl('line', {
      x1: splitX, y1: padT, x2: splitX, y2: padT + plotH,
      stroke: 'var(--ink)', 'stroke-width': '1.4', 'stroke-dasharray': '5,4', opacity: '0.75'
    }));
    svg.appendChild(U.svgEl('line', {
      x1: padL, y1: splitY, x2: W - padR, y2: splitY,
      stroke: 'var(--ink)', 'stroke-width': '1.4', 'stroke-dasharray': '5,4', opacity: '0.75'
    }));

    svg.appendChild(U.svgEl('text', {
      x: splitX + 5, y: padT + 14,
      fill: 'var(--muted)', 'font-size': '9.5', class: 'mono'
    }, 'State avg: ' + stateHardship.toFixed(1)));
    svg.appendChild(U.svgEl('text', {
      x: W - padR - 6, y: splitY - 6,
      fill: 'var(--muted)', 'font-size': '9.5', 'text-anchor': 'end', class: 'mono'
    }, 'State avg: ' + stateRisk.toFixed(1) + '%'));

    // Corner quadrant labels
    svg.appendChild(U.svgEl('text', {
      x: W - padR - 8, y: padT + 16,
      fill: '#E5553A', 'font-size': '10.8', 'font-weight': '600', 'text-anchor': 'end'
    }, 'Poorer + higher risk: act first'));

    svg.appendChild(U.svgEl('text', {
      x: padL + 8, y: padT + 16,
      fill: 'var(--accent)', 'font-size': '10.8', 'font-weight': '600', 'text-anchor': 'start'
    }, 'Less poor but high risk:'));
    svg.appendChild(U.svgEl('text', {
      x: padL + 8, y: padT + 30,
      fill: 'var(--accent)', 'font-size': '10.8', 'font-weight': '600', 'text-anchor': 'start'
    }, 'other causes (e.g. tribal)'));

    svg.appendChild(U.svgEl('text', {
      x: W - padR - 8, y: padT + plotH - 10,
      fill: 'var(--muted)', 'font-size': '10.8', 'font-weight': '600', 'text-anchor': 'end'
    }, 'Poorer but lower risk'));

    svg.appendChild(U.svgEl('text', {
      x: padL + 8, y: padT + plotH - 10,
      fill: 'var(--muted)', 'font-size': '10.8', 'font-weight': '600', 'text-anchor': 'start'
    }, 'Better off'));

    const extremeOffsets = {
      NANDURBAR: function (r) { return { dx: -r - 6, dy: 4, anchor: 'end' }; },
      PALGHAR: function (r) { return { dx: -r - 6, dy: 4, anchor: 'end' }; },
      GADCHIROLI: function (r) { return { dx: r + 6, dy: 4, anchor: 'start' }; },
      NASHIK: function (r) { return { dx: 0, dy: -r - 6, anchor: 'middle' }; },
      DHULE: function (r) { return { dx: -4, dy: -r - 6, anchor: 'end' }; },
      PUNE: function (r) { return { dx: -r - 6, dy: 4, anchor: 'end' }; },
      KOLHAPUR: function (r) { return { dx: -r - 6, dy: 4, anchor: 'end' }; },
      SATARA: function (r) { return { dx: 0, dy: r + 13, anchor: 'middle' }; }
    };

    const labelsLayer = U.svgEl('g', { 'pointer-events': 'none' });

    // Draw largest bubbles first so smaller bubbles remain hoverable
    enriched.slice().sort(function (a, b) { return b.children6_15 - a.children6_15; }).forEach(function (d) {
      const cx = xScale(d.avgHardship);
      const cy = yScale(d.riskRate);
      const r = rScale(d.children6_15);

      const circle = U.svgEl('circle', {
        cx: cx, cy: cy, r: r,
        fill: U.REGION_COLORS[d.region],
        'fill-opacity': '0.78',
        stroke: 'var(--ink)',
        'stroke-width': '1'
      });
      U.bindTooltip(circle, function () {
        return {
          title: d.districtTitle + ' (' + d.region + ')',
          rows: [
            ['Quadrant', d.boxLabel],
            ['Avg Hardship score', d.avgHardship.toFixed(1)],
            ['Likely dropout risk', d.riskRate.toFixed(1) + '%'],
            ['Children 6–15', U.formatIndianNumber(d.children6_15)],
            ['Children at risk', U.formatIndianNumber(d.childrenAtRisk)]
          ]
        };
      });
      svg.appendChild(circle);

      if (extremeOffsets[d.district]) {
        const pos = extremeOffsets[d.district](r);
        labelsLayer.appendChild(U.svgEl('text', {
          x: cx + pos.dx,
          y: cy + pos.dy,
          fill: 'var(--ink)',
          stroke: 'var(--surface)',
          'stroke-width': '3',
          'paint-order': 'stroke',
          'font-size': '10.5',
          'font-weight': '600',
          'text-anchor': pos.anchor
        }, d.districtTitle));
      }
    });

    svg.appendChild(labelsLayer);

    svg.appendChild(U.svgEl('text', {
      x: padL + plotW / 2, y: H - 8,
      fill: 'var(--muted)', 'font-size': '11', 'text-anchor': 'middle'
    }, 'How poor families are (district average hardship, 0–100)'));
    svg.appendChild(U.svgEl('text', {
      x: 14, y: padT + plotH / 2,
      fill: 'var(--muted)', 'font-size': '11', 'text-anchor': 'middle',
      transform: 'rotate(-90 14 ' + (padT + plotH / 2) + ')'
    }, '% of children likely to drop out'));

    stage.appendChild(svg);

    U.renderTable(
      tableWrap,
      [
        { key: 'districtTitle', label: 'District' },
        { key: 'region', label: 'Region' },
        { key: 'boxLabel', label: 'Box' },
        { key: 'avgHardship', label: 'Avg Hardship', numeric: true, format: function (v) { return v.toFixed(2); } },
        { key: 'riskRate', label: 'Risk rate %', numeric: true, format: function (v) { return U.formatPct(v, 1); } },
        { key: 'children6_15', label: 'Children 6–15', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
        { key: 'childrenAtRisk', label: 'Children at risk', numeric: true, format: function (v) { return U.formatIndianNumber(v); } }
      ],
      enriched,
      { defaultSort: 'riskRate', defaultDir: 'desc' }
    );
  }

  /* ========================================================================
     SECTION 08 — District Index Table (Merged Heatmap + Search + Bars + CSV)
     ======================================================================== */
  function renderSection10(store) {
    const stage = document.getElementById('sec10-stage');
    const searchInput = document.getElementById('sec10-search');
    const csvBtn = document.getElementById('sec10-download-csv');
    const regionalWrap = document.getElementById('sec10-table-wrap');
    let activeRegion = 'All';
    let query = '';
    let sortCol = 'riskRate';
    let sortDir = 'desc';

    function purpleColor(val, min, max) {
      if (val === null || val === undefined || Number.isNaN(val)) {
        return { bg: 'transparent', fg: 'var(--muted)' };
      }
      const t = Math.max(0.04, Math.min(1, (val - min) / (max - min)));
      const alpha = (0.06 + t * 0.86).toFixed(3);
      return {
        bg: 'rgba(91, 75, 224, ' + alpha + ')',
        fg: t > 0.85 ? '#FFFFFF' : 'var(--ink)'
      };
    }

    function applyHeatCell(td, val, min, max) {
      const shade = purpleColor(val, min, max);
      td.classList.add('heat-cell');
      td.style.backgroundColor = shade.bg;
      td.style.color = shade.fg;
    }

    function makeHeatCol(key, label, min, max, fmt) {
      return {
        key: key,
        label: label,
        numeric: true,
        sortValue: function (d) {
          return d[key] === null || d[key] === undefined ? -Infinity : d[key];
        },
        render: function (d, td) {
          const val = d[key];
          applyHeatCell(td, val, min, max);
          return fmt(val);
        }
      };
    }

    const columns = [
      {
        key: 'districtTitle',
        label: 'District',
        render: function (d) {
          const span = U.htmlEl('span', 'district-tag');
          const dot = U.htmlEl('span', 'reg-dot');
          dot.style.background = U.REGION_COLORS[d.region];
          span.appendChild(dot);
          span.appendChild(document.createTextNode(d.districtTitle));
          return span;
        }
      },
      { key: 'region', label: 'Region', format: function (v) { return U.REGION_SHORT[v] || v; } },
      { key: 'gps', label: 'GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
      { key: 'children6_15', label: 'Children 6–15', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
      { key: 'childrenAtRisk', label: 'Children at risk', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
      {
        key: 'riskRate',
        label: 'Risk rate %',
        numeric: true,
        render: function (d, td) {
          applyHeatCell(td, d.riskRate, 35, 57);
          const wrap = U.htmlEl('span', 'mini-bar-cell');
          const track = U.htmlEl('span', 'mini-bar-track');
          const fill = U.htmlEl('span', 'mini-bar-fill');
          fill.style.width = Math.max(0, Math.min(100, d.riskRate)).toFixed(1) + '%';
          fill.style.background = U.REGION_COLORS[d.region];
          track.appendChild(fill);
          const txt = U.htmlEl('span', 'mono', d.riskRate.toFixed(1) + '%');
          wrap.appendChild(track);
          wrap.appendChild(txt);
          return wrap;
        }
      },
      makeHeatCol('avgHardship', 'Avg hardship', 0, 100, function (v) { return v.toFixed(1); }),
      makeHeatCol('avgSocialRank', 'Social rank', 0, 100, function (v) { return v.toFixed(1); }),
      makeHeatCol('stSharePct', '% ST share', 0, 80, function (v) { return v === null ? 'N/A' : v.toFixed(1) + '%'; }),
      { key: 'top', label: 'High-vulnerability GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
      { key: 'topRiskChildren', label: 'At risk in High GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } }
    ];

    function getFiltered() {
      const q = query.trim().toLowerCase();
      return store.districtAggs.filter(function (d) {
        const regOk = activeRegion === 'All' || d.region === activeRegion;
        const searchOk = !q || d.districtTitle.toLowerCase().indexOf(q) !== -1 || d.region.toLowerCase().indexOf(q) !== -1;
        return regOk && searchOk;
      });
    }

    function draw() {
      const filtered = getFiltered();
      U.renderTable(stage, columns, filtered, {
        tableClass: 'heatmap-table sec10-index-table',
        defaultSort: sortCol,
        defaultDir: sortDir,
        onSort: function (col, dir) {
          sortCol = col;
          sortDir = dir;
        },
        onRowClick: function (d) {
          if (d && d.district && global.FolioGeo && typeof global.FolioGeo.setBlocksDistrict === 'function') {
            global.FolioGeo.setBlocksDistrict(d.district);
          }
          if (d && global.FolioGPPanel && typeof global.FolioGPPanel.openDistrict === 'function') {
            global.FolioGPPanel.openDistrict(d, store);
          }
        },
        rowTitle: 'Click to see all GPs in this district'
      });
    }

    draw();
    searchInput.addEventListener('input', function () {
      query = searchInput.value;
      draw();
    });
    U.initToggleGroup('sec10-region-toggle', function (btn) {
      activeRegion = btn.getAttribute('data-region');
      draw();
    });
    csvBtn.addEventListener('click', function () {
      const colDef = columns.find(function (c) { return c.key === sortCol; });
      const rows = getFiltered().slice().sort(function (a, b) {
        const va = colDef && colDef.sortValue ? colDef.sortValue(a) : a[sortCol];
        const vb = colDef && colDef.sortValue ? colDef.sortValue(b) : b[sortCol];
        if (typeof va === 'number' && typeof vb === 'number') {
          return sortDir === 'asc' ? va - vb : vb - va;
        }
        return sortDir === 'asc'
          ? String(va).localeCompare(String(vb))
          : String(vb).localeCompare(String(va));
      });
      const headers = [
        'District',
        'Region',
        'GPs',
        'Children 6-15',
        'Children at risk',
        'Risk rate %',
        'Avg hardship',
        'Social rank',
        '% ST share',
        'High-vulnerability GPs',
        'Children at risk in High GPs'
      ];
      const arr = rows.map(function (d) {
        return [
          d.districtTitle,
          d.region,
          d.gps,
          d.children6_15,
          d.childrenAtRisk,
          d.riskRate.toFixed(2),
          d.avgHardship.toFixed(2),
          d.avgSocialRank.toFixed(2),
          d.stSharePct === null ? '' : d.stSharePct.toFixed(2),
          d.top,
          d.topRiskChildren
        ];
      });
      U.downloadCSV('maharashtra_district_index.csv', headers, arr);
    });

    U.renderTable(
      regionalWrap,
      [
        { key: 'region', label: 'Region' },
        { key: 'gps', label: 'GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
        { key: 'children6_15', label: 'Children 6–15', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
        { key: 'childrenAtRisk', label: 'Children at risk', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
        { key: 'riskRate', label: 'Risk rate %', numeric: true, format: function (v) { return U.formatPct(v, 1); } },
        { key: 'top', label: 'High GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } }
      ],
      store.regionAggs,
      { defaultSort: 'childrenAtRisk', defaultDir: 'desc' }
    );
  }

  /* ========================================================================
     SECTION 12 — MGNREGA Work Demand (KPIs + Tier Bars + District Bubble + Table)
     ======================================================================== */
  function renderSection12(store) {
    const mg = store.mgnrega;
    if (!mg) {
      ['sec12-kpis', 'sec12-bars-stage', 'sec12-scatter-stage', 'sec12-table-stage'].forEach(function (id) {
        U.renderSectionError(id, 'MGNREGA dataset unavailable', store.errors.mgnrega || 'MGNREGA_by_GP_Maharashtra.csv failed to load.');
      });
      return;
    }

    // 1. Three big KPIs
    const kpisHost = document.getElementById('sec12-kpis');
    kpisHost.innerHTML = '';
    [
      {
        val: U.formatIndianNumber(mg.matchedCount),
        denom: '/ ' + U.formatIndianNumber(mg.totalRows),
        label: 'GPs matched to MGNREGA',
        sub: ((mg.matchedCount / mg.totalRows) * 100).toFixed(1) + '% coverage (gp_code + district/name)',
        src: 'MGNREGA_by_GP_Maharashtra.csv'
      },
      {
        val: mg.totalPctWork.toFixed(1) + '%',
        label: 'Households given work',
        sub: 'Yearly average 2014–15 to 2024–25; total work households ÷ total SECC 2011 households in GPs with work-share data',
        src: 'MGNREGA_by_GP_Maharashtra.csv'
      },
      {
        val: mg.pooledPersondaysPerHh.toFixed(1),
        label: 'Average workdays per working household',
        sub: 'Per year, only households that got work',
        src: 'MGNREGA_by_GP_Maharashtra.csv'
      }
    ].forEach(function (c) {
      const cell = U.htmlEl('div', 'kpi-cell');
      const valEl = U.htmlEl('div', 'kpi-value', c.val);
      if (c.denom) {
        valEl.appendChild(U.htmlEl('span', 'kpi-denom', c.denom));
      }
      cell.appendChild(valEl);
      cell.appendChild(U.htmlEl('div', 'kpi-label', c.label));
      cell.appendChild(U.htmlEl('div', 'kpi-sub', c.sub));
      cell.appendChild(U.htmlEl('div', 'kpi-src', 'Source: ' + c.src));
      kpisHost.appendChild(cell);
    });

    // 2. Chart 09A — Total household work shares (High / Medium / Low)
    const barsStage = document.getElementById('sec12-bars-stage');
    barsStage.innerHTML = '';
    const W1 = 440;
    const H1 = 310;
    const padL1 = 46;
    const padR1 = 22;
    const padT1 = 44;
    const padB1 = 58;
    const plotW1 = W1 - padL1 - padR1;
    const plotH1 = H1 - padT1 - padB1;
    const yMax1 = Math.max(5, Math.ceil(Math.max.apply(null, mg.tierShares.map(function (t) { return t.totalPctWork; })) / 5) * 5);

    const svg1 = U.svgEl('svg', { viewBox: '0 0 ' + W1 + ' ' + H1, role: 'img', 'aria-label': 'Out of every 100 households, how many got MGNREGA work each year? By vulnerability level, using total household shares.' });

    for (let t = 0; t <= yMax1; t += 5) {
      const y = padT1 + plotH1 - (t / yMax1) * plotH1;
      svg1.appendChild(U.svgEl('line', {
        x1: padL1, y1: y, x2: W1 - padR1, y2: y,
        stroke: t === 0 ? 'var(--ink)' : 'var(--hairline)',
        'stroke-width': t === 0 ? '1.3' : '1',
        'stroke-dasharray': t === 0 ? null : '2,3'
      }));
      svg1.appendChild(U.svgEl('text', {
        x: padL1 - 8, y: y + 4,
        fill: 'var(--muted)', 'font-size': '10.5', 'text-anchor': 'end', class: 'mono'
      }, t + '%'));
    }

    const bw1 = 68;
    const bgap1 = (plotW1 - 3 * bw1) / 4;

    mg.tierShares.forEach(function (tm, idx) {
      const h = (tm.totalPctWork / yMax1) * plotH1;
      const bx = padL1 + bgap1 * (idx + 1) + bw1 * idx;
      const by = padT1 + plotH1 - h;
      const fullLbl = U.tierLabel(tm.tier);
      const shortLbl = U.tierShortLabel(tm.tier);

      const rect = U.svgEl('rect', {
        x: bx, y: by, width: bw1, height: h,
        fill: U.TIER_COLORS[tm.tier]
      });
      U.bindTooltip(rect, function () {
        return {
          title: fullLbl + ' — MGNREGA work demand',
          rows: [
            ['Households given work each year (total share)', tm.totalPctWork.toFixed(1) + '%'],
            ['Calculation', 'Sum of work households ÷ sum of SECC 2011 households × 100'],
            ['Period', 'Yearly average, 2014-15 to 2024-25'],
            ['Included GPs', 'GPs with work-share data'],
            ['Average workdays per household that got work each year', tm.pooledPersondaysPerHh.toFixed(1)],
            ['Full 100 days: out of every 1,000 households', String(Math.round(tm.full100Per1000))],
            ['Matched GPs', U.formatIndianNumber(tm.count)]
          ]
        };
      });
      svg1.appendChild(rect);

      svg1.appendChild(U.svgEl('text', {
        x: bx + bw1 / 2, y: by - 24,
        fill: 'var(--ink)', 'font-size': '14', 'font-weight': '700',
        'text-anchor': 'middle', class: 'mono'
      }, 'about ' + Math.round(tm.totalPctWork)));

      svg1.appendChild(U.svgEl('text', {
        x: bx + bw1 / 2, y: by - 8,
        fill: 'var(--muted)', 'font-size': '11',
        'text-anchor': 'middle', class: 'mono'
      }, tm.totalPctWork.toFixed(1) + '%'));

      svg1.appendChild(U.svgEl('text', {
        x: bx + bw1 / 2, y: padT1 + plotH1 + 15,
        fill: 'var(--ink)', 'font-size': '11.2', 'font-weight': '600', 'text-anchor': 'middle'
      }, shortLbl));

      svg1.appendChild(U.svgEl('text', {
        x: bx + bw1 / 2, y: padT1 + plotH1 + 27,
        fill: 'var(--ink)', 'font-size': '10.2', 'font-weight': '500', 'text-anchor': 'middle'
      }, 'vulnerability'));

      svg1.appendChild(U.svgEl('text', {
        x: bx + bw1 / 2, y: padT1 + plotH1 + 42,
        fill: 'var(--muted)', 'font-size': '9.5', 'text-anchor': 'middle', class: 'mono'
      }, U.formatIndianNumber(tm.count) + ' GPs'));
    });

    barsStage.appendChild(svg1);

    U.renderTable(
      document.getElementById('sec12a-table-wrap'),
      [
        { key: 'tier', label: 'Vulnerability level', render: function (tm) { return U.tierLabel(tm.tier); } },
        { key: 'count', label: 'Matched GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
        { key: 'totalPctWork', label: '% households given work each year (total share; SECC 2011 household count)', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
        { key: 'pooledPersondaysPerHh', label: 'Average workdays per household that got work each year', numeric: true, format: function (v) { return v.toFixed(1); } },
        { key: 'full100Per1000', label: 'Full 100 days: out of every 1,000 households', numeric: true, format: function (v) { return String(Math.round(v)); } }
      ],
      mg.tierShares
    );

    // 3. Chart 09B — District Bubble Chart (x = Risk rate %, y = pooled % HH given work)
    const scatterStage = document.getElementById('sec12-scatter-stage');
    const table12bWrap = document.getElementById('sec12b-table-wrap');
    const caption12b = document.getElementById('sec12b-caption');
    const source12b = document.getElementById('sec12b-source');
    scatterStage.innerHTML = '';

    const districts = mg.districtTable.slice();
    const stateRisk = store.headlineKPIs ? store.headlineKPIs.riskRate : 42.68;
    const stateWorkAvg = mg.totalPctWork;

    const W2 = 640;
    const H2 = 460;
    const padL2 = 50;
    const padR2 = 20;
    const padT2 = 22;
    const padB2 = 46;
    const plotW2 = W2 - padL2 - padR2;
    const plotH2 = H2 - padT2 - padB2;
    const xMin = 34;
    const xMax = 59;
    const yMin = 0;
    const yMax = 72;

    const xScale = function (v) { return padL2 + ((v - xMin) / (xMax - xMin)) * plotW2; };
    const yScale = function (v) { return padT2 + plotH2 - ((v - yMin) / (yMax - yMin)) * plotH2; };
    const xAvg = xScale(stateRisk);
    const yAvg = yScale(stateWorkAvg);

    const svg2 = U.svgEl('svg', { viewBox: '0 0 ' + W2 + ' ' + H2, role: 'img', 'aria-label': 'District Risk rate percentage vs share of households given MGNREGA work, district average per year' });

    // Quadrant backgrounds (bottom-right shaded light coral = Need more work here)
    svg2.appendChild(U.svgEl('rect', {
      x: padL2, y: padT2, width: xAvg - padL2, height: yAvg - padT2,
      fill: 'var(--muted)', 'fill-opacity': '0.04'
    }));
    svg2.appendChild(U.svgEl('rect', {
      x: xAvg, y: padT2, width: (W2 - padR2) - xAvg, height: yAvg - padT2,
      fill: 'var(--muted)', 'fill-opacity': '0.05'
    }));
    svg2.appendChild(U.svgEl('rect', {
      x: padL2, y: yAvg, width: xAvg - padL2, height: (padT2 + plotH2) - yAvg,
      fill: 'var(--muted)', 'fill-opacity': '0.025'
    }));
    svg2.appendChild(U.svgEl('rect', {
      x: xAvg, y: yAvg, width: (W2 - padR2) - xAvg, height: (padT2 + plotH2) - yAvg,
      fill: '#E5553A', 'fill-opacity': '0.14'
    }));

    // Grid lines & ticks
    [0, 15, 30, 45, 60].forEach(function (t) {
      const y = yScale(t);
      svg2.appendChild(U.svgEl('line', {
        x1: padL2, y1: y, x2: W2 - padR2, y2: y,
        stroke: 'var(--hairline)', 'stroke-width': '1', 'stroke-dasharray': '2,3'
      }));
      svg2.appendChild(U.svgEl('text', {
        x: padL2 - 8, y: y + 4, fill: 'var(--muted)', 'font-size': '10.5', 'text-anchor': 'end', class: 'mono'
      }, t + '%'));
    });

    [35, 40, 45, 50, 55].forEach(function (t) {
      const x = xScale(t);
      svg2.appendChild(U.svgEl('line', {
        x1: x, y1: padT2, x2: x, y2: padT2 + plotH2,
        stroke: 'var(--hairline)', 'stroke-width': '1', 'stroke-dasharray': '2,3'
      }));
      svg2.appendChild(U.svgEl('text', {
        x: x, y: padT2 + plotH2 + 18, fill: 'var(--muted)', 'font-size': '10.5', 'text-anchor': 'middle', class: 'mono'
      }, t + '%'));
    });

    // Plot axes
    svg2.appendChild(U.svgEl('line', { x1: padL2, y1: padT2 + plotH2, x2: W2 - padR2, y2: padT2 + plotH2, stroke: 'var(--ink)', 'stroke-width': '1.2' }));
    svg2.appendChild(U.svgEl('line', { x1: padL2, y1: padT2, x2: padL2, y2: padT2 + plotH2, stroke: 'var(--ink)', 'stroke-width': '1.2' }));

    // State average dashed lines
    svg2.appendChild(U.svgEl('line', {
      x1: xAvg, y1: padT2, x2: xAvg, y2: padT2 + plotH2,
      stroke: 'var(--ink)', 'stroke-width': '1.3', 'stroke-dasharray': '5,4', 'stroke-opacity': '0.68'
    }));
    svg2.appendChild(U.svgEl('line', {
      x1: padL2, y1: yAvg, x2: W2 - padR2, y2: yAvg,
      stroke: 'var(--ink)', 'stroke-width': '1.3', 'stroke-dasharray': '5,4', 'stroke-opacity': '0.68'
    }));

    // Box corner labels (non-overlapping with all 34 bubbles and named labels)
    svg2.appendChild(U.svgEl('text', {
      x: padL2 + 8, y: padT2 + 14,
      fill: 'var(--muted)', 'font-size': '10', 'font-weight': '600', 'text-anchor': 'start'
    }, 'Lower risk, high reach'));

    svg2.appendChild(U.svgEl('text', {
      x: W2 - padR2 - 8, y: padT2 + 14,
      fill: 'var(--ink)', 'font-size': '10', 'font-weight': '600', 'text-anchor': 'end'
    }, 'High risk, high MGNREGA reach'));

    svg2.appendChild(U.svgEl('text', {
      x: padL2 + 8, y: yAvg + 18,
      fill: 'var(--muted)', 'font-size': '10', 'font-weight': '600', 'text-anchor': 'start'
    }, 'Lower risk,'));
    svg2.appendChild(U.svgEl('text', {
      x: padL2 + 8, y: yAvg + 31,
      fill: 'var(--muted)', 'font-size': '10', 'font-weight': '600', 'text-anchor': 'start'
    }, 'lower reach'));

    svg2.appendChild(U.svgEl('text', {
      x: W2 - padR2 - 8, y: 406,
      fill: '#E5553A', 'font-size': '10.5', 'font-weight': '700', 'text-anchor': 'end'
    }, 'Need more work here'));

    svg2.appendChild(U.svgEl('text', {
      x: xAvg + 5, y: padT2 + 14,
      fill: 'var(--muted)', 'font-size': '9.5', 'text-anchor': 'start', class: 'mono'
    }, 'Avg risk ' + stateRisk.toFixed(1) + '%'));

    svg2.appendChild(U.svgEl('text', {
      x: W2 - padR2 - 6, y: yAvg - 6,
      fill: 'var(--muted)', 'font-size': '9.5', 'text-anchor': 'end', class: 'mono'
    }, 'Avg work ' + stateWorkAvg.toFixed(1) + '%'));

    // Exact non-overlapping label positions for every district in the bottom-right coral box
    const coralLabelLayout = {
      NASHIK:   { lx: 392, ly: 363, anc: 'start',  leader: false },
      NANDED:   { lx: 312, ly: 363, anc: 'start',  leader: true },
      THANE:    { lx: 316, ly: 398, anc: 'start',  leader: true },
      JALGAON:  { lx: 254, ly: 406, anc: 'start',  leader: true }
    };

    const sortedBubbles = districts.slice().sort(function (a, b) { return b.children6_15 - a.children6_15; });
    const gapLabels = [];

    sortedBubbles.forEach(function (d) {
      const cx = xScale(d.riskRate);
      const cy = yScale(d.workPct);
      const r = 3 + Math.sqrt(d.children6_15 / 750000) * 8;

      const circle = U.svgEl('circle', {
        cx: cx, cy: cy, r: r,
        fill: U.REGION_COLORS[d.region],
        'fill-opacity': d.isGap ? '0.92' : '0.78',
        stroke: d.isGap ? '#E5553A' : 'var(--ink)',
        'stroke-width': d.isGap ? '1.6' : '1'
      });

      U.bindTooltip(circle, function () {
        return {
          title: d.districtTitle + ' (' + d.region + ')',
          rows: [
            ['Risk rate %', d.riskRate.toFixed(1) + '%'],
            ['Households given MGNREGA work each year', d.workPct.toFixed(1) + '%'],
            ['Children 6–15', U.formatIndianNumber(d.children6_15)],
            ['GPs matched', U.formatIndianNumber(d.matchedGPs)],
            ['Average workdays per household that got work each year', d.pooledPersondaysPerHh.toFixed(1)],
            ['Full 100 days: out of every 1,000 households', String(Math.round(d.full100Per1000))],
            ['Box', d.isGap ? 'High risk, low MGNREGA reach (Needs more work)' : (d.riskRate >= stateRisk ? 'High risk, high MGNREGA reach' : (d.workPct >= stateWorkAvg ? 'Lower risk, high reach' : 'Lower risk, lower reach'))]
          ]
        };
      });
      svg2.appendChild(circle);

      if (d.isGap) {
        const lay = coralLabelLayout[d.district];
        gapLabels.push({ d: d, cx: cx, cy: cy, r: r, lay: lay });
      }
    });

    // Draw coral-box district leader lines & labels cleanly on top of bubbles
    gapLabels.forEach(function (item) {
      const lay = item.lay || { lx: item.cx, ly: item.cy - item.r - 4, anc: 'middle', leader: false };
      if (lay.leader) {
        svg2.appendChild(U.svgEl('line', {
          x1: item.cx, y1: item.cy,
          x2: lay.lx, y2: lay.ly - 4,
          stroke: 'var(--ink)', 'stroke-width': '0.9', 'stroke-opacity': '0.55'
        }));
      }
      svg2.appendChild(U.svgEl('text', {
        x: lay.lx, y: lay.ly,
        fill: 'var(--ink)', 'font-size': '10', 'font-weight': '600',
        'text-anchor': lay.anc
      }, item.d.districtTitle));
    });

    svg2.appendChild(U.svgEl('text', {
      x: padL2 + plotW2 / 2, y: H2 - 10,
      fill: 'var(--muted)', 'font-size': '11', 'text-anchor': 'middle'
    }, 'Risk rate % (children at risk ÷ children 6–15)'));

    svg2.appendChild(U.svgEl('text', {
      x: 15, y: padT2 + plotH2 / 2,
      fill: 'var(--muted)', 'font-size': '11', 'text-anchor': 'middle',
      transform: 'rotate(-90 15 ' + (padT2 + plotH2 / 2) + ')'
    }, '% households given MGNREGA work'));

    scatterStage.appendChild(svg2);

    const gapNames = districts
      .filter(function (d) { return d.isGap; })
      .sort(function (a, b) { return b.riskRate - a.riskRate; })
      .map(function (d) { return d.districtTitle; });

    const headline = document.getElementById('sec12-headline');
    if (headline) {
      headline.textContent = gapNames.length + ' high-risk districts have below-average MGNREGA work coverage';
    }
    const gapSummary = document.getElementById('sec12-gap-summary');
    if (gapSummary) {
      const examples = districts.filter(function (d) { return d.isGap; })
        .sort(function (a, b) { return a.workPct - b.workPct; })
        .slice(0, 2)
        .map(function (d) { return d.districtTitle + ' (' + d.workPct.toFixed(1) + '%)'; });
      gapSummary.textContent = gapNames.length + ' high-risk districts have work coverage below the state average of ' +
        stateWorkAvg.toFixed(1) + '%.' + (examples.length ? ' Examples: ' + examples.join(' and ') + '.' : '');
    }

    if (caption12b) {
      caption12b.textContent = 'FIG. 09B — District risk vs households given MGNREGA work each year (district average per year; SECC 2011 household count)';
    }
    if (source12b) {
      source12b.textContent =
        'Source: MGNREGA_by_GP_Maharashtra.csv + SECC_GP_Ranking.csv · n = 34 districts (' + gapNames.length + ' in coral box)';
    }

    U.renderTable(
      table12bWrap,
      [
        { key: 'districtTitle', label: 'District' },
        { key: 'region', label: 'Region' },
        { key: 'riskRate', label: 'Risk rate %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
        { key: 'workPct', label: '% households given work (district average per year)', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
        { key: 'children6_15', label: 'Children 6–15', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
        { key: 'gapLabel', label: 'Gap' }
      ],
      districts.slice().sort(function (a, b) { return b.riskRate - a.riskRate; }),
      { defaultSort: 'riskRate', defaultDir: 'desc' }
    );

    // 4. District MGNREGA Summary Table with Search + Gap Filter + Cell Tinting + Download CSV
    const tableStage = document.getElementById('sec12-table-stage');
    const search12 = document.getElementById('sec12-search');
    const csv12 = document.getElementById('sec12-download-csv');
    const source12c = document.getElementById('sec12c-source');
    const stateDaysAvg = mg.pooledPersondaysPerHh;
    let query12 = '';
    let gapFilter12 = 'all';
    let sort12Col = 'riskRate';
    let sort12Dir = 'desc';

    function formatWorkShare(pct) {
      if (pct === null || isNaN(pct) || pct <= 0) return '0.0%';
      const oneIn = Math.max(1, Math.round(100 / pct));
      return pct.toFixed(1) + '% (1 in ' + oneIn + ')';
    }

    const columns12 = [
      {
        key: 'districtTitle',
        label: 'District',
        render: function (d) {
          const span = U.htmlEl('span', 'district-tag');
          const dot = U.htmlEl('span', 'reg-dot');
          dot.style.background = U.REGION_COLORS[d.region];
          span.appendChild(dot);
          span.appendChild(document.createTextNode(d.districtTitle));
          return span;
        }
      },
      { key: 'region', label: 'Region', format: function (v) { return U.REGION_SHORT[v] || v; } },
      { key: 'riskRate', label: 'Dropout risk %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
      {
        key: 'matchedGPs',
        label: 'GPs',
        numeric: true,
        sortValue: function (d) { return d.matchedGPs; },
        format: function (v, d) { return U.formatIndianNumber(d.matchedGPs) + ' / ' + U.formatIndianNumber(d.totalGPs); }
      },
      {
        key: 'workPct',
        label: 'Households getting work each year (%)',
        numeric: true,
        render: function (d, td) {
          const belowAvg = d.workPct < stateWorkAvg;
          td.classList.add(belowAvg ? 'cell-tint-coral' : 'cell-tint-purple');
          td.title = (belowAvg ? 'Below' : 'Above') + ' state average (' + stateWorkAvg.toFixed(1) + '%)';
          return formatWorkShare(d.workPct);
        }
      },
      {
        key: 'pooledPersondaysPerHh',
        label: 'Average workdays per household that got work each year',
        numeric: true,
        render: function (d, td) {
          const belowAvg = d.pooledPersondaysPerHh < stateDaysAvg;
          td.classList.add(belowAvg ? 'cell-tint-coral' : 'cell-tint-purple');
          td.title = (belowAvg ? 'Below' : 'Above') + ' state average (' + stateDaysAvg.toFixed(1) + ' days per household that got work)';
          return d.pooledPersondaysPerHh.toFixed(1) + ' days';
        }
      },
      { key: 'full100Per1000', label: 'Full 100 days: out of every 1,000 households', numeric: true, format: function (v) { return String(Math.round(v)); } },
      { key: 'topGPs', label: 'High-vulnerability GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
      {
        key: 'isGap',
        label: 'Gap',
        sortValue: function (d) { return d.isGap ? 1 : 0; },
        render: function (d) {
          if (!d.isGap) return U.htmlEl('span', 'muted-note', '—');
          return U.htmlEl('span', 'tier-tag tier-tag-top', 'Needs more work');
        }
      }
    ];

    function getFilteredDist12() {
      const q = query12.trim().toLowerCase();
      const filtered = districts.filter(function (d) {
        if (gapFilter12 === 'gap' && !d.isGap) return false;
        return !q || d.districtTitle.toLowerCase().indexOf(q) !== -1 || d.region.toLowerCase().indexOf(q) !== -1;
      });
      const sortDef = columns12.find(function (c) { return c.key === sort12Col; });
      filtered.sort(function (a, b) {
        const va = sortDef && sortDef.sortValue ? sortDef.sortValue(a) : a[sort12Col];
        const vb = sortDef && sortDef.sortValue ? sortDef.sortValue(b) : b[sort12Col];
        if (typeof va === 'number' && typeof vb === 'number') {
          return sort12Dir === 'asc' ? va - vb : vb - va;
        }
        return sort12Dir === 'asc'
          ? String(va).localeCompare(String(vb))
          : String(vb).localeCompare(String(va));
      });
      return filtered;
    }

    if (source12c) {
      source12c.textContent =
        'Source: MGNREGA_by_GP_Maharashtra.csv + SECC_GP_Ranking.csv · n = 34 districts (27,466 matched GPs) · State avg: ' +
        stateWorkAvg.toFixed(1) + '% HH getting work, ' + stateDaysAvg.toFixed(1) + ' days per household that got work';
    }

    function drawTable12() {
      U.renderTable(
        tableStage,
        columns12,
        getFilteredDist12(),
        {
          tableClass: 'sec12-summary-table',
          defaultSort: sort12Col,
          defaultDir: sort12Dir,
          onSort: function (col, dir) {
            sort12Col = col;
            sort12Dir = dir;
          }
        }
      );
    }

    drawTable12();
    search12.addEventListener('input', function () {
      query12 = search12.value;
      drawTable12();
    });
    U.initToggleGroup('sec12-gap-toggle', function (btn) {
      gapFilter12 = btn.getAttribute('data-gap') || 'all';
      drawTable12();
    });
    csv12.addEventListener('click', function () {
      const rows = getFilteredDist12();
      U.downloadCSV(
        'maharashtra_mgnrega_district_summary.csv',
        [
          'District',
          'Region',
          'Dropout risk %',
          'GPs',
          'Households getting work each year (%)',
          'Average workdays per household that got work each year',
          'Full 100 days: out of every 1,000 households',
          'High-vulnerability GPs',
          'Gap'
        ],
        rows.map(function (d) {
          return [
            d.districtTitle,
            d.region,
            d.riskRate.toFixed(2),
            d.matchedGPs + ' / ' + d.totalGPs,
            formatWorkShare(d.workPct),
            d.pooledPersondaysPerHh.toFixed(2),
            Math.round(d.full100Per1000),
            d.topGPs,
            d.isGap ? 'Needs more work' : ''
          ];
        })
      );
    });
  }

  /* ========================================================================
     SECTION 13 — Cropping Pattern vs Dropout Risk
     ======================================================================== */
  function renderSection13(store) {
    if (!store.crops) {
      ['sec13a-simple-stage', 'sec13-scatter-stage', 'sec13-bars-stage'].forEach(function (id) {
        U.renderSectionError(id, 'Crops dataset unavailable', store.errors.crops || 'Crops_by_District_Maharashtra.csv failed to load.');
      });
      return;
    }

    const crops = store.crops;
    const select = document.getElementById('sec13-crop-select');
    const scatterStage = document.getElementById('sec13-scatter-stage');
    const caption13a = document.getElementById('sec13a-caption');
    const table13aWrap = document.getElementById('sec13a-table-wrap');

    // Fig 10A simple view uses each district's average 2020–23 crop shares.
    const cropGroups = [
      { label: 'Sugarcane', color: U.CROP_SERIES.find(function (s) { return s.key === 'cash'; }).color, districts: [] },
      { label: 'Cotton', color: U.CROP_SERIES.find(function (s) { return s.key === 'fiber'; }).color, districts: [] },
      { label: 'Others', color: 'var(--muted)', districts: [] }
    ];
    crops.forEach(function (d) {
      const groupIndex = d.cash >= 10 ? 0 : (d.fiber >= 20 ? 1 : 2);
      cropGroups[groupIndex].districts.push(d);
    });

    const simpleStage = document.getElementById('sec13a-simple-stage');
    simpleStage.innerHTML = '';
    const simpleW = 580;
    const simpleH = 460;
    const simpleLeft = 16;
    const simpleRight = 24;
    const simplePlotW = simpleW - simpleLeft - simpleRight;
    const groupStats = cropGroups.map(function (g) {
      const sorted = g.districts.slice().sort(function (a, b) { return a.riskRate - b.riskRate; });
      return {
        label: g.label,
        color: g.color,
        count: sorted.length,
        districts: g.districts.slice().sort(function (a, b) { return b.riskRate - a.riskRate; }),
        average: sorted.length ? sorted.reduce(function (sum, d) { return sum + d.riskRate; }, 0) / sorted.length : 0,
        lowest: sorted[0],
        highest: sorted[sorted.length - 1],
        atLeast43: sorted.filter(function (d) { return d.riskRate >= 43; }).length
      };
    });
    const simpleMax = Math.max(60, Math.ceil(Math.max.apply(null, groupStats.map(function (g) { return g.average; })) / 10) * 10);
    const simpleSvg = U.svgEl('svg', {
      viewBox: '0 0 ' + simpleW + ' ' + simpleH,
      role: 'group',
      'aria-label': 'Average district Risk rate % by crop group, with district counts, lowest and highest districts, and counts at 43% or more'
    });
    const groupTooltip = U.htmlEl('div', 'tooltip');
    groupTooltip.id = 'sec13a-group-tooltip';
    groupTooltip.setAttribute('role', 'tooltip');
    groupTooltip.hidden = true;
    groupTooltip.style.pointerEvents = 'auto';
    groupTooltip.style.overflowY = 'auto';
    groupTooltip.style.overflowWrap = 'anywhere';
    let activeGroupBar = null;
    let groupTooltipPinned = false;
    let groupTooltipTimer;

    function positionGroupTooltip() {
      if (groupTooltip.hidden || !activeGroupBar) return;
      const margin = 10;
      groupTooltip.style.maxWidth = Math.max(0, Math.min(280, window.innerWidth - 2 * margin)) + 'px';
      groupTooltip.style.maxHeight = Math.max(0, window.innerHeight - 2 * margin) + 'px';
      const barRect = activeGroupBar.getBoundingClientRect();
      const tipRect = groupTooltip.getBoundingClientRect();
      let left = barRect.right + 14;
      if (left + tipRect.width > window.innerWidth - margin) left = barRect.left - tipRect.width - 14;
      groupTooltip.style.left = Math.max(margin, Math.min(left, window.innerWidth - tipRect.width - margin)) + 'px';
      groupTooltip.style.top = Math.max(margin, Math.min(barRect.top, window.innerHeight - tipRect.height - margin)) + 'px';
    }

    function hideGroupTooltip() {
      clearTimeout(groupTooltipTimer);
      groupTooltip.hidden = true;
      if (activeGroupBar) activeGroupBar.setAttribute('aria-expanded', 'false');
      activeGroupBar = null;
      groupTooltipPinned = false;
    }

    function scheduleGroupTooltipHide() {
      clearTimeout(groupTooltipTimer);
      groupTooltipTimer = setTimeout(function () {
        if (!groupTooltipPinned && document.activeElement !== activeGroupBar) hideGroupTooltip();
      }, 150);
    }

    function showGroupTooltip(bar, g) {
      clearTimeout(groupTooltipTimer);
      if (activeGroupBar && activeGroupBar !== bar) hideGroupTooltip();
      activeGroupBar = bar;
      groupTooltip.innerHTML = '';
      groupTooltip.appendChild(U.htmlEl('strong', '', g.label + ' · ' + g.count + ' districts · Average ' + g.average.toFixed(1) + '%'));
      g.districts.forEach(function (d) {
        const row = U.htmlEl('div', 'tooltip-row');
        const name = U.htmlEl('span', '', d.districtTitle);
        name.style.minWidth = '0';
        const value = U.htmlEl('span', 'mono', d.riskRate.toFixed(1) + '%');
        value.style.flexShrink = '0';
        row.appendChild(name);
        row.appendChild(value);
        groupTooltip.appendChild(row);
      });
      groupTooltip.hidden = false;
      bar.setAttribute('aria-expanded', 'true');
      positionGroupTooltip();
    }

    groupTooltip.addEventListener('mouseenter', function () { clearTimeout(groupTooltipTimer); });
    groupTooltip.addEventListener('mouseleave', scheduleGroupTooltipHide);
    document.addEventListener('pointerdown', function (event) {
      if (activeGroupBar && !activeGroupBar.contains(event.target) && !groupTooltip.contains(event.target)) hideGroupTooltip();
    });
    window.addEventListener('resize', positionGroupTooltip);
    window.addEventListener('scroll', positionGroupTooltip, true);

    groupStats.forEach(function (g, index) {
      const top = 8 + index * 140;
      simpleSvg.appendChild(U.svgEl('text', {
        x: simpleLeft, y: top + 16, fill: 'var(--ink)', 'font-size': '14', 'font-weight': '700'
      }, g.label));
      const bar = U.svgEl('g', {
        tabindex: '0', role: 'button', 'aria-describedby': groupTooltip.id, 'aria-expanded': 'false',
        'aria-label': g.label + ', ' + g.count + ' districts, average Risk rate ' + g.average.toFixed(1) + '%'
      });
      bar.addEventListener('mouseenter', function () { showGroupTooltip(bar, g); });
      bar.addEventListener('mouseleave', scheduleGroupTooltipHide);
      bar.addEventListener('focus', function () { showGroupTooltip(bar, g); });
      bar.addEventListener('blur', scheduleGroupTooltipHide);
      bar.addEventListener('click', function () {
        showGroupTooltip(bar, g);
        groupTooltipPinned = true;
      });
      bar.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' || event.key === 'Tab') hideGroupTooltip();
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          showGroupTooltip(bar, g);
          groupTooltipPinned = true;
        }
      });
      bar.appendChild(U.svgEl('rect', {
        x: simpleLeft, y: top + 24, width: g.average / simpleMax * simplePlotW, height: 104,
        fill: g.color, 'fill-opacity': '0.25'
      }));
      const districtValue = function (d) { return d ? d.districtTitle + ' ' + d.riskRate.toFixed(1) + '%' : '—'; };
      [
        g.count + ' districts · Average ' + g.average.toFixed(1) + '%',
        'Lowest: ' + districtValue(g.lowest),
        'Highest: ' + districtValue(g.highest),
        'At 43% or more: ' + g.atLeast43 + ' of ' + g.count + ' districts'
      ].forEach(function (line, lineIndex) {
        bar.appendChild(U.svgEl('text', {
          x: simpleLeft + 10, y: top + 44 + lineIndex * 22,
          fill: 'var(--ink)', 'font-size': lineIndex === 0 ? '13' : '12',
          'font-weight': lineIndex === 0 ? '700' : '400'
        }, line));
      });
      simpleSvg.appendChild(bar);
    });
    simpleSvg.appendChild(U.svgEl('line', {
      x1: simpleLeft, y1: 428, x2: simpleW - simpleRight, y2: 428,
      stroke: 'var(--ink)', 'stroke-width': '1'
    }));
    for (let tick = 0; tick <= simpleMax; tick += 10) {
      simpleSvg.appendChild(U.svgEl('text', {
        x: simpleLeft + tick / simpleMax * simplePlotW, y: 442,
        fill: 'var(--muted)', 'font-size': '10', 'text-anchor': 'middle', class: 'mono'
      }, tick + '%'));
    }
    simpleSvg.appendChild(U.svgEl('text', {
      x: simpleLeft + simplePlotW / 2, y: 458,
      fill: 'var(--muted)', 'font-size': '11', 'text-anchor': 'middle'
    }, 'Average Risk rate % (simple mean of districts)'));
    simpleStage.appendChild(simpleSvg);
    simpleStage.appendChild(groupTooltip);

    const simpleView = document.getElementById('sec13a-simple-view');
    const detailedView = document.getElementById('sec13a-detailed-view');
    U.initToggleGroup('sec13a-view-toggle', function (btn) {
      hideGroupTooltip();
      const isSimple = btn.getAttribute('data-view') === 'simple';
      simpleView.hidden = !isSimple;
      detailedView.hidden = isSimple;
      document.querySelectorAll('#sec13a-view-toggle .toggle-btn').forEach(function (button) {
        button.setAttribute('aria-pressed', String(button === btn));
      });
    });

    function drawScatter(cropKey) {
      const series = U.CROP_SERIES.find(function (s) { return s.key === cropKey; }) || U.CROP_SERIES[3];
      const xs = crops.map(function (d) { return d[cropKey]; });
      const ys = crops.map(function (d) { return d.riskRate; });
      const rho = U.spearmanRho(xs, ys);
      const reg = U.linearRegression(xs, ys);

      const absRho = Math.abs(rho);
      const band = absRho < 0.2 ? 'very weak' : (absRho < 0.4 ? 'weak' : (absRho <= 0.6 ? 'moderate' : 'strong'));
      const linkDesc = rho < 0 ? band + ' opposite link' : band + ' link';

      caption13a.textContent =
        'FIG. 10A — ' + series.label + ' vs Risk rate % (ρ = ' + rho.toFixed(2) + '; ' + linkDesc + '; 0 = none, 1 = perfect)';

      const W = 580;
      const H = 410;
      const padL = 48;
      const padR = 24;
      const padT = 30;
      const padB = 46;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;

      const rawXMax = Math.max.apply(null, xs);
      const xMax = rawXMax < 1 ? 0.5 : Math.ceil(rawXMax / 10) * 10 + 5;
      const yMin = 34;
      const yMax = 59;

      const xScale = function (v) { return padL + (v / xMax) * plotW; };
      const yScale = function (v) { return padT + plotH - ((v - yMin) / (yMax - yMin)) * plotH; };

      scatterStage.innerHTML = '';
      const svg = U.svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': series.label + ' share vs Risk rate % scatter plot' });

      [35, 40, 45, 50, 55].forEach(function (t) {
        const y = yScale(t);
        svg.appendChild(U.svgEl('line', {
          x1: padL, y1: y, x2: W - padR, y2: y,
          stroke: 'var(--hairline)', 'stroke-width': '1', 'stroke-dasharray': '2,3'
        }));
        svg.appendChild(U.svgEl('text', {
          x: padL - 8, y: y + 4, fill: 'var(--muted)', 'font-size': '10.5', 'text-anchor': 'end', class: 'mono'
        }, t + '%'));
      });

      for (let i = 0; i <= 4; i++) {
        const t = (xMax * i) / 4;
        const x = xScale(t);
        svg.appendChild(U.svgEl('line', {
          x1: x, y1: padT, x2: x, y2: padT + plotH,
          stroke: 'var(--hairline)', 'stroke-width': '1', 'stroke-dasharray': '2,3'
        }));
        svg.appendChild(U.svgEl('text', {
          x: x, y: padT + plotH + 18, fill: 'var(--muted)', 'font-size': '10.5', 'text-anchor': 'middle', class: 'mono'
        }, (rawXMax < 1 ? t.toFixed(2) : Math.round(t)) + '%'));
      }

      svg.appendChild(U.svgEl('line', { x1: padL, y1: padT + plotH, x2: W - padR, y2: padT + plotH, stroke: 'var(--ink)', 'stroke-width': '1.2' }));
      svg.appendChild(U.svgEl('line', { x1: padL, y1: padT, x2: padL, y2: padT + plotH, stroke: 'var(--ink)', 'stroke-width': '1.2' }));

      // Trend line
      const yStart = Math.max(yMin, Math.min(yMax, reg.intercept));
      const xEnd = rawXMax > 0 ? rawXMax : xMax;
      const yEnd = Math.max(yMin, Math.min(yMax, reg.slope * xEnd + reg.intercept));
      svg.appendChild(U.svgEl('line', {
        x1: xScale(0), y1: yScale(yStart),
        x2: xScale(xEnd), y2: yScale(yEnd),
        stroke: 'var(--ink)', 'stroke-width': '1.8', 'stroke-dasharray': '6,4'
      }));

      // Spearman badge
      svg.appendChild(U.svgEl('text', {
        x: W - padR - 4, y: padT + 14,
        fill: 'var(--ink)', 'font-size': '11.5', 'font-weight': '700', 'text-anchor': 'end', class: 'mono'
      }, 'ρ = ' + rho.toFixed(2) + ' (' + linkDesc + ')'));

      // Label top-x, top-y, bottom-y districts cleanly + keep all 34 interactive
      const byX = crops.slice().sort(function (a, b) { return b[cropKey] - a[cropKey]; }).slice(0, 5).map(function (d) { return d.district; });
      const byYHi = crops.slice().sort(function (a, b) { return b.riskRate - a.riskRate; }).slice(0, 5).map(function (d) { return d.district; });
      const byYLo = crops.slice().sort(function (a, b) { return a.riskRate - b.riskRate; }).slice(0, 4).map(function (d) { return d.district; });
      const labelSet = new Set(byX.concat(byYHi).concat(byYLo));

      const placedLabels = [];
      crops.forEach(function (d) {
        const cx = xScale(d[cropKey]);
        const cy = yScale(d.riskRate);

        const c = U.svgEl('circle', {
          cx: cx, cy: cy, r: 5.5,
          fill: U.REGION_COLORS[d.region],
          'fill-opacity': '0.85',
          stroke: 'var(--ink)',
          'stroke-width': '1'
        });
        U.bindTooltip(c, function () {
          return {
            title: d.districtTitle + ' (' + d.region + ')',
            rows: [
              [series.label, d[cropKey].toFixed(1) + '%'],
              ['Risk rate %', d.riskRate.toFixed(1) + '%'],
              ['Total crop area (ha)', U.formatIndianNumber(Math.round(d.totalCropAreaHa))]
            ]
          };
        });
        svg.appendChild(c);

        if (labelSet.has(d.district)) {
          const anchor = cx > W - 110 ? 'end' : 'start';
          const dx = anchor === 'end' ? -8 : 8;
          let ly = cy + 3;
          for (let attempt = 0; attempt < 5; attempt++) {
            const clash = placedLabels.some(function (p) {
              return Math.abs(p.x - (cx + dx)) < 68 && Math.abs(p.y - ly) < 12;
            });
            if (!clash) break;
            ly += (attempt % 2 === 0 ? 12 : -14);
          }
          placedLabels.push({ x: cx + dx, y: ly });
          svg.appendChild(U.svgEl('text', {
            x: cx + dx, y: ly,
            fill: 'var(--ink)', 'font-size': '10', 'font-weight': '600', 'text-anchor': anchor
          }, d.districtTitle));
        }
      });

      svg.appendChild(U.svgEl('text', {
        x: padL + plotW / 2, y: H - 8,
        fill: 'var(--muted)', 'font-size': '11', 'text-anchor': 'middle'
      }, series.label + ' (% of total cropped area)'));

      svg.appendChild(U.svgEl('text', {
        x: 14, y: padT + plotH / 2,
        fill: 'var(--muted)', 'font-size': '11', 'text-anchor': 'middle',
        transform: 'rotate(-90 14 ' + (padT + plotH / 2) + ')'
      }, 'Risk rate %'));

      scatterStage.appendChild(svg);

      U.renderTable(
        table13aWrap,
        [
          { key: 'districtTitle', label: 'District' },
          { key: 'region', label: 'Region' },
          { key: cropKey, label: series.label, numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
          { key: 'riskRate', label: 'Risk rate %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
          { key: 'totalCropAreaHa', label: 'Crop area (ha)', numeric: true, format: function (v) { return U.formatIndianNumber(Math.round(v)); } }
        ],
        crops,
        { defaultSort: cropKey, defaultDir: 'desc' }
      );
    }

    drawScatter(select.value);
    select.addEventListener('change', function () {
      drawScatter(select.value);
    });

    // Chart 13B — Stacked horizontal bars of crop-area mix sorted by Risk rate %
    const legendHost = document.getElementById('sec13-mix-legend');
    legendHost.innerHTML = '';
    U.CROP_SERIES.forEach(function (s) {
      const span = document.createElement('span');
      const sw = U.htmlEl('i', 'swatch');
      sw.style.background = s.color;
      span.appendChild(sw);
      span.appendChild(document.createTextNode(s.label));
      legendHost.appendChild(span);
    });

    const barsStage = document.getElementById('sec13-bars-stage');
    const sortedCrops = crops.slice().sort(function (a, b) { return b.riskRate - a.riskRate; });
    const W2 = 580;
    const rowH = 19;
    const padL2 = 122;
    const padR2 = 54;
    const padT2 = 8;
    const H2 = padT2 + sortedCrops.length * rowH + 14;
    const barMaxW2 = W2 - padL2 - padR2;

    barsStage.innerHTML = '';
    const svg2 = U.svgEl('svg', { viewBox: '0 0 ' + W2 + ' ' + H2, role: 'img', 'aria-label': 'District crop-area mix sorted by Risk rate %' });

    sortedCrops.forEach(function (d, idx) {
      const y = padT2 + idx * rowH;
      svg2.appendChild(U.svgEl('text', {
        x: padL2 - 8, y: y + 12,
        fill: 'var(--ink)', 'font-size': '10.5', 'font-weight': '500', 'text-anchor': 'end'
      }, d.districtTitle));

      let curX = padL2;
      U.CROP_SERIES.forEach(function (s) {
        const val = d[s.key];
        const w = (val / 100) * barMaxW2;
        if (w <= 0) return;
        const rect = U.svgEl('rect', {
          x: curX, y: y + 2, width: w, height: 13, fill: s.color
        });
        U.bindTooltip(rect, function () {
          return {
            title: d.districtTitle + ' — ' + s.label,
            rows: [
              ['Share of crop area', val.toFixed(1) + '%'],
              ['Risk rate %', d.riskRate.toFixed(1) + '%'],
              ['Cereals / Pulses / Oilseeds', d.cereals.toFixed(0) + '% / ' + d.pulses.toFixed(0) + '% / ' + d.oilseeds.toFixed(0) + '%'],
              ['Sugarcane / Cotton (fibre)', d.cash.toFixed(0) + '% / ' + d.fiber.toFixed(0) + '%']
            ]
          };
        });
        svg2.appendChild(rect);
        curX += w;
      });

      svg2.appendChild(U.svgEl('text', {
        x: padL2 + barMaxW2 + 6, y: y + 12,
        fill: 'var(--muted)', 'font-size': '10', class: 'mono'
      }, d.riskRate.toFixed(1) + '%'));
    });

    barsStage.appendChild(svg2);

    U.renderTable(
      document.getElementById('sec13b-table-wrap'),
      [
        { key: 'districtTitle', label: 'District' },
        { key: 'riskRate', label: 'Risk rate %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
        { key: 'cereals', label: 'Cereals %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
        { key: 'pulses', label: 'Pulses %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
        { key: 'oilseeds', label: 'Oilseeds %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
        { key: 'cash', label: 'Sugarcane %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
        { key: 'fiber', label: 'Cotton (fibre) %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } }
      ],
      sortedCrops,
      { defaultSort: 'riskRate', defaultDir: 'desc' }
    );
  }

  /* ========================================================================
     SECTION 16 — Method and Sources (SECC_Method.csv + SECC_Weights.csv)
     ======================================================================== */
  function renderSection16(store) {
    const tableWrap = document.getElementById('sec16-table-wrap');
    const weightsList = document.getElementById('sec16-weights-list');
    const checksNote = document.getElementById('sec16-checks-note');

    if (checksNote && store.distributions && store.distributions.length > 0) {
      const d = store.distributions[0];
      checksNote.innerHTML = '';
      checksNote.appendChild(U.htmlEl('strong', '', 'Checks:'));
      checksNote.appendChild(
        document.createTextNode(' High / Medium / Low = 20 / 60 / 20% of GPs within every district. For most GPs, Likely dropout % falls between ')
      );
      checksNote.appendChild(U.htmlEl('code', '', d.q1.toFixed(1) + '%'));
      checksNote.appendChild(document.createTextNode(' and '));
      checksNote.appendChild(U.htmlEl('code', '', d.q3.toFixed(1) + '%'));
      checksNote.appendChild(document.createTextNode(' (middle value '));
      checksNote.appendChild(U.htmlEl('code', '', d.median.toFixed(1) + '%'));
      checksNote.appendChild(document.createTextNode(').'));
    }

    if (store.weightRows && store.weightRows.length > 0) {
      const weightItems = store.weightRows.filter(function (r) {
        return r['Item'] && r['Item'].indexOf('W ') === 0;
      });
      if (weightItems.length > 0) {
        weightsList.innerHTML = '';
        weightItems.forEach(function (w) {
          const li = document.createElement('li');
          li.textContent = w['Item'].replace(/^W\s+/, '') + ' (weight ' + Number(w['Value']) + ') — ' + w['Explanation'];
          weightsList.appendChild(li);
        });
      }

      const cleanWeightRows = store.weightRows.filter(function (r) {
        return r['Item'] && r['Item'] !== 'Village variables stats';
      });
      U.renderTable(
        tableWrap,
        [
          { key: 'Item', label: 'Parameter / Indicator' },
          { key: 'Value', label: 'Value / Mean', numeric: true },
          { key: 'Explanation', label: 'Explanation / Std dev' },
          { key: 'Calculation', label: 'Formula / Notes' }
        ],
        cleanWeightRows
      );
    } else {
      U.renderSectionError(tableWrap, 'SECC_Weights.csv unavailable', store.errors.weights || 'Could not load methodology table.');
    }
  }

  global.FolioDeep = {
    render: renderDeepSections
  };
})(window);

