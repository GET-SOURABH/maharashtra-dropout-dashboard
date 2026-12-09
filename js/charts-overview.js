(function (global) {
  'use strict';

  const U = global.FolioUtils;

  function renderOverviewSections(store) {
    if (!store.rankedGPs || !store.headlineKPIs) {
      ['sec01-stage', 'sec02-kpis', 'sec03-stage', 'sec04-stage', 'sec05-stage', 'sec06-stage', 'sec07-stage'].forEach(
        function (id) {
          U.renderSectionError(id, 'Primary dataset failed to load', store.errors.ranking || 'SECC_GP_Ranking.csv unavailable.');
        }
      );
      return;
    }

    renderSection01(store);
    renderSection02(store);
    renderSection03(store);
    renderSection04(store);
    renderSection05(store);
    renderSection06(store);
    renderSection07(store);
  }

  /* ========================================================================
     SECTION 01 — 400-Square Animated Unit Matrix
     ======================================================================== */
  function renderSection01(store) {
    const stage = document.getElementById('sec01-stage');
    const tableWrap = document.getElementById('sec01-table-wrap');
    const kpi = store.headlineKPIs;
    const regions = store.regionAggs;
    let currentMode = 'all';

    const W = 600;
    const H = 430;
    stage.innerHTML = '';
    const svg = U.svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': '400-square unit matrix of ranked Gram Panchayats' });
    const labelsLayer = U.svgEl('g', { class: 'unit-labels' });
    const squaresLayer = U.svgEl('g', { class: 'unit-squares' });
    svg.appendChild(labelsLayer);
    svg.appendChild(squaresLayer);

    // Create 400 persistent SVG square rects
    const rects = [];
    for (let i = 0; i < 400; i++) {
      const rect = U.svgEl('rect', {
        class: 'unit-sq',
        width: 14,
        height: 14,
        x: 0,
        y: 0,
        rx: 0,
        fill: '#9895B4'
      });
      rect._meta = null;
      U.bindTooltip(rect, function () {
        if (!rect._meta) return null;
        return rect._meta;
      });
      squaresLayer.appendChild(rect);
      rects.push(rect);
    }
    stage.appendChild(svg);

    function getGroups(mode) {
      if (mode === 'all') {
        return [{
          name: 'All ranked GPs',
          count: kpi.gpCount,
          pct: 100,
          children: kpi.childrenTotal,
          squares: 400,
          color: 'var(--unit-neutral)'
        }];
      }
      if (mode === 'region') {
        const sorted = regions.slice().sort(function (a, b) { return b.gps - a.gps; });
        const sqs = U.hamiltonApportion(sorted, 'gps', 400);
        return sorted.map(function (r, idx) {
          return {
            name: r.region,
            count: r.gps,
            pct: (r.gps / kpi.gpCount) * 100,
            children: r.children6_15,
            squares: sqs[idx],
            color: U.REGION_COLORS[r.region]
          };
        });
      }
      if (mode === 'priority') {
        const items = [
          { name: 'Top priority', count: kpi.topGPs, pct: (kpi.topGPs / kpi.gpCount) * 100, color: U.TIER_COLORS['Top priority'] },
          { name: 'Middle', count: kpi.midGPs, pct: (kpi.midGPs / kpi.gpCount) * 100, color: U.TIER_COLORS['Middle'] },
          { name: 'Low priority', count: kpi.lowGPs, pct: (kpi.lowGPs / kpi.gpCount) * 100, color: U.TIER_COLORS['Low priority'] }
        ];
        const sqs = U.hamiltonApportion(items, 'count', 400);
        items.forEach(function (it, idx) { it.squares = sqs[idx]; });
        return items;
      }
      // Child scale quartiles
      const bins = kpi.scaleBins.map(function (b) {
        return {
          name: b.label,
          shortName: b.shortLabel,
          count: b.count,
          pct: (b.count / kpi.gpCount) * 100,
          color: b.color
        };
      });
      const sqs = U.hamiltonApportion(bins, 'count', 400);
      bins.forEach(function (b, idx) { b.squares = sqs[idx]; });
      return bins;
    }

    function layout(mode) {
      currentMode = mode;
      const groups = getGroups(mode);
      labelsLayer.innerHTML = '';

      let sqIdx = 0;

      if (mode === 'all') {
        const cols = 20;
        const size = 15;
        const pitch = 18;
        const startX = (W - cols * pitch) / 2;
        const startY = 50;

        const lbl = U.svgEl('text', {
          x: startX,
          y: 34,
          fill: 'var(--ink)',
          'font-size': '13',
          'font-weight': '600'
        }, 'All Maharashtra · ' + U.formatIndianNumber(kpi.gpCount) + ' GPs (100.0%)');
        labelsLayer.appendChild(lbl);

        const g = groups[0];
        for (let i = 0; i < 400; i++) {
          const r = rects[sqIdx++];
          const col = i % cols;
          const row = Math.floor(i / cols);
          r.setAttribute('width', size);
          r.setAttribute('height', size);
          r.setAttribute('fill', g.color);
          r.style.transform = 'translate(' + (startX + col * pitch) + 'px, ' + (startY + row * pitch) + 'px)';
          r._meta = {
            title: g.name,
            rows: [
              ['GPs represented', U.formatIndianNumber(g.count)],
              ['Share', '100.0%'],
              ['Each square', '≈ 69 GPs']
            ]
          };
        }
      } else if (mode === 'region') {
        const size = 11.5;
        const pitch = 14;
        const cols = 10;
        const positions = [
          { x: 16, y: 46 },
          { x: 210, y: 46 },
          { x: 404, y: 46 },
          { x: 16, y: 244 },
          { x: 210, y: 244 }
        ];
        groups.forEach(function (g, idx) {
          const pos = positions[idx];
          const t1 = U.svgEl('text', { x: pos.x, y: pos.y - 18, fill: 'var(--ink)', 'font-size': '12', 'font-weight': '600' }, g.name);
          const t2 = U.svgEl('text', { x: pos.x, y: pos.y - 5, fill: 'var(--muted)', 'font-size': '11', class: 'mono' },
            U.formatIndianNumber(g.count) + ' (' + g.pct.toFixed(1) + '%)');
          labelsLayer.appendChild(t1);
          labelsLayer.appendChild(t2);

          for (let i = 0; i < g.squares && sqIdx < 400; i++) {
            const r = rects[sqIdx++];
            const col = i % cols;
            const row = Math.floor(i / cols);
            r.setAttribute('width', size);
            r.setAttribute('height', size);
            r.setAttribute('fill', g.color);
            r.style.transform = 'translate(' + (pos.x + col * pitch) + 'px, ' + (pos.y + row * pitch) + 'px)';
            r._meta = {
              title: g.name,
              rows: [
                ['Ranked GPs', U.formatIndianNumber(g.count)],
                ['Share of state GPs', g.pct.toFixed(1) + '%'],
                ['Unit squares', g.squares + ' of 400'],
                ['Children 6–15', U.formatIndianNumber(g.children)]
              ]
            };
          }
        });
      } else if (mode === 'priority') {
        const size = 12;
        const pitch = 14.5;
        const specs = [
          { x: 16, y: 58, cols: 10 },
          { x: 194, y: 58, cols: 12 },
          { x: 404, y: 58, cols: 10 }
        ];
        groups.forEach(function (g, idx) {
          const sp = specs[idx];
          const t1 = U.svgEl('text', { x: sp.x, y: sp.y - 20, fill: 'var(--ink)', 'font-size': '12.5', 'font-weight': '600' }, g.name);
          const t2 = U.svgEl('text', { x: sp.x, y: sp.y - 6, fill: 'var(--muted)', 'font-size': '11', class: 'mono' },
            U.formatIndianNumber(g.count) + ' (' + g.pct.toFixed(1) + '%)');
          labelsLayer.appendChild(t1);
          labelsLayer.appendChild(t2);

          for (let i = 0; i < g.squares && sqIdx < 400; i++) {
            const r = rects[sqIdx++];
            const col = i % sp.cols;
            const row = Math.floor(i / sp.cols);
            r.setAttribute('width', size);
            r.setAttribute('height', size);
            r.setAttribute('fill', g.color);
            r.style.transform = 'translate(' + (sp.x + col * pitch) + 'px, ' + (sp.y + row * pitch) + 'px)';
            r._meta = {
              title: g.name,
              rows: [
                ['Ranked GPs', U.formatIndianNumber(g.count)],
                ['Share of state GPs', g.pct.toFixed(1) + '%'],
                ['Unit squares', g.squares + ' of 400']
              ]
            };
          }
        });
      } else {
        // Child scale: 4 quartile blocks in 2x2 grid
        const size = 12;
        const pitch = 14.5;
        const cols = 10;
        const positions = [
          { x: 36, y: 52 },
          { x: 320, y: 52 },
          { x: 36, y: 248 },
          { x: 320, y: 248 }
        ];
        groups.forEach(function (g, idx) {
          const pos = positions[idx];
          const t1 = U.svgEl('text', { x: pos.x, y: pos.y - 20, fill: 'var(--ink)', 'font-size': '12', 'font-weight': '600' }, g.name);
          const t2 = U.svgEl('text', { x: pos.x, y: pos.y - 6, fill: 'var(--muted)', 'font-size': '11', class: 'mono' },
            U.formatIndianNumber(g.count) + ' GPs (' + g.pct.toFixed(1) + '%)');
          labelsLayer.appendChild(t1);
          labelsLayer.appendChild(t2);

          for (let i = 0; i < g.squares && sqIdx < 400; i++) {
            const r = rects[sqIdx++];
            const col = i % cols;
            const row = Math.floor(i / cols);
            r.setAttribute('width', size);
            r.setAttribute('height', size);
            r.setAttribute('fill', g.color);
            r.style.transform = 'translate(' + (pos.x + col * pitch) + 'px, ' + (pos.y + row * pitch) + 'px)';
            r._meta = {
              title: g.name,
              rows: [
                ['Ranked GPs', U.formatIndianNumber(g.count)],
                ['Share of state GPs', g.pct.toFixed(1) + '%'],
                ['Unit squares', g.squares + ' of 400']
              ]
            };
          }
        });
      }

      // Render data table behind current view
      U.renderTable(
        tableWrap,
        [
          { key: 'name', label: 'Group' },
          { key: 'count', label: 'GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
          { key: 'pct', label: 'Share %', numeric: true, format: function (v) { return U.formatPct(v, 1); } },
          { key: 'squares', label: 'Unit squares (of 400)', numeric: true }
        ],
        groups,
        { defaultSort: 'count', defaultDir: 'desc' }
      );
    }

    layout('all');
    U.initToggleGroup('sec01-toggle', function (btn) {
      layout(btn.getAttribute('data-mode'));
    });
  }

  /* ========================================================================
     SECTION 02 — Key Numbers
     ======================================================================== */
  function renderSection02(store) {
    const kpi = store.headlineKPIs;
    const container = document.getElementById('sec02-kpis');
    const tableWrap = document.getElementById('sec02-table-wrap');

    const cards = [
      {
        val: U.formatIndianNumber(kpi.gpCount),
        label: 'Ranked Gram Panchayats',
        sub: kpi.districtCount + ' districts · ' + kpi.blockCount + ' blocks (55 small GPs unranked)',
        src: 'SECC_GP_Ranking.csv'
      },
      {
        val: U.formatIndianShort(kpi.childrenTotal),
        label: 'Children aged 6–15',
        sub: U.formatIndianNumber(kpi.childrenTotal) + ' school-age children',
        src: 'SECC_GP_Ranking.csv'
      },
      {
        val: U.formatIndianShort(kpi.childrenAtRisk),
        label: 'Children at risk',
        sub: U.formatIndianNumber(kpi.childrenAtRisk) + ' estimated (' + kpi.riskRate.toFixed(1) + '%)',
        src: 'SECC_GP_Ranking.csv'
      },
      {
        val: U.formatIndianNumber(kpi.topGPs),
        label: 'Top-priority GPs',
        sub: U.formatIndianNumber(kpi.topRiskChildren) + ' at-risk children inside Top 20%',
        src: 'SECC_GP_Ranking.csv'
      }
    ];

    container.innerHTML = '';
    cards.forEach(function (c) {
      const cell = U.htmlEl('div', 'kpi-cell');
      cell.appendChild(U.htmlEl('div', 'kpi-value', c.val));
      cell.appendChild(U.htmlEl('div', 'kpi-label', c.label));
      cell.appendChild(U.htmlEl('div', 'kpi-sub', c.sub));
      cell.appendChild(U.htmlEl('div', 'kpi-src', 'Source: ' + c.src));
      container.appendChild(cell);
    });

    const tableRows = [
      { metric: 'Ranked Gram Panchayats', value: U.formatIndianNumber(kpi.gpCount), detail: kpi.districtCount + ' districts, ' + kpi.blockCount + ' blocks' },
      { metric: 'Children aged 6–15', value: U.formatIndianNumber(kpi.childrenTotal), detail: U.formatIndianShort(kpi.childrenTotal) },
      { metric: 'Estimated children at risk', value: U.formatIndianNumber(kpi.childrenAtRisk), detail: kpi.riskRate.toFixed(1) + '% of children 6–15' },
      { metric: 'Top priority GPs', value: U.formatIndianNumber(kpi.topGPs), detail: U.formatIndianNumber(kpi.topRiskChildren) + ' children at risk' },
      { metric: 'Middle priority GPs', value: U.formatIndianNumber(kpi.midGPs), detail: ((kpi.midGPs / kpi.gpCount) * 100).toFixed(1) + '% of GPs' },
      { metric: 'Low priority GPs', value: U.formatIndianNumber(kpi.lowGPs), detail: ((kpi.lowGPs / kpi.gpCount) * 100).toFixed(1) + '% of GPs' }
    ];

    U.renderTable(
      tableWrap,
      [
        { key: 'metric', label: 'Control metric', sortable: false },
        { key: 'value', label: 'Exact total', numeric: true, sortable: false },
        { key: 'detail', label: 'Note', sortable: false }
      ],
      tableRows
    );
  }

  /* ========================================================================
     SECTION 03 — Geographic Distribution of Tiers
     ======================================================================== */
  function renderSection03(store) {
    const stage = document.getElementById('sec03-stage');
    const sortableHost = document.getElementById('sec03-sortable-table');
    const tableWrap = document.getElementById('sec03-table-wrap');
    const regions = store.regionAggs.slice().sort(function (a, b) { return b.gps - a.gps; });

    const W = 640;
    const padL = 168;
    const padR = 72;
    const barH = 30;
    const rowGap = 16;
    const topY = 16;
    const H = topY + regions.length * (barH + rowGap) + 18;
    const barMaxW = W - padL - padR;

    stage.innerHTML = '';
    const svg = U.svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': '100% stacked priority tier shares by region' });

    regions.forEach(function (r, i) {
      const y = topY + i * (barH + rowGap);

      // Region name + swatch dot
      const dot = U.svgEl('circle', { cx: 7, cy: y + barH / 2, r: 4.5, fill: U.REGION_COLORS[r.region] });
      svg.appendChild(dot);
      svg.appendChild(U.svgEl('text', {
        x: 18,
        y: y + barH / 2 + 4,
        fill: 'var(--ink)',
        'font-size': '12.5',
        'font-weight': '600'
      }, r.region));

      const segs = [
        { label: 'Top priority', pct: r.pctTop, count: r.top, color: U.TIER_COLORS['Top priority'], textColor: '#FFFFFF' },
        { label: 'Middle', pct: r.pctMid, count: r.mid, color: U.TIER_COLORS['Middle'], textColor: '#FFFFFF' },
        { label: 'Low priority', pct: r.pctLow, count: r.low, color: U.TIER_COLORS['Low priority'], textColor: '#16161D' }
      ];

      let curX = padL;
      segs.forEach(function (seg) {
        const w = (seg.pct / 100) * barMaxW;
        const rect = U.svgEl('rect', {
          x: curX,
          y: y,
          width: w,
          height: barH,
          fill: seg.color,
          stroke: 'var(--surface)',
          'stroke-width': '1'
        });
        U.bindTooltip(rect, function () {
          return {
            title: r.region + ' — ' + seg.label,
            rows: [
              ['GPs in tier', U.formatIndianNumber(seg.count) + ' of ' + U.formatIndianNumber(r.gps)],
              ['Share', seg.pct.toFixed(1) + '%'],
              ['Children at risk (region)', U.formatIndianNumber(r.childrenAtRisk)]
            ]
          };
        });
        svg.appendChild(rect);

        if (w > 46) {
          svg.appendChild(U.svgEl('text', {
            x: curX + w / 2,
            y: y + barH / 2 + 4,
            fill: seg.textColor,
            'font-size': '11',
            'font-weight': '600',
            'text-anchor': 'middle',
            class: 'mono'
          }, seg.pct.toFixed(1) + '%'));
        }
        curX += w;
      });

      svg.appendChild(U.svgEl('text', {
        x: padL + barMaxW + 8,
        y: y + barH / 2 + 4,
        fill: 'var(--muted)',
        'font-size': '11',
        class: 'mono'
      }, U.formatIndianNumber(r.gps) + ' GPs'));
    });

    stage.appendChild(svg);

    // Visible sortable table as specified in Section 03
    U.renderTable(
      sortableHost,
      [
        {
          key: 'region',
          label: 'Region',
          render: function (r) {
            const span = U.htmlEl('span', 'district-tag');
            const dot = U.htmlEl('span', 'reg-dot');
            dot.style.background = U.REGION_COLORS[r.region];
            span.appendChild(dot);
            span.appendChild(document.createTextNode(r.region));
            return span;
          }
        },
        { key: 'gps', label: 'GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
        { key: 'pctTop', label: '% Top', numeric: true, format: function (v) { return U.formatPct(v, 1); } },
        { key: 'pctMid', label: '% Middle', numeric: true, format: function (v) { return U.formatPct(v, 1); } },
        { key: 'pctLow', label: '% Low', numeric: true, format: function (v) { return U.formatPct(v, 1); } },
        { key: 'childrenAtRisk', label: 'Children at risk', numeric: true, format: function (v) { return U.formatIndianNumber(v); } }
      ],
      regions,
      { defaultSort: 'childrenAtRisk', defaultDir: 'desc' }
    );

    // Full underlying counts table for Show data table toggle
    U.renderTable(
      tableWrap,
      [
        { key: 'region', label: 'Region' },
        { key: 'gps', label: 'Total GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
        { key: 'top', label: 'Top GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
        { key: 'mid', label: 'Middle GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
        { key: 'low', label: 'Low GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
        { key: 'children6_15', label: 'Children 6–15', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
        { key: 'childrenAtRisk', label: 'Children at risk', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
        { key: 'riskRate', label: 'Risk rate %', numeric: true, format: function (v) { return U.formatPct(v, 1); } }
      ],
      regions,
      { defaultSort: 'childrenAtRisk', defaultDir: 'desc' }
    );
  }

  /* ========================================================================
     SECTION 04 — Drivers of Priority (Connected Dot Plot)
     ======================================================================== */
  function renderSection04(store) {
    const stage = document.getElementById('sec04-stage');
    const tableWrap = document.getElementById('sec04-table-wrap');
    let sortMode = 'top'; // 'top' | 'change' | 'low'
    let metricView = 'all'; // 'all' | 'social' | 'hardship' | 'dropout'

    function getRows() {
      if (metricView === 'all') {
        const stm = store.stateTierMedians;
        return [
          {
            label: 'Social rank',
            unit: '',
            low: stm['Low priority'].social,
            mid: stm['Middle'].social,
            top: stm['Top priority'].social,
            change: stm['Top priority'].social - stm['Low priority'].social,
            domainMax: 100
          },
          {
            label: 'Hardship rank',
            unit: '',
            low: stm['Low priority'].hardship,
            mid: stm['Middle'].hardship,
            top: stm['Top priority'].hardship,
            change: stm['Top priority'].hardship - stm['Low priority'].hardship,
            domainMax: 100
          },
          {
            label: 'Likely dropout %',
            unit: '%',
            low: stm['Low priority'].dropout,
            mid: stm['Middle'].dropout,
            top: stm['Top priority'].dropout,
            change: stm['Top priority'].dropout - stm['Low priority'].dropout,
            domainMax: 100
          }
        ];
      }

      const key = metricView; // 'social' | 'hardship' | 'dropout'
      const unit = key === 'dropout' ? '%' : '';
      const dMax = key === 'dropout' ? 75 : 100;
      const rows = store.regionAggs.map(function (r) {
        return {
          label: r.region,
          color: U.REGION_COLORS[r.region],
          unit: unit,
          low: r.medians['Low priority'][key],
          mid: r.medians['Middle'][key],
          top: r.medians['Top priority'][key],
          change: r.medians['Top priority'][key] - r.medians['Low priority'][key],
          domainMax: dMax
        };
      });
      rows.push({
        label: 'Maharashtra (All)',
        unit: unit,
        low: store.stateTierMedians['Low priority'][key],
        mid: store.stateTierMedians['Middle'][key],
        top: store.stateTierMedians['Top priority'][key],
        change: store.stateTierMedians['Top priority'][key] - store.stateTierMedians['Low priority'][key],
        domainMax: dMax
      });
      return rows;
    }

    function draw() {
      const rows = getRows();
      rows.sort(function (a, b) {
        if (sortMode === 'top') return b.top - a.top;
        if (sortMode === 'change') return b.change - a.change;
        return b.low - a.low;
      });

      const W = 640;
      const padL = 168;
      const padR = 76;
      const rowH = rows.length <= 3 ? 62 : 44;
      const topY = 26;
      const H = topY + rows.length * rowH + 34;
      const chartW = W - padL - padR;
      const domainMax = rows[0].domainMax;
      const xScale = function (v) { return padL + (v / domainMax) * chartW; };

      stage.innerHTML = '';
      const svg = U.svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Drivers of priority dot plot' });

      // Vertical grid ticks
      const ticks = domainMax === 100 ? [0, 20, 40, 60, 80, 100] : [0, 15, 30, 45, 60, 75];
      ticks.forEach(function (t) {
        const x = xScale(t);
        svg.appendChild(U.svgEl('line', {
          x1: x, y1: topY - 8, x2: x, y2: topY + rows.length * rowH - 12,
          stroke: 'var(--hairline)', 'stroke-width': '1', 'stroke-dasharray': t === 0 ? 'none' : '2,3'
        }));
        svg.appendChild(U.svgEl('text', {
          x: x, y: topY + rows.length * rowH + 6,
          fill: 'var(--muted)', 'font-size': '10.5', 'text-anchor': 'middle', class: 'mono'
        }, t + (rows[0].unit || '')));
      });

      rows.forEach(function (r, idx) {
        const cy = topY + idx * rowH + rowH / 2 - 4;
        const xLow = xScale(r.low);
        const xMid = xScale(r.mid);
        const xTop = xScale(r.top);

        // Row label
        if (r.color) {
          svg.appendChild(U.svgEl('circle', { cx: 8, cy: cy, r: 4, fill: r.color }));
        }
        svg.appendChild(U.svgEl('text', {
          x: r.color ? 18 : 4,
          y: cy + 4,
          fill: 'var(--ink)',
          'font-size': '12.5',
          'font-weight': r.label.indexOf('Maharashtra') === 0 ? '700' : '500'
        }, r.label));

        // Connecting dumbbell line
        svg.appendChild(U.svgEl('line', {
          x1: xLow, y1: cy, x2: xTop, y2: cy,
          stroke: 'var(--hairline)', 'stroke-width': '4'
        }));

        // Spread annotation on right
        svg.appendChild(U.svgEl('text', {
          x: W - 6, y: cy + 4,
          fill: 'var(--muted)', 'font-size': '11', 'text-anchor': 'end', class: 'mono'
        }, '+' + r.change.toFixed(1) + r.unit));

        // Dots: Low, Middle, Top
        const pts = [
          { tier: 'Low priority', val: r.low, x: xLow, color: U.TIER_COLORS['Low priority'], dy: -11 },
          { tier: 'Middle', val: r.mid, x: xMid, color: U.TIER_COLORS['Middle'], dy: 18 },
          { tier: 'Top priority', val: r.top, x: xTop, color: U.TIER_COLORS['Top priority'], dy: -11 }
        ];

        pts.forEach(function (pt) {
          const c = U.svgEl('circle', {
            cx: pt.x, cy: cy, r: 6.5,
            fill: pt.color, stroke: 'var(--surface)', 'stroke-width': '1.5'
          });
          U.bindTooltip(c, function () {
            return {
              title: r.label + ' — ' + pt.tier,
              rows: [
                ['Median value', pt.val.toFixed(1) + r.unit],
                ['Top − Low gap', '+' + r.change.toFixed(1) + r.unit]
              ]
            };
          });
          svg.appendChild(c);

          svg.appendChild(U.svgEl('text', {
            x: pt.x, y: cy + pt.dy,
            fill: 'var(--ink)', 'font-size': '10.5', 'font-weight': '600',
            'text-anchor': 'middle', class: 'mono'
          }, pt.val.toFixed(1) + r.unit));
        });
      });

      // Right column header
      svg.appendChild(U.svgEl('text', {
        x: W - 6, y: 12,
        fill: 'var(--muted)', 'font-size': '10', 'text-anchor': 'end', class: 'mono'
      }, 'TOP − LOW'));

      stage.appendChild(svg);
    }

    // Build complete table data for Show data table toggle
    const tableRows = [];
    const stm = store.stateTierMedians;
    U.TIER_ORDER.forEach(function (t) {
      tableRows.push({
        scope: 'Maharashtra (All)',
        tier: t,
        social: stm[t].social,
        hardship: stm[t].hardship,
        dropout: stm[t].dropout
      });
    });
    store.regionAggs.forEach(function (r) {
      U.TIER_ORDER.forEach(function (t) {
        tableRows.push({
          scope: r.region,
          tier: t,
          social: r.medians[t].social,
          hardship: r.medians[t].hardship,
          dropout: r.medians[t].dropout
        });
      });
    });
    U.renderTable(
      tableWrap,
      [
        { key: 'scope', label: 'Scope' },
        { key: 'tier', label: 'Priority tier' },
        { key: 'social', label: 'Median Social rank', numeric: true, format: function (v) { return v.toFixed(1); } },
        { key: 'hardship', label: 'Median Hardship rank', numeric: true, format: function (v) { return v.toFixed(1); } },
        { key: 'dropout', label: 'Median Likely dropout %', numeric: true, format: function (v) { return U.formatPct(v, 2); } }
      ],
      tableRows
    );

    draw();
    U.initToggleGroup('sec04-sort-toggle', function (btn) {
      sortMode = btn.getAttribute('data-sort');
      draw();
    });
    U.initToggleGroup('sec04-metric-toggle', function (btn) {
      metricView = btn.getAttribute('data-metric');
      draw();
    });
  }

  /* ========================================================================
     SECTION 05 — Risk Profiling Across Regions (Tall Bars + Rotated %)
     ======================================================================== */
  function renderSection05(store) {
    const stage = document.getElementById('sec05-stage');
    const sourceEl = document.getElementById('sec05-source');
    const tableWrap = document.getElementById('sec05-table-wrap');

    function getCounts(region) {
      if (region === 'All') {
        const b = store.riskBandsAll;
        return { scope: 'Maharashtra (All)', total: b.total, low: b.low, moderate: b.moderate, high: b.high };
      }
      const r = store.regionAggs.find(function (x) { return x.region === region; });
      return { scope: r.region, total: r.gps, low: r.bands.low, moderate: r.bands.moderate, high: r.bands.high };
    }

    function draw(region) {
      const d = getCounts(region);
      sourceEl.textContent = 'Source: SECC_GP_Ranking.csv · n = ' + U.formatIndianNumber(d.total) + ' GPs (' + d.scope + ')';

      const bars = [
        { key: 'low', label: 'Low risk', sub: '< 35%', count: d.low, pct: (d.low / d.total) * 100, color: '#B9A8F0', textOnBar: '#16161D' },
        { key: 'moderate', label: 'Moderate risk', sub: '35% – 50%', count: d.moderate, pct: (d.moderate / d.total) * 100, color: '#6A57E8', textOnBar: '#FFFFFF' },
        { key: 'high', label: 'High risk', sub: '> 50%', count: d.high, pct: (d.high / d.total) * 100, color: '#E5553A', textOnBar: '#FFFFFF' }
      ];

      const W = 580;
      const H = 370;
      const padL = 44;
      const padR = 24;
      const padT = 36;
      const padB = 56;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;
      const maxPct = 100;
      const slotW = plotW / 3;
      const barW = Math.min(118, slotW * 0.68);

      stage.innerHTML = '';
      const svg = U.svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Likely dropout % risk bands bar chart' });

      [0, 25, 50, 75, 100].forEach(function (tick) {
        const y = padT + plotH - (tick / maxPct) * plotH;
        svg.appendChild(U.svgEl('line', {
          x1: padL, y1: y, x2: W - padR, y2: y,
          stroke: 'var(--hairline)', 'stroke-width': tick === 0 ? '1.5' : '1'
        }));
        svg.appendChild(U.svgEl('text', {
          x: padL - 8, y: y + 4,
          fill: 'var(--muted)', 'font-size': '10.5', 'text-anchor': 'end', class: 'mono'
        }, tick + '%'));
      });

      bars.forEach(function (b, i) {
        const cx = padL + i * slotW + slotW / 2;
        const x = cx - barW / 2;
        const h = Math.max(4, (b.pct / maxPct) * plotH);
        const y = padT + plotH - h;

        const rect = U.svgEl('rect', {
          x: x, y: y, width: barW, height: h, fill: b.color
        });
        U.bindTooltip(rect, function () {
          return {
            title: b.label + ' (' + b.sub + ') — ' + d.scope,
            rows: [
              ['GPs in band', U.formatIndianNumber(b.count)],
              ['Share of GPs', b.pct.toFixed(1) + '%'],
              ['Total GPs in scope', U.formatIndianNumber(d.total)]
            ]
          };
        });
        svg.appendChild(rect);

        // Exact count + 1dp % right above bar (and big rotated % inside tall bars)
        const bigText = Math.round(b.pct) + '%';
        if (h >= 64) {
          svg.appendChild(U.svgEl('text', {
            x: cx, y: y - 8,
            fill: 'var(--ink)', 'font-size': '11.5', 'font-weight': '600',
            'text-anchor': 'middle', class: 'mono'
          }, U.formatIndianNumber(b.count) + ' (' + b.pct.toFixed(1) + '%)'));

          const textX = cx + 10;
          const textY = y + h - 14;
          svg.appendChild(U.svgEl('text', {
            x: textX,
            y: textY,
            fill: b.textOnBar,
            'font-size': '34',
            'font-weight': '600',
            'letter-spacing': '-0.03em',
            transform: 'rotate(-90 ' + textX + ' ' + textY + ')'
          }, bigText));
        } else {
          svg.appendChild(U.svgEl('text', {
            x: cx, y: y - 26,
            fill: 'var(--ink)',
            'font-size': '20',
            'font-weight': '600',
            'text-anchor': 'middle'
          }, b.pct.toFixed(1) + '%'));
          svg.appendChild(U.svgEl('text', {
            x: cx, y: y - 8,
            fill: 'var(--muted)', 'font-size': '11', 'font-weight': '600',
            'text-anchor': 'middle', class: 'mono'
          }, U.formatIndianNumber(b.count) + ' GPs'));
        }

        // X-axis band label
        svg.appendChild(U.svgEl('text', {
          x: cx, y: padT + plotH + 22,
          fill: 'var(--ink)', 'font-size': '12.5', 'font-weight': '600', 'text-anchor': 'middle'
        }, b.label));
        svg.appendChild(U.svgEl('text', {
          x: cx, y: padT + plotH + 38,
          fill: 'var(--muted)', 'font-size': '11', 'text-anchor': 'middle', class: 'mono'
        }, b.sub));
      });

      stage.appendChild(svg);
    }

    // Build complete all-regions table behind chart
    const allRows = ['All'].concat(U.REGION_ORDER).map(function (reg) {
      const c = getCounts(reg);
      return {
        scope: c.scope,
        total: c.total,
        low: c.low,
        lowPct: (c.low / c.total) * 100,
        moderate: c.moderate,
        modPct: (c.moderate / c.total) * 100,
        high: c.high,
        highPct: (c.high / c.total) * 100
      };
    });

    U.renderTable(
      tableWrap,
      [
        { key: 'scope', label: 'Scope' },
        { key: 'total', label: 'Total GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
        { key: 'lowPct', label: 'Low (<35%)', numeric: true, format: function (v, r) { return U.formatIndianNumber(r.low) + ' (' + v.toFixed(1) + '%)'; } },
        { key: 'modPct', label: 'Moderate (35–50%)', numeric: true, format: function (v, r) { return U.formatIndianNumber(r.moderate) + ' (' + v.toFixed(1) + '%)'; } },
        { key: 'highPct', label: 'High (>50%)', numeric: true, format: function (v, r) { return U.formatIndianNumber(r.high) + ' (' + v.toFixed(1) + '%)'; } }
      ],
      allRows
    );

    draw('All');
    U.initToggleGroup('sec05-region-toggle', function (btn) {
      draw(btn.getAttribute('data-region'));
    });
  }

  /* ========================================================================
     SECTION 06 — Decile Trend
     ======================================================================== */
  function renderSection06(store) {
    const stage = document.getElementById('sec06-stage');
    const tableWrap = document.getElementById('sec06-table-wrap');
    const callout = document.getElementById('sec06-callout');
    const deciles = store.deciles;

    const d9 = deciles[8];
    const d10 = deciles[9];
    const jump = d10.avgDropout - d9.avgDropout;

    callout.innerHTML =
      '<strong>The D9 → D10 jump (+' + jump.toFixed(1) + ' pp).</strong> Between Decile 9 (' +
      d9.avgDropout.toFixed(1) + '%) and Decile 10 (' + d10.avgDropout.toFixed(1) +
      '%), average Likely dropout % leaps by ' + jump.toFixed(1) +
      ' percentage points — nearly triple the average step across middle deciles.';

    const W = 640;
    const H = 330;
    const padL = 48;
    const padR = 64;
    const padT = 30;
    const padB = 46;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const yMin = 30;
    const yMax = 60;

    const xScale = function (idx) { return padL + (idx / 9) * plotW; };
    const yScale = function (val) { return padT + plotH - ((val - yMin) / (yMax - yMin)) * plotH; };

    stage.innerHTML = '';
    const svg = U.svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Average likely dropout % across Priority score deciles' });

    // Highlight D9 -> D10 zone
    const x9 = xScale(8);
    const x10 = xScale(9);
    svg.appendChild(U.svgEl('rect', {
      x: x9, y: padT, width: x10 - x9, height: plotH,
      fill: 'rgba(229, 85, 58, 0.10)'
    }));
    svg.appendChild(U.svgEl('text', {
      x: (x9 + x10) / 2, y: padT + 16,
      fill: '#E5553A', 'font-size': '10.5', 'font-weight': '700',
      'text-anchor': 'middle', class: 'mono'
    }, '+' + jump.toFixed(1) + ' pp'));

    [30, 35, 40, 45, 50, 55, 60].forEach(function (tick) {
      const y = yScale(tick);
      svg.appendChild(U.svgEl('line', {
        x1: padL, y1: y, x2: W - padR, y2: y,
        stroke: 'var(--hairline)', 'stroke-width': tick === 30 ? '1.5' : '1'
      }));
      svg.appendChild(U.svgEl('text', {
        x: padL - 8, y: y + 4,
        fill: 'var(--muted)', 'font-size': '10.5', 'text-anchor': 'end', class: 'mono'
      }, tick + '%'));
    });

    // Line path
    const pts = deciles.map(function (d, i) {
      return xScale(i).toFixed(1) + ',' + yScale(d.avgDropout).toFixed(1);
    });
    svg.appendChild(U.svgEl('polyline', {
      points: pts.join(' '),
      fill: 'none',
      stroke: 'var(--accent)',
      'stroke-width': '2.5'
    }));

    // Highlight D9 -> D10 segment in coral
    svg.appendChild(U.svgEl('line', {
      x1: x9, y1: yScale(d9.avgDropout),
      x2: x10, y2: yScale(d10.avgDropout),
      stroke: '#E5553A', 'stroke-width': '3'
    }));

    deciles.forEach(function (d, i) {
      const cx = xScale(i);
      const cy = yScale(d.avgDropout);
      const isEnd = i === 9;
      const isJumpStart = i === 8;

      const circle = U.svgEl('circle', {
        cx: cx, cy: cy, r: isEnd ? 6 : 4.5,
        fill: isEnd ? '#E5553A' : 'var(--accent)',
        stroke: 'var(--surface)',
        'stroke-width': '1.5'
      });
      U.bindTooltip(circle, function () {
        return {
          title: 'Decile ' + d.decile + ' (Priority ' + d.minPrio.toFixed(1) + '–' + d.maxPrio.toFixed(1) + ')',
          rows: [
            ['GPs in decile', U.formatIndianNumber(d.count)],
            ['Avg Likely dropout %', d.avgDropout.toFixed(2) + '%'],
            ['Avg Priority score', d.avgPrio.toFixed(1)],
            ['Avg Hardship score', d.avgHardship.toFixed(1)],
            ['Children at risk', U.formatIndianNumber(d.childrenAtRisk)]
          ]
        };
      });
      svg.appendChild(circle);

      // X-axis decile labels
      svg.appendChild(U.svgEl('text', {
        x: cx, y: padT + plotH + 20,
        fill: isEnd ? '#E5553A' : 'var(--ink)',
        'font-size': '11',
        'font-weight': isEnd ? '700' : '500',
        'text-anchor': 'middle',
        class: 'mono'
      }, d.label));

      // Direct labels on key points
      if (i === 0 || isJumpStart) {
        svg.appendChild(U.svgEl('text', {
          x: cx, y: cy - 11,
          fill: 'var(--ink)', 'font-size': '11', 'font-weight': '600',
          'text-anchor': 'middle', class: 'mono'
        }, d.avgDropout.toFixed(1) + '%'));
      }
      if (isEnd) {
        svg.appendChild(U.svgEl('text', {
          x: cx + 10, y: cy + 4,
          fill: '#E5553A', 'font-size': '13', 'font-weight': '700',
          class: 'mono'
        }, d.avgDropout.toFixed(1) + '%'));
      }
    });

    svg.appendChild(U.svgEl('text', {
      x: padL + plotW / 2, y: H - 6,
      fill: 'var(--muted)', 'font-size': '11', 'text-anchor': 'middle'
    }, 'Priority score decile (D1 = lowest priority · D10 = highest priority)'));

    stage.appendChild(svg);

    U.renderTable(
      tableWrap,
      [
        { key: 'decile', label: 'Decile', numeric: true },
        { key: 'count', label: 'GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
        { key: 'avgPrio', label: 'Avg Priority', numeric: true, format: function (v) { return v.toFixed(1); } },
        { key: 'avgHardship', label: 'Avg Hardship', numeric: true, format: function (v) { return v.toFixed(1); } },
        { key: 'avgDropout', label: 'Avg Likely dropout %', numeric: true, format: function (v) { return U.formatPct(v, 2); } },
        { key: 'childrenAtRisk', label: 'Children at risk', numeric: true, format: function (v) { return U.formatIndianNumber(v); } }
      ],
      deciles,
      { defaultSort: 'decile', defaultDir: 'asc' }
    );
  }

  /* ========================================================================
     SECTION 07 — Children at Risk by Region (Absolute / Share of Total)
     ======================================================================== */
  function renderSection07(store) {
    const stage = document.getElementById('sec07-stage');
    const tableWrap = document.getElementById('sec07-table-wrap');
    const regions = store.regionAggs.slice().sort(function (a, b) { return b.childrenAtRisk - a.childrenAtRisk; });
    const totRisk = store.headlineKPIs.childrenAtRisk;

    function draw(mode) {
      const isAbs = mode === 'absolute';
      const W = 640;
      const H = 310;
      const padL = 168;
      const padR = 82;
      const padT = 18;
      const padB = 34;
      const plotW = W - padL - padR;
      const barH = 30;
      const gap = 16;

      const maxVal = isAbs ? 1400000 : 30;
      const xScale = function (v) { return padL + (v / maxVal) * plotW; };

      stage.innerHTML = '';
      const svg = U.svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Children at risk by region split by Top priority vs Other GPs' });

      const ticks = isAbs ? [0, 300000, 600000, 900000, 1200000] : [0, 5, 10, 15, 20, 25, 30];
      ticks.forEach(function (t) {
        const x = xScale(t);
        svg.appendChild(U.svgEl('line', {
          x1: x, y1: padT, x2: x, y2: padT + regions.length * (barH + gap) - 8,
          stroke: 'var(--hairline)', 'stroke-width': t === 0 ? '1.5' : '1', 'stroke-dasharray': t === 0 ? 'none' : '2,3'
        }));
        const lbl = isAbs ? (t === 0 ? '0' : (t / 100000).toFixed(0) + 'L') : t + '%';
        svg.appendChild(U.svgEl('text', {
          x: x, y: padT + regions.length * (barH + gap) + 12,
          fill: 'var(--muted)', 'font-size': '10.5', 'text-anchor': 'middle', class: 'mono'
        }, lbl));
      });

      regions.forEach(function (r, idx) {
        const y = padT + idx * (barH + gap);
        const topVal = isAbs ? r.topRiskChildren : r.shareTopRiskOfState;
        const othVal = isAbs ? r.otherRiskChildren : r.shareOtherRiskOfState;
        const totVal = isAbs ? r.childrenAtRisk : r.shareOfStateRisk;

        svg.appendChild(U.svgEl('circle', { cx: 7, cy: y + barH / 2, r: 4.5, fill: U.REGION_COLORS[r.region] }));
        svg.appendChild(U.svgEl('text', {
          x: 18, y: y + barH / 2 + 4,
          fill: 'var(--ink)', 'font-size': '12.5', 'font-weight': '600'
        }, r.region));

        const wTop = xScale(topVal) - padL;
        const wOth = xScale(othVal) - padL;

        const rectTop = U.svgEl('rect', {
          x: padL, y: y, width: wTop, height: barH, fill: U.TIER_COLORS['Top priority']
        });
        const rectOth = U.svgEl('rect', {
          x: padL + wTop, y: y, width: wOth, height: barH, fill: U.TIER_COLORS['Middle']
        });

        const tipFn = function (partName) {
          return {
            title: r.region + ' — ' + partName,
            rows: [
              ['Top-priority GPs', U.formatIndianNumber(r.topRiskChildren) + ' (' + ((r.topRiskChildren / r.childrenAtRisk) * 100).toFixed(1) + '% of region)'],
              ['Other GPs (Mid + Low)', U.formatIndianNumber(r.otherRiskChildren)],
              ['Regional total', U.formatIndianNumber(r.childrenAtRisk)],
              ['Share of state total', ((r.childrenAtRisk / totRisk) * 100).toFixed(1) + '%']
            ]
          };
        };

        U.bindTooltip(rectTop, function () { return tipFn('Top-priority GPs'); });
        U.bindTooltip(rectOth, function () { return tipFn('Other GPs'); });

        svg.appendChild(rectTop);
        svg.appendChild(rectOth);

        const endLabel = isAbs
          ? (r.childrenAtRisk / 100000).toFixed(2) + 'L'
          : totVal.toFixed(1) + '%';
        svg.appendChild(U.svgEl('text', {
          x: padL + wTop + wOth + 8,
          y: y + barH / 2 + 4,
          fill: 'var(--ink)', 'font-size': '11.5', 'font-weight': '600', class: 'mono'
        }, endLabel));
      });

      stage.appendChild(svg);
    }

    U.renderTable(
      tableWrap,
      [
        { key: 'region', label: 'Region' },
        { key: 'childrenAtRisk', label: 'Total at risk', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
        { key: 'topRiskChildren', label: 'In Top-priority GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
        { key: 'otherRiskChildren', label: 'In Other GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
        { key: 'shareOfStateRisk', label: 'Share of state %', numeric: true, format: function (v) { return U.formatPct(v, 1); } }
      ],
      regions,
      { defaultSort: 'childrenAtRisk', defaultDir: 'desc' }
    );

    draw('absolute');
    U.initToggleGroup('sec07-toggle', function (btn) {
      draw(btn.getAttribute('data-mode'));
    });
  }

  global.FolioOverview = {
    render: renderOverviewSections
  };
})(window);

