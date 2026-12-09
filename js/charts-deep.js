(function (global) {
  'use strict';

  const U = global.FolioUtils;

  function renderDeepSections(store) {
    if (store.districtAggs && store.rankedGPs) {
      renderSection08(store);
      renderSection09(store);
      renderSection10(store);
    } else {
      ['sec08-stage', 'sec09-stage', 'sec10-stage'].forEach(function (id) {
        U.renderSectionError(id, 'District data unavailable', store.errors.ranking || 'SECC_GP_Ranking.csv failed to load.');
      });
    }

    renderSection11(store);
    renderSection12(store);
    renderSection13(store);
  }

  /* ========================================================================
     SECTION 08 — District × Driver Heatmap (Single Purple Scale)
     ======================================================================== */
  function renderSection08(store) {
    const stage = document.getElementById('sec08-stage');
    const tableWrap = document.getElementById('sec08-table-wrap');
    let activeRegion = 'All';
    let sortCol = 'avgDropout';
    let sortDir = 'desc';

    const cols = [
      { key: 'districtTitle', label: 'District', numeric: false },
      { key: 'region', label: 'Region', numeric: false },
      { key: 'avgDropout', label: 'Likely dropout %', numeric: true, min: 35, max: 56, fmt: function (v) { return v.toFixed(1) + '%'; } },
      { key: 'avgHardship', label: 'Hardship score', numeric: true, min: 0, max: 100, fmt: function (v) { return v.toFixed(1); } },
      { key: 'avgSocialRank', label: 'Social rank', numeric: true, min: 0, max: 100, fmt: function (v) { return v.toFixed(1); } },
      { key: 'pctTop', label: '% Top-priority GPs', numeric: true, min: 0, max: 100, fmt: function (v) { return v.toFixed(1) + '%'; } },
      {
        key: 'stSharePct',
        label: '% ST share',
        numeric: true,
        min: 0,
        max: 80,
        fmt: function (v) { return v === null ? 'N/A' : v.toFixed(1) + '%'; }
      }
    ];

    function purpleColor(val, min, max) {
      if (val === null || val === undefined || Number.isNaN(val)) {
        return { bg: 'transparent', fg: 'var(--muted)' };
      }
      const t = Math.max(0.04, Math.min(1, (val - min) / (max - min)));
      const alpha = (0.06 + t * 0.86).toFixed(3);
      return {
        bg: 'rgba(91, 75, 224, ' + alpha + ')',
        fg: t > 0.52 ? '#FFFFFF' : 'var(--ink)'
      };
    }

    function draw() {
      const rows = store.districtAggs.filter(function (d) {
        return activeRegion === 'All' || d.region === activeRegion;
      });
      rows.sort(function (a, b) {
        const va = a[sortCol];
        const vb = b[sortCol];
        if (va === null) return 1;
        if (vb === null) return -1;
        if (typeof va === 'number' && typeof vb === 'number') {
          return sortDir === 'asc' ? va - vb : vb - va;
        }
        return sortDir === 'asc'
          ? String(va).localeCompare(String(vb))
          : String(vb).localeCompare(String(va));
      });

      stage.innerHTML = '';
      const table = U.htmlEl('table', 'folio-table heatmap-table');
      const thead = document.createElement('thead');
      const trH = document.createElement('tr');

      cols.forEach(function (c) {
        const th = U.htmlEl('th', (c.numeric ? 'num-col ' : '') + 'is-sortable');
        th.textContent = c.label;
        const ind = U.htmlEl('span', 'sort-ind', sortCol === c.key ? (sortDir === 'asc' ? '▲' : '▼') : '↕');
        th.appendChild(ind);
        th.addEventListener('click', function () {
          if (sortCol === c.key) {
            sortDir = sortDir === 'asc' ? 'desc' : 'asc';
          } else {
            sortCol = c.key;
            sortDir = c.numeric ? 'desc' : 'asc';
          }
          draw();
        });
        trH.appendChild(th);
      });
      thead.appendChild(trH);
      table.appendChild(thead);

      const tbody = document.createElement('tbody');
      rows.forEach(function (d) {
        const tr = document.createElement('tr');

        // District cell
        const tdDist = document.createElement('td');
        const tag = U.htmlEl('span', 'district-tag');
        const dot = U.htmlEl('span', 'reg-dot');
        dot.style.background = U.REGION_COLORS[d.region];
        tag.appendChild(dot);
        tag.appendChild(document.createTextNode(d.districtTitle));
        tdDist.appendChild(tag);
        tr.appendChild(tdDist);

        // Region cell
        const tdReg = U.htmlEl('td', '', U.REGION_SHORT[d.region] || d.region);
        tdReg.style.color = 'var(--muted)';
        tr.appendChild(tdReg);

        // 5 heatmap numeric driver cells
        cols.slice(2).forEach(function (c) {
          const val = d[c.key];
          const td = U.htmlEl('td', 'heat-cell', c.fmt(val));
          const shade = purpleColor(val, c.min, c.max);
          td.style.backgroundColor = shade.bg;
          td.style.color = shade.fg;
          U.bindTooltip(td, function () {
            return {
              title: d.districtTitle + ' (' + d.region + ')',
              rows: [
                [c.label, c.fmt(val)],
                ['Ranked GPs', U.formatIndianNumber(d.gps)],
                ['Children at risk', U.formatIndianNumber(d.childrenAtRisk) + ' (' + d.riskRate.toFixed(1) + '%)'],
                ['ST share (pop-wtd)', d.stSharePct !== null ? d.stSharePct.toFixed(1) + '%' : 'SECC_Calc_GP unavailable']
              ]
            };
          });
          tr.appendChild(td);
        });

        tbody.appendChild(tr);
      });

      table.appendChild(tbody);
      stage.appendChild(table);
    }

    draw();

    U.initToggleGroup('sec08-region-toggle', function (btn) {
      activeRegion = btn.getAttribute('data-region');
      draw();
    });

    U.renderTable(
      tableWrap,
      [
        { key: 'districtTitle', label: 'District' },
        { key: 'region', label: 'Region' },
        { key: 'avgDropout', label: 'Likely dropout %', numeric: true, format: function (v) { return v.toFixed(2) + '%'; } },
        { key: 'avgHardship', label: 'Hardship score', numeric: true, format: function (v) { return v.toFixed(2); } },
        { key: 'avgSocialRank', label: 'Social rank', numeric: true, format: function (v) { return v.toFixed(2); } },
        { key: 'pctTop', label: '% Top GPs', numeric: true, format: function (v) { return v.toFixed(2) + '%'; } },
        { key: 'stSharePct', label: '% ST share', numeric: true, format: function (v) { return v === null ? 'N/A' : v.toFixed(2) + '%'; } }
      ],
      store.districtAggs,
      { defaultSort: 'avgDropout', defaultDir: 'desc' }
    );
  }

  /* ========================================================================
     SECTION 09 — Correlating Vulnerability with Dropout (34-District Scatter)
     ======================================================================== */
  function renderSection09(store) {
    const stage = document.getElementById('sec09-stage');
    const statsHost = document.getElementById('sec09-stats');
    const tableWrap = document.getElementById('sec09-table-wrap');
    const districts = store.districtAggs;
    const reg = store.districtRegression;

    statsHost.innerHTML = '';
    const card1 = U.htmlEl('div', 'stat-card');
    card1.appendChild(U.htmlEl('div', 'stat-card-val', '+' + reg.slope.toFixed(3) + '%'));
    card1.appendChild(U.htmlEl('div', 'stat-card-label', 'Slope per unit Hardship score (pp)'));
    const card2 = U.htmlEl('div', 'stat-card');
    card2.appendChild(U.htmlEl('div', 'stat-card-val', reg.r2.toFixed(3)));
    card2.appendChild(U.htmlEl('div', 'stat-card-label', 'R² (' + (reg.r2 * 100).toFixed(1) + '% district variance)'));
    statsHost.appendChild(card1);
    statsHost.appendChild(card2);

    const W = 640;
    const H = 400;
    const padL = 52;
    const padR = 26;
    const padT = 24;
    const padB = 46;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const xMin = 15, xMax = 95;
    const yMin = 34, yMax = 59;
    const xScale = function (v) { return padL + ((v - xMin) / (xMax - xMin)) * plotW; };
    const yScale = function (v) { return padT + plotH - ((v - yMin) / (yMax - yMin)) * plotH; };
    const maxCh = Math.max.apply(null, districts.map(function (d) { return d.children6_15; }));
    const rScale = function (ch) { return 4.5 + Math.sqrt(ch / maxCh) * 13.5; };

    stage.innerHTML = '';
    const svg = U.svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'District scatter plot of Hardship score vs Risk rate %' });

    // Gridlines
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

    // OLS Regression line
    const x1 = 18;
    const x2 = 91;
    svg.appendChild(U.svgEl('line', {
      x1: xScale(x1), y1: yScale(reg.slope * x1 + reg.intercept),
      x2: xScale(x2), y2: yScale(reg.slope * x2 + reg.intercept),
      stroke: 'var(--ink)', 'stroke-width': '1.8', 'stroke-dasharray': '6,4'
    }));

    svg.appendChild(U.svgEl('text', {
      x: W - padR - 4, y: padT + 14,
      fill: 'var(--ink)', 'font-size': '11.5', 'font-weight': '600', 'text-anchor': 'end', class: 'mono'
    }, 'R² = ' + reg.r2.toFixed(3) + ' · y = ' + reg.slope.toFixed(2) + 'x + ' + reg.intercept.toFixed(1)));

    const labeledDistricts = new Set([
      'NANDURBAR', 'PALGHAR', 'GADCHIROLI', 'NASHIK', 'DHULE',
      'THANE', 'YAVATMAL', 'KOLHAPUR', 'PUNE', 'SATARA', 'SINDHUDURG', 'SANGLI'
    ]);

    // Draw largest bubbles first so smaller bubbles remain hoverable
    districts.slice().sort(function (a, b) { return b.children6_15 - a.children6_15; }).forEach(function (d) {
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
            ['Avg Hardship score', d.avgHardship.toFixed(1)],
            ['Risk rate %', d.riskRate.toFixed(1) + '%'],
            ['Children 6–15', U.formatIndianNumber(d.children6_15)],
            ['Children at risk', U.formatIndianNumber(d.childrenAtRisk)],
            ['Ranked GPs', U.formatIndianNumber(d.gps)]
          ]
        };
      });
      svg.appendChild(circle);

      if (labeledDistricts.has(d.district)) {
        const dx = d.district === 'NANDURBAR' || d.district === 'PALGHAR' ? -r - 4 : r + 4;
        const anchor = d.district === 'NANDURBAR' || d.district === 'PALGHAR' ? 'end' : 'start';
        const dy = d.district === 'SATARA' ? 12 : (d.district === 'SANGLI' ? -8 : 4);
        svg.appendChild(U.svgEl('text', {
          x: cx + dx, y: cy + dy,
          fill: 'var(--ink)', 'font-size': '10.5', 'font-weight': '600', 'text-anchor': anchor
        }, d.districtTitle));
      }
    });

    svg.appendChild(U.svgEl('text', {
      x: padL + plotW / 2, y: H - 8,
      fill: 'var(--muted)', 'font-size': '11', 'text-anchor': 'middle'
    }, 'District average Hardship score (0–100)'));
    svg.appendChild(U.svgEl('text', {
      x: 14, y: padT + plotH / 2,
      fill: 'var(--muted)', 'font-size': '11', 'text-anchor': 'middle',
      transform: 'rotate(-90 14 ' + (padT + plotH / 2) + ')'
    }, 'Risk rate % (Children at risk ÷ Children 6–15)'));

    stage.appendChild(svg);

    U.renderTable(
      tableWrap,
      [
        { key: 'districtTitle', label: 'District' },
        { key: 'region', label: 'Region' },
        { key: 'avgHardship', label: 'Avg Hardship', numeric: true, format: function (v) { return v.toFixed(2); } },
        { key: 'riskRate', label: 'Risk rate %', numeric: true, format: function (v) { return U.formatPct(v, 1); } },
        { key: 'children6_15', label: 'Children 6–15', numeric: true, format: function (v) { return U.formatIndianNumber(v); } }
      ],
      districts,
      { defaultSort: 'riskRate', defaultDir: 'desc' }
    );
  }

  /* ========================================================================
     SECTION 10 — District Index Table (Search + Region + Mini Bars + CSV)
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
        render: function (d) {
          const wrap = U.htmlEl('span', 'mini-bar-cell');
          const track = U.htmlEl('span', 'mini-bar-track');
          const fill = U.htmlEl('span', 'mini-bar-fill');
          fill.style.width = Math.min(100, (d.riskRate / 60) * 100).toFixed(1) + '%';
          fill.style.background = U.REGION_COLORS[d.region];
          track.appendChild(fill);
          const txt = U.htmlEl('span', 'mono', d.riskRate.toFixed(1) + '%');
          wrap.appendChild(track);
          wrap.appendChild(txt);
          return wrap;
        }
      },
      { key: 'top', label: 'Top-priority GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
      { key: 'topRiskChildren', label: 'At risk in Top GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
      { key: 'avgHardship', label: 'Avg hardship', numeric: true, format: function (v) { return v.toFixed(1); } }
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
        defaultSort: sortCol,
        defaultDir: sortDir,
        onRowClick: function (d) {
          if (d && d.leadGP && global.FolioGPPanel) {
            global.FolioGPPanel.open(d.leadGP, store, d.districtTitle + ' · #1 PRIORITY GP');
          }
        },
        rowTitle: 'Click to inspect this district\'s #1 priority GP'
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
      const rows = getFiltered();
      const headers = ['District', 'Region', 'GPs', 'Children 6-15', 'Children at risk', 'Risk rate %', 'Top-priority GPs', 'Children at risk in Top GPs', 'Avg hardship'];
      const arr = rows.map(function (d) {
        return [d.districtTitle, d.region, d.gps, d.children6_15, d.childrenAtRisk, d.riskRate.toFixed(2), d.top, d.topRiskChildren, d.avgHardship.toFixed(2)];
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
        { key: 'top', label: 'Top GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } }
      ],
      store.regionAggs,
      { defaultSort: 'childrenAtRisk', defaultDir: 'desc' }
    );
  }

  /* ========================================================================
     SECTION 11 — MGNREGA Work Demand (KPIs + Bars + 27k Canvas Scatter + Table)
     ======================================================================== */
  function renderSection11(store) {
    const mg = store.mgnrega;
    if (!mg) {
      ['sec11-kpis', 'sec11-bars-stage', 'sec11-scatter-stage', 'sec11-table-stage'].forEach(function (id) {
        U.renderSectionError(id, 'MGNREGA dataset unavailable', store.errors.mgnrega || 'MGNREGA_by_GP_Maharashtra.csv failed to load.');
      });
      return;
    }

    // 1. Three big KPIs
    const kpisHost = document.getElementById('sec11-kpis');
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
        val: mg.medianPctWork.toFixed(1) + '%',
        label: 'Median households given work',
        sub: 'Yearly average 2014–15 to 2024–25 across matched GPs',
        src: 'MGNREGA_by_GP_Maharashtra.csv'
      },
      {
        val: mg.medianPersondays.toFixed(1),
        label: 'Median workdays per household',
        sub: 'Persondays per SECC household per year',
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

    // 2. Chart 11A — 3 small-multiple panels for median pctWork, persondays, hh100days
    const barsStage = document.getElementById('sec11-bars-stage');
    barsStage.innerHTML = '';
    const W = 540;
    const H = 290;
    const svg = U.svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Median MGNREGA metrics by priority tier' });

    const metrics = [
      { key: 'medPctWork', title: '% HH given work', max: 18, suffix: '%', dec: 1 },
      { key: 'medPersondays', title: 'Persondays / HH', max: 6, suffix: '', dec: 1 },
      { key: 'medHh100', title: '100-day HHs', max: 3.5, suffix: '', dec: 1 }
    ];

    const panelW = 156;
    const panelGap = 24;
    const padT = 34;
    const plotH = 196;

    metrics.forEach(function (m, mIdx) {
      const ox = 16 + mIdx * (panelW + panelGap);
      svg.appendChild(U.svgEl('text', {
        x: ox + panelW / 2, y: 18,
        fill: 'var(--ink)', 'font-size': '12', 'font-weight': '600', 'text-anchor': 'middle'
      }, m.title));

      svg.appendChild(U.svgEl('line', {
        x1: ox, y1: padT + plotH, x2: ox + panelW, y2: padT + plotH,
        stroke: 'var(--ink)', 'stroke-width': '1.2'
      }));

      const bw = 36;
      const bgap = 14;
      const startX = ox + (panelW - (3 * bw + 2 * bgap)) / 2;

      mg.tierMedians.forEach(function (tm, tIdx) {
        const val = tm[m.key];
        const h = (val / m.max) * plotH;
        const bx = startX + tIdx * (bw + bgap);
        const by = padT + plotH - h;
        const shortTier = tm.tier === 'Top priority' ? 'Top' : (tm.tier === 'Middle' ? 'Mid' : 'Low');

        const rect = U.svgEl('rect', {
          x: bx, y: by, width: bw, height: h,
          fill: U.TIER_COLORS[tm.tier]
        });
        U.bindTooltip(rect, function () {
          return {
            title: tm.tier + ' — ' + m.title,
            rows: [
              ['Median', val.toFixed(m.dec) + m.suffix],
              ['Matched GPs', U.formatIndianNumber(tm.count)]
            ]
          };
        });
        svg.appendChild(rect);

        svg.appendChild(U.svgEl('text', {
          x: bx + bw / 2, y: by - 6,
          fill: 'var(--ink)', 'font-size': '11', 'font-weight': '600',
          'text-anchor': 'middle', class: 'mono'
        }, val.toFixed(m.dec) + m.suffix));

        svg.appendChild(U.svgEl('text', {
          x: bx + bw / 2, y: padT + plotH + 16,
          fill: 'var(--muted)', 'font-size': '10.5', 'text-anchor': 'middle'
        }, shortTier));
      });
    });

    barsStage.appendChild(svg);

    U.renderTable(
      document.getElementById('sec11a-table-wrap'),
      [
        { key: 'tier', label: 'Priority tier' },
        { key: 'count', label: 'Matched GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
        { key: 'medPctWork', label: 'Median % HH work', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
        { key: 'medPersondays', label: 'Median persondays/HH', numeric: true, format: function (v) { return v.toFixed(1); } },
        { key: 'medHh100', label: 'Median 100-day HHs', numeric: true, format: function (v) { return v.toFixed(1); } }
      ],
      mg.tierMedians
    );

    // 3. Chart 11B — 27k-point Canvas Scatter with District Filter & Spatial Hover Lookup
    const distSelect = document.getElementById('sec11-district-select');
    const canvas = document.getElementById('sec11-canvas');
    const caption11b = document.getElementById('sec11b-caption');
    const source11b = document.getElementById('sec11b-source');
    const table11bWrap = document.getElementById('sec11b-table-wrap');

    distSelect.innerHTML = '';
    const optAll = document.createElement('option');
    optAll.value = 'ALL';
    optAll.textContent = 'All districts (27,466 GPs)';
    distSelect.appendChild(optAll);

    mg.districtTable.forEach(function (d) {
      const opt = document.createElement('option');
      opt.value = d.district;
      opt.textContent = d.districtTitle + ' (' + U.formatIndianNumber(d.matchedGPs) + ')';
      distSelect.appendChild(opt);
    });
    distSelect.value = 'ALL';

    let activeDist = 'ALL';
    let yClip = '100'; // '100' or 'all'
    let plottedPts = [];

    function drawCanvas() {
      const host = canvas.parentElement || canvas;
      const rect = host.getBoundingClientRect();
      const cssW = Math.max(280, Math.floor(rect.width - 24));
      const cssH = 340;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = cssW * dpr;
      canvas.height = cssH * dpr;
      canvas.style.width = cssW + 'px';
      canvas.style.height = cssH + 'px';

      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      const style = getComputedStyle(document.documentElement);
      const inkCol = style.getPropertyValue('--ink').trim() || '#16161D';
      const mutedCol = style.getPropertyValue('--muted').trim() || '#5E5E6E';
      const hairCol = style.getPropertyValue('--hairline').trim() || '#CFCDE0';

      const padL = 44;
      const padR = 16;
      const padT = 14;
      const padB = 34;
      const plotW = cssW - padL - padR;
      const plotH = cssH - padT - padB;

      const subset = activeDist === 'ALL'
        ? mg.matchedRows
        : mg.matchedRows.filter(function (r) { return r.district === activeDist; });

      let yMax = 100;
      let clippedCount = 0;
      if (yClip === 'all') {
        yMax = Math.max(100, Math.ceil(Math.max.apply(null, subset.map(function (r) { return r.pctWork; })) / 50) * 50);
      } else {
        clippedCount = subset.filter(function (r) { return r.pctWork > 100; }).length;
      }

      const xScale = function (v) { return padL + (v / 100) * plotW; };
      const yScale = function (v) {
        const clamped = Math.min(yMax, Math.max(0, v));
        return padT + plotH - (clamped / yMax) * plotH;
      };

      // Axes & grid
      ctx.font = '10.5px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      const yTicks = yMax <= 100 ? [0, 25, 50, 75, 100] : [0, Math.round(yMax * 0.25), Math.round(yMax * 0.5), Math.round(yMax * 0.75), yMax];
      yTicks.forEach(function (t) {
        const y = yScale(t);
        ctx.strokeStyle = t === 0 ? inkCol : hairCol;
        ctx.lineWidth = t === 0 ? 1.2 : 1;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(cssW - padR, y);
        ctx.stroke();
        ctx.fillStyle = mutedCol;
        ctx.fillText(t + '%', padL - 6, y);
      });

      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      [0, 25, 50, 75, 100].forEach(function (t) {
        const x = xScale(t);
        ctx.fillStyle = mutedCol;
        ctx.fillText(String(t), x, padT + plotH + 6);
      });

      ctx.fillStyle = mutedCol;
      ctx.fillText('Hardship score (0–100)', padL + plotW / 2, padT + plotH + 20);

      // Draw points (Low -> Middle -> Top so Top-priority coral dots stay visible on top)
      const ptRadius = activeDist === 'ALL' ? 1.7 : 3.2;
      const alpha = activeDist === 'ALL' ? 0.42 : 0.75;
      plottedPts = [];

      const order = ['Low priority', 'Middle', 'Top priority'];
      order.forEach(function (tier) {
        ctx.fillStyle = U.TIER_COLORS[tier];
        ctx.globalAlpha = alpha;
        for (let i = 0; i < subset.length; i++) {
          const r = subset[i];
          if (r.priorityLevel !== tier) continue;
          const px = xScale(r.hardshipScore);
          const py = yScale(r.pctWork);
          ctx.beginPath();
          ctx.arc(px, py, ptRadius, 0, Math.PI * 2);
          ctx.fill();
          plottedPts.push({ px: px, py: py, row: r });
        }
      });
      ctx.globalAlpha = 1;

      const scopeName = activeDist === 'ALL' ? 'All 34 districts' : U.toTitleCase(activeDist);
      caption11b.textContent = 'FIG. 11B — GP Hardship score vs % HH given work (' + scopeName + ')';
      source11b.textContent =
        'Source: MGNREGA_by_GP_Maharashtra.csv · n = ' + U.formatIndianNumber(subset.length) + ' GPs' +
        (clippedCount > 0 ? ' (' + clippedCount + ' outliers >100% clamped at top edge)' : '');

      // Top 50 highest work-demand GPs in current scope for Show data table
      const topSample = subset.slice().sort(function (a, b) { return b.pctWork - a.pctWork; }).slice(0, 50);
      U.renderTable(
        table11bWrap,
        [
          { key: 'districtTitle', label: 'District' },
          { key: 'blockTitle', label: 'Block' },
          { key: 'gpTitle', label: 'GP' },
          { key: 'priorityLevel', label: 'Tier' },
          { key: 'hardshipScore', label: 'Hardship', numeric: true, format: function (v) { return v.toFixed(0); } },
          { key: 'pctWork', label: '% HH work', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
          { key: 'persondaysPerHh', label: 'Days/HH', numeric: true, format: function (v) { return v.toFixed(1); } }
        ],
        topSample,
        { defaultSort: 'pctWork', defaultDir: 'desc' }
      );
    }

    canvas.addEventListener('mousemove', function (e) {
      if (!plottedPts.length) return;
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      let best = null;
      let bestDist2 = 100; // within 10px radius
      for (let i = 0; i < plottedPts.length; i++) {
        const p = plottedPts[i];
        const dx = p.px - mx;
        const dy = p.py - my;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDist2) {
          bestDist2 = d2;
          best = p.row;
        }
      }
      if (best) {
        U.showTooltip(e, best.gpTitle + ' (' + best.blockTitle + ', ' + best.districtTitle + ')', [
          ['Priority tier', best.priorityLevel],
          ['Hardship score', best.hardshipScore.toFixed(0)],
          ['% HH got work', best.pctWork.toFixed(1) + '%'],
          ['Persondays / HH', best.persondaysPerHh.toFixed(1)],
          ['100-day HHs (avg)', best.hh100days !== null ? best.hh100days.toFixed(1) : '—']
        ]);
      } else {
        U.hideTooltip();
      }
    });
    canvas.addEventListener('mouseleave', U.hideTooltip);

    drawCanvas();
    distSelect.addEventListener('change', function () {
      activeDist = distSelect.value;
      drawCanvas();
    });
    U.initToggleGroup('sec11-yscale-toggle', function (btn) {
      yClip = btn.getAttribute('data-clip');
      drawCanvas();
    });

    // Redraw canvas cleanly on resize
    global._redrawSec11Canvas = drawCanvas;

    // 4. District MGNREGA Summary Table with Search + Download CSV
    const tableStage = document.getElementById('sec11-table-stage');
    const search11 = document.getElementById('sec11-search');
    const csv11 = document.getElementById('sec11-download-csv');
    let query11 = '';

    function getFilteredDist11() {
      const q = query11.trim().toLowerCase();
      return mg.districtTable.filter(function (d) {
        return !q || d.districtTitle.toLowerCase().indexOf(q) !== -1 || d.region.toLowerCase().indexOf(q) !== -1;
      });
    }

    function drawTable11() {
      U.renderTable(
        tableStage,
        [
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
          { key: 'matchedGPs', label: 'Matched GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
          { key: 'medWorkPct', label: 'Median work %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
          { key: 'med100Days', label: 'Median 100-day HHs', numeric: true, format: function (v) { return v.toFixed(1); } },
          { key: 'medPersondays', label: 'Median workdays/HH', numeric: true, format: function (v) { return v.toFixed(1); } },
          { key: 'topGPs', label: 'Top GPs (matched)', numeric: true, format: function (v) { return U.formatIndianNumber(v); } }
        ],
        getFilteredDist11(),
        { defaultSort: 'medWorkPct', defaultDir: 'desc' }
      );
    }

    drawTable11();
    search11.addEventListener('input', function () {
      query11 = search11.value;
      drawTable11();
    });
    csv11.addEventListener('click', function () {
      const rows = getFilteredDist11();
      U.downloadCSV(
        'maharashtra_mgnrega_district_summary.csv',
        ['District', 'Region', 'Matched GPs', 'Median work %', 'Median 100-day HHs', 'Median workdays/HH', 'Top GPs'],
        rows.map(function (d) {
          return [d.districtTitle, d.region, d.matchedGPs, d.medWorkPct.toFixed(2), d.med100Days.toFixed(2), d.medPersondays.toFixed(2), d.topGPs];
        })
      );
    });
  }

  /* ========================================================================
     SECTION 12 — Cropping Pattern vs Dropout Risk
     ======================================================================== */
  function renderSection12(store) {
    if (!store.crops) {
      ['sec12-scatter-stage', 'sec12-bars-stage'].forEach(function (id) {
        U.renderSectionError(id, 'Crops dataset unavailable', store.errors.crops || 'Crops_by_District_Maharashtra.csv failed to load.');
      });
      return;
    }

    const crops = store.crops;
    const select = document.getElementById('sec12-crop-select');
    const scatterStage = document.getElementById('sec12-scatter-stage');
    const caption12a = document.getElementById('sec12a-caption');
    const table12aWrap = document.getElementById('sec12a-table-wrap');

    function drawScatter(cropKey) {
      const series = U.CROP_SERIES.find(function (s) { return s.key === cropKey; }) || U.CROP_SERIES[3];
      const xs = crops.map(function (d) { return d[cropKey]; });
      const ys = crops.map(function (d) { return d.riskRate; });
      const rho = U.spearmanRho(xs, ys);
      const reg = U.linearRegression(xs, ys);

      caption12a.textContent =
        'FIG. 12A — ' + series.label + ' share vs Risk rate % (Spearman ρ = ' + rho.toFixed(3) + ')';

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
        fill: 'var(--ink)', 'font-size': '12', 'font-weight': '700', 'text-anchor': 'end', class: 'mono'
      }, 'Spearman ρ = ' + rho.toFixed(3)));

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
        table12aWrap,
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

    // Chart 12B — Stacked horizontal bars of crop-area mix sorted by Risk rate %
    const legendHost = document.getElementById('sec12-mix-legend');
    legendHost.innerHTML = '';
    U.CROP_SERIES.forEach(function (s) {
      const span = document.createElement('span');
      const sw = U.htmlEl('i', 'swatch');
      sw.style.background = s.color;
      span.appendChild(sw);
      span.appendChild(document.createTextNode(s.label));
      legendHost.appendChild(span);
    });

    const barsStage = document.getElementById('sec12-bars-stage');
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
              ['Cash / Fiber', d.cash.toFixed(0) + '% / ' + d.fiber.toFixed(0) + '%']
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
      document.getElementById('sec12b-table-wrap'),
      [
        { key: 'districtTitle', label: 'District' },
        { key: 'riskRate', label: 'Risk rate %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
        { key: 'cereals', label: 'Cereals %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
        { key: 'pulses', label: 'Pulses %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
        { key: 'oilseeds', label: 'Oilseeds %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
        { key: 'cash', label: 'Cash %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
        { key: 'fiber', label: 'Fiber %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } }
      ],
      sortedCrops,
      { defaultSort: 'riskRate', defaultDir: 'desc' }
    );
  }

  /* ========================================================================
     SECTION 13 — Method and Sources (SECC_Method.csv + SECC_Weights.csv)
     ======================================================================== */
  function renderSection13(store) {
    const tableWrap = document.getElementById('sec13-table-wrap');
    const weightsList = document.getElementById('sec13-weights-list');
    const checksNote = document.getElementById('sec13-checks-note');

    if (checksNote && store.distributions && store.distributions.length > 0) {
      const d = store.distributions[0];
      checksNote.innerHTML = '';
      checksNote.appendChild(U.htmlEl('strong', '', 'Checks:'));
      checksNote.appendChild(
        document.createTextNode(' Top / Middle / Low = 20 / 60 / 20% of GPs within every district. For most GPs, Likely dropout % falls between ')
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

