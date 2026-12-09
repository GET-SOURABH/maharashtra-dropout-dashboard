(function (global) {
  'use strict';

  const U = global.FolioUtils;

  function renderOverviewSections(store) {
    if (!store.rankedGPs || !store.headlineKPIs) {
      ['sec01-stage', 'sec04-kpis', 'sec05-stage', 'sec06-stage', 'sec07-stage', 'sec08-stage', 'sec09-stage'].forEach(
        function (id) {
          U.renderSectionError(id, 'Primary dataset failed to load', store.errors.ranking || 'SECC_GP_Ranking.csv unavailable.');
        }
      );
      return;
    }

    renderSection01(store);
    renderSection04(store);
    renderSection05(store);
    renderSection06(store);
    renderSection07(store);
    renderSection08(store);
    renderSection09(store);
  }

  /* ========================================================================
     SECTION 01 — 400-Square Animated Unit Matrix (1 square ≈ 29,000 children)
     ======================================================================== */
  function renderSection01(store) {
    const stage = document.getElementById('sec01-stage');
    const tableWrap = document.getElementById('sec01-table-wrap');
    const topCallout = document.getElementById('sec01-top-callout');
    const unitLabel = document.getElementById('sec01-unit-label');
    const kpi = store.headlineKPIs;
    const regions = store.regionAggs;
    const districts = store.districtAggs;

    const totalChildren = kpi.childrenTotal;
    const totalAtRisk = kpi.childrenAtRisk;
    const likelyStay = totalChildren - totalAtRisk;
    const topGpRisk = kpi.topRiskChildren;
    const otherGpRisk = kpi.otherRiskChildren;
    const topOfRiskPct = (topGpRisk / totalAtRisk) * 100;

    if (unitLabel) {
      unitLabel.textContent = '1 square ≈ 29,000 children';
    }
    if (topCallout) {
      topCallout.textContent =
        'Focusing on ' + U.formatIndianNumber(kpi.topGPs) + ' Top GPs (20%) reaches ' +
        topOfRiskPct.toFixed(1) + '% of at-risk children.';
    }

    const W = 600;
    const H = 430;
    stage.innerHTML = '';
    const svg = U.svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': '400-square unit matrix of school-age children' });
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
        return rect._meta || null;
      });
      squaresLayer.appendChild(rect);
      rects.push(rect);
    }
    stage.appendChild(svg);

    function getGroups(mode) {
      if (mode === 'all') {
        return [{
          name: 'All Maharashtra',
          label: 'All Maharashtra · ' + U.formatIndianShort(totalChildren) + ' children aged 6–15 (100%)',
          subLabel: U.formatIndianShort(totalChildren) + ' children aged 6–15 (100%)',
          count: totalChildren,
          pct: 100,
          shareBasis: 'of all children 6–15',
          squares: 400,
          color: 'var(--unit-neutral)'
        }];
      }

      if (mode === 'at-risk') {
        const riskPct = (totalAtRisk / totalChildren) * 100;
        const stayPct = (likelyStay / totalChildren) * 100;
        const items = [
          {
            name: 'Likely to drop out',
            label: 'Likely to drop out · ' + U.formatIndianShort(totalAtRisk) + ' (' + riskPct.toFixed(1) + '%)',
            subLabel: U.formatIndianShort(totalAtRisk) + ' (' + riskPct.toFixed(1) + '%)',
            count: totalAtRisk,
            pct: riskPct,
            shareBasis: 'of children 6–15',
            color: U.TIER_COLORS['Top priority']
          },
          {
            name: 'Likely to stay',
            label: 'Likely to stay · ' + U.formatIndianShort(likelyStay) + ' (' + stayPct.toFixed(1) + '%)',
            subLabel: U.formatIndianShort(likelyStay) + ' (' + stayPct.toFixed(1) + '%)',
            count: likelyStay,
            pct: stayPct,
            shareBasis: 'of children 6–15',
            color: U.TIER_COLORS['Low priority']
          }
        ];
        const sqs = U.hamiltonApportion(items, 'count', 400);
        items.forEach(function (it, idx) { it.squares = sqs[idx]; });
        return items;
      }

      if (mode === 'top-gps') {
        const othOfRiskPct = (otherGpRisk / totalAtRisk) * 100;
        const stayPct = (likelyStay / totalChildren) * 100;
        const items = [
          {
            name: 'At risk in Top-priority GPs',
            label: 'At risk in Top-priority GPs · ' + U.formatIndianShort(topGpRisk) + ' (' + topOfRiskPct.toFixed(1) + '% of at-risk)',
            subLabel: U.formatIndianShort(topGpRisk) + ' (' + topOfRiskPct.toFixed(1) + '% of at-risk)',
            count: topGpRisk,
            pct: (topGpRisk / totalChildren) * 100,
            displayPct: topOfRiskPct,
            shareBasis: 'of at-risk children',
            color: U.TIER_COLORS['Top priority']
          },
          {
            name: 'At risk in other GPs',
            label: 'At risk in other GPs · ' + U.formatIndianShort(otherGpRisk) + ' (' + othOfRiskPct.toFixed(1) + '% of at-risk)',
            subLabel: U.formatIndianShort(otherGpRisk) + ' (' + othOfRiskPct.toFixed(1) + '% of at-risk)',
            count: otherGpRisk,
            pct: (otherGpRisk / totalChildren) * 100,
            displayPct: othOfRiskPct,
            shareBasis: 'of at-risk children',
            color: U.TIER_COLORS['Middle']
          },
          {
            name: 'Not at risk',
            label: 'Not at risk · ' + U.formatIndianShort(likelyStay) + ' (' + stayPct.toFixed(1) + '%)',
            subLabel: U.formatIndianShort(likelyStay) + ' (' + stayPct.toFixed(1) + '%)',
            count: likelyStay,
            pct: stayPct,
            displayPct: stayPct,
            shareBasis: 'of all children 6–15',
            color: U.TIER_COLORS['Low priority']
          }
        ];
        const sqs = U.hamiltonApportion(items, 'count', 400);
        items.forEach(function (it, idx) { it.squares = sqs[idx]; });
        return items;
      }

      if (mode === 'region') {
        const sorted = regions.slice().sort(function (a, b) { return b.childrenAtRisk - a.childrenAtRisk; });
        const sqs = U.hamiltonApportion(sorted, 'childrenAtRisk', 400);
        return sorted.map(function (r, idx) {
          const share = (r.childrenAtRisk / totalAtRisk) * 100;
          return {
            name: r.region,
            label: r.region + ' · ' + U.formatIndianShort(r.childrenAtRisk) + ' (' + share.toFixed(1) + '%)',
            subLabel: U.formatIndianShort(r.childrenAtRisk) + ' (' + share.toFixed(1) + '%)',
            count: r.childrenAtRisk,
            pct: share,
            shareBasis: 'of at-risk children',
            squares: sqs[idx],
            color: U.REGION_COLORS[r.region]
          };
        });
      }

      // Top 5 districts + Other 29 districts (at-risk children only)
      const sortedD = districts.slice().sort(function (a, b) { return b.childrenAtRisk - a.childrenAtRisk; });
      const top5 = sortedD.slice(0, 5);
      const rest = sortedD.slice(5);
      const restSum = rest.reduce(function (acc, d) { return acc + d.childrenAtRisk; }, 0);

      const items = top5.map(function (d) {
        const share = (d.childrenAtRisk / totalAtRisk) * 100;
        return {
          name: d.districtTitle,
          label: d.districtTitle + ' · ' + U.formatIndianShort(d.childrenAtRisk) + ' (' + share.toFixed(1) + '%)',
          subLabel: U.formatIndianShort(d.childrenAtRisk) + ' (' + share.toFixed(1) + '%)',
          count: d.childrenAtRisk,
          pct: share,
          shareBasis: 'of at-risk children',
          color: U.REGION_COLORS[d.region]
        };
      });
      const restShare = (restSum / totalAtRisk) * 100;
      items.push({
        name: 'Other 29 districts',
        label: 'Other 29 districts · ' + U.formatIndianShort(restSum) + ' (' + restShare.toFixed(1) + '%)',
        subLabel: U.formatIndianShort(restSum) + ' (' + restShare.toFixed(1) + '%)',
        count: restSum,
        pct: restShare,
        shareBasis: 'of at-risk children',
        color: 'var(--unit-neutral)'
      });
      const sqs = U.hamiltonApportion(items, 'count', 400);
      items.forEach(function (it, idx) { it.squares = sqs[idx]; });
      return items;
    }

    function placeBlock(g, cfg, sqIdxRef) {
      for (let i = 0; i < g.squares && sqIdxRef.val < 400; i++) {
        const r = rects[sqIdxRef.val++];
        const col = i % cfg.cols;
        const row = Math.floor(i / cfg.cols);
        r.setAttribute('width', cfg.size);
        r.setAttribute('height', cfg.size);
        r.setAttribute('fill', g.color);
        r.style.transform = 'translate(' + (cfg.x + col * cfg.pitch) + 'px, ' + (cfg.y + row * cfg.pitch) + 'px)';
        r._meta = {
          title: g.label,
          rows: [
            ['Children', U.formatIndianNumber(g.count) + ' (' + U.formatIndianShort(g.count) + ')'],
            ['Share', (g.displayPct !== undefined ? g.displayPct : g.pct).toFixed(1) + '% ' + g.shareBasis],
            ['Unit squares', g.squares + ' of 400']
          ]
        };
      }
    }

    function layout(mode) {
      const groups = getGroups(mode);
      labelsLayer.innerHTML = '';
      const sqIdxRef = { val: 0 };

      if (mode === 'all') {
        const startX = (W - 20 * 18) / 2;
        labelsLayer.appendChild(U.svgEl('text', {
          x: startX, y: 34, fill: 'var(--ink)', 'font-size': '13', 'font-weight': '600'
        }, groups[0].label));
        placeBlock(groups[0], { x: startX, y: 50, cols: 20, size: 15, pitch: 18 }, sqIdxRef);
      } else if (mode === 'at-risk') {
        const specs = [
          { x: 24, y: 62, cols: 12, size: 13, pitch: 15.5 },
          { x: 288, y: 62, cols: 14, size: 13, pitch: 15.5 }
        ];
        groups.forEach(function (g, idx) {
          const sp = specs[idx];
          labelsLayer.appendChild(U.svgEl('text', {
            x: sp.x, y: 42, fill: 'var(--ink)', 'font-size': '12', 'font-weight': '600'
          }, g.label));
          placeBlock(g, sp, sqIdxRef);
        });
      } else if (mode === 'top-gps') {
        const specs = [
          { x: 16, y: 68, cols: 6, size: 11.5, pitch: 13.7 },
          { x: 198, y: 68, cols: 10, size: 11.5, pitch: 13.7 },
          { x: 382, y: 68, cols: 14, size: 11.5, pitch: 13.7 }
        ];
        groups.forEach(function (g, idx) {
          const sp = specs[idx];
          labelsLayer.appendChild(U.svgEl('text', {
            x: sp.x, y: 34, fill: 'var(--ink)', 'font-size': '11.5', 'font-weight': '600'
          }, g.name));
          labelsLayer.appendChild(U.svgEl('text', {
            x: sp.x, y: 50, fill: 'var(--muted)', 'font-size': '10.2', class: 'mono'
          }, g.subLabel));
          placeBlock(g, sp, sqIdxRef);
        });
      } else if (mode === 'region') {
        const specs = [
          { x: 16, y: 42, cols: 12, size: 10, pitch: 12.2 },
          { x: 310, y: 42, cols: 12, size: 10, pitch: 12.2 },
          { x: 16, y: 174, cols: 12, size: 10, pitch: 12.2 },
          { x: 310, y: 174, cols: 12, size: 10, pitch: 12.2 },
          { x: 16, y: 306, cols: 12, size: 10, pitch: 12.2 }
        ];
        groups.forEach(function (g, idx) {
          const sp = specs[idx];
          labelsLayer.appendChild(U.svgEl('text', {
            x: sp.x, y: sp.y - 10, fill: 'var(--ink)', 'font-size': '11.5', 'font-weight': '600'
          }, g.label));
          placeBlock(g, sp, sqIdxRef);
        });
      } else {
        // Top 5 districts (5 small blocks on left) + Other 29 districts (large block on right)
        const specs = [
          { x: 16, y: 44, cols: 7, size: 11, pitch: 13.5 },
          { x: 180, y: 44, cols: 6, size: 11, pitch: 13.5 },
          { x: 16, y: 152, cols: 5, size: 11, pitch: 13.5 },
          { x: 180, y: 152, cols: 5, size: 11, pitch: 13.5 },
          { x: 16, y: 260, cols: 6, size: 11, pitch: 13.5 },
          { x: 356, y: 44, cols: 15, size: 11, pitch: 13.5 }
        ];
        groups.forEach(function (g, idx) {
          const sp = specs[idx];
          labelsLayer.appendChild(U.svgEl('text', {
            x: sp.x, y: sp.y - 10, fill: 'var(--ink)', 'font-size': '10.8', 'font-weight': '600'
          }, g.label));
          placeBlock(g, sp, sqIdxRef);
        });
      }

      // Render data table behind current view
      U.renderTable(
        tableWrap,
        [
          { key: 'name', label: 'Group' },
          { key: 'count', label: 'Children', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
          {
            key: 'countShort',
            label: 'Lakh / Crore',
            numeric: true,
            sortValue: function (r) { return r.count; },
            render: function (r) { return U.formatIndianShort(r.count); }
          },
          {
            key: 'pct',
            label: 'Share %',
            numeric: true,
            sortValue: function (r) { return r.displayPct !== undefined ? r.displayPct : r.pct; },
            format: function (_, r) { return U.formatPct(r.displayPct !== undefined ? r.displayPct : r.pct, 1); }
          },
          { key: 'squares', label: 'Unit squares (of 400)', numeric: true }
        ],
        groups,
        { defaultSort: null }
      );
    }

    layout('all');
    U.initToggleGroup('sec01-toggle', function (btn) {
      layout(btn.getAttribute('data-mode'));
    });
  }

  /* ========================================================================
     SECTION 04 — Key Numbers (was 02)
     ======================================================================== */
  function renderSection04(store) {
    const kpi = store.headlineKPIs;
    const container = document.getElementById('sec04-kpis');
    const tableWrap = document.getElementById('sec04-table-wrap');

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
     SECTION 05 — Geographic Distribution of Tiers (was 03)
     ======================================================================== */
  function renderSection05(store) {
    const stage = document.getElementById('sec05-stage');
    const sortableHost = document.getElementById('sec05-sortable-table');
    const tableWrap = document.getElementById('sec05-table-wrap');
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
     SECTION 06 — What a Top-Priority GP Looks Like (Paired Horizontal Bars)
     ======================================================================== */
  function renderSection06(store) {
    const stage = document.getElementById('sec06-stage');
    const tableWrap = document.getElementById('sec06-table-wrap');
    const headlineEl = document.getElementById('sec06-headline');
    const sourceEl = document.getElementById('sec06-source');
    const showMidBtn = document.getElementById('sec06-show-middle');
    const midLegend = document.getElementById('sec06-mid-legend');

    const fxMap = global.GP_FACTORS || {};
    let activeRegion = 'All';
    let showMiddle = false;

    const INDICATORS = [
      {
        key: 'v_nolit',
        lines: ['Families with no literate', 'adult (25+)'],
        label: 'Families with no literate adult (25+)',
        getVal: function (g, fx) { return fx && fx.v_nolit !== undefined ? Number(fx.v_nolit) : null; },
        headline: function (scope, topS, lowS) {
          return scope + 'Top GPs, ' + topS + ' of families have no literate adult, vs ' + lowS + ' in Low GPs.';
        }
      },
      {
        key: 'v_landless',
        lines: ['Landless, casual-labour', 'families'],
        label: 'Landless, casual-labour families',
        getVal: function (g, fx) { return fx && fx.v_landless !== undefined ? Number(fx.v_landless) : null; },
        headline: function (scope, topS, lowS) {
          return scope + 'Top GPs, ' + topS + ' of families are landless casual labourers, vs ' + lowS + ' in Low GPs.';
        }
      },
      {
        key: 'v_inc5',
        lines: ['Top earner earns under', '₹5,000/month'],
        label: 'Top earner earns under ₹5,000/month',
        getVal: function (g, fx) { return fx && fx.v_inc5 !== undefined ? Number(fx.v_inc5) : null; },
        headline: function (scope, topS, lowS) {
          return scope + 'Top GPs, ' + topS + ' of top earners make under ₹5,000/month, vs ' + lowS + ' in Low GPs.';
        }
      },
      {
        key: 'v_kucha',
        lines: ['One kucha room'],
        label: 'One kucha room',
        getVal: function (g, fx) { return fx && fx.v_kucha !== undefined ? Number(fx.v_kucha) : null; },
        headline: function (scope, topS, lowS) {
          return scope + 'Top GPs, ' + topS + ' of families live in one kucha room, vs ' + lowS + ' in Low GPs.';
        }
      },
      {
        key: 'v_female',
        lines: ['Female-headed', 'households'],
        label: 'Female-headed households',
        getVal: function (g, fx) { return fx && fx.v_female !== undefined ? Number(fx.v_female) : null; },
        headline: function (scope, topS, lowS) {
          return scope + 'Top GPs, ' + topS + ' of households are female-headed, vs ' + lowS + ' in Low GPs.';
        }
      },
      {
        key: 'v_rainfed',
        lines: ['Rainfed farm land'],
        label: 'Rainfed farm land',
        getVal: function (g, fx) { return fx && fx.v_rainfed !== undefined ? Number(fx.v_rainfed) : null; },
        headline: function (scope, topS, lowS) {
          return scope + 'Top GPs, ' + topS + ' of farm land is rainfed, vs ' + lowS + ' in Low GPs.';
        }
      },
      {
        key: 'st_share',
        lines: ['ST population share'],
        label: 'ST population share',
        getVal: function (g, fx) {
          if (g.stShare !== undefined && !Number.isNaN(g.stShare)) return g.stShare * 100;
          return fx && fx.v_st !== undefined ? Number(fx.v_st) : null;
        },
        headline: function (scope, topS, lowS) {
          return scope + 'Top GPs, ' + topS + ' of the population is ST, vs ' + lowS + ' in Low GPs.';
        }
      },
      {
        key: 'stopped',
        lines: ['People who stopped', 'school before Class 10'],
        label: 'People who stopped school before Class 10',
        getVal: function (g, fx) { return fx && fx.stopped !== undefined ? Number(fx.stopped) : null; },
        headline: function (scope, topS, lowS) {
          return scope + 'Top GPs, ' + topS + ' of school-goers stopped before Class 10, vs ' + lowS + ' in Low GPs.';
        }
      },
      {
        key: 'likely_dropout',
        lines: ['Likely dropout %'],
        label: 'Likely dropout %',
        getVal: function (g) { return g.likelyDropout; },
        headline: function (scope, topS, lowS) {
          return scope + 'Top GPs, modelled likely dropout reaches ' + topS + ', vs ' + lowS + ' in Low GPs.';
        }
      }
    ];

    function computeRows(region) {
      const subset = region === 'All'
        ? store.rankedGPs
        : store.rankedGPs.filter(function (g) { return g.region === region; });

      const byTier = {
        'Top priority': [],
        'Middle': [],
        'Low priority': []
      };
      subset.forEach(function (g) {
        if (byTier[g.priorityLevel]) byTier[g.priorityLevel].push(g);
      });

      const rows = INDICATORS.map(function (ind) {
        const medFor = function (tierName) {
          const vals = [];
          const list = byTier[tierName];
          for (let i = 0; i < list.length; i++) {
            const g = list[i];
            const v = ind.getVal(g, fxMap[g.gpCode]);
            if (v !== null && !Number.isNaN(v)) vals.push(v);
          }
          return U.median(vals);
        };
        const top = medFor('Top priority');
        const mid = medFor('Middle');
        const low = medFor('Low priority');
        return {
          ind: ind,
          label: ind.label,
          lines: ind.lines,
          top: top,
          mid: mid,
          low: low,
          gap: top - low,
          topN: byTier['Top priority'].length,
          midN: byTier['Middle'].length,
          lowN: byTier['Low priority'].length
        };
      });

      return { rows: rows, totalN: subset.length };
    }

    function draw() {
      const res = computeRows(activeRegion);
      const rows = res.rows;

      // Update headline automatically from the row with the biggest Top-vs-Low gap
      let best = rows[0];
      rows.forEach(function (r) {
        if (r.gap > best.gap) best = r;
      });
      const scopePrefix = activeRegion === 'All' ? 'In ' : ('In ' + activeRegion + ' ');
      if (headlineEl && best) {
        headlineEl.textContent = best.ind.headline(scopePrefix, best.top.toFixed(1) + '%', best.low.toFixed(1) + '%');
      }
      if (sourceEl) {
        sourceEl.textContent = activeRegion === 'All'
          ? 'Source: factors.js, SECC_Calc_GP.csv, SECC_GP_Ranking.csv · n = ' + U.formatIndianNumber(res.totalN)
          : 'Source: factors.js, SECC_Calc_GP.csv, SECC_GP_Ranking.csv · n = ' + U.formatIndianNumber(res.totalN) + ' (' + activeRegion + ')';
      }

      const W = 640;
      const padL = 178;
      const padR = 54;
      const padT = 12;
      const padB = 34;
      const barH = 12;
      const barGap = 3;
      const rowH = showMiddle ? 56 : 44;
      const H = padT + rows.length * rowH + padB;
      const chartW = W - padL - padR;
      const xScale = function (v) { return padL + (Math.max(0, Math.min(100, v)) / 100) * chartW; };

      stage.innerHTML = '';
      const svg = U.svgEl('svg', {
        viewBox: '0 0 ' + W + ' ' + H,
        role: 'img',
        'aria-label': 'Paired horizontal bar chart comparing median values across Top, Middle, and Low priority GPs'
      });

      // X-axis gridlines & 0–100% ticks
      [0, 25, 50, 75, 100].forEach(function (tick) {
        const x = xScale(tick);
        svg.appendChild(U.svgEl('line', {
          x1: x, y1: padT, x2: x, y2: padT + rows.length * rowH - 6,
          stroke: 'var(--hairline)', 'stroke-width': tick === 0 ? '1.4' : '1',
          'stroke-dasharray': tick === 0 ? 'none' : '2,3'
        }));
        svg.appendChild(U.svgEl('text', {
          x: x, y: padT + rows.length * rowH + 14,
          fill: 'var(--muted)', 'font-size': '10.5', 'text-anchor': 'middle', class: 'mono'
        }, tick + '%'));
      });

      rows.forEach(function (r, idx) {
        const y0 = padT + idx * rowH;

        // Subtle row separator hairline
        if (idx > 0) {
          svg.appendChild(U.svgEl('line', {
            x1: 0, y1: y0 - 4, x2: W - padR + 40, y2: y0 - 4,
            stroke: 'var(--hairline)', 'stroke-width': '0.7', opacity: '0.6'
          }));
        }

        // Row label (1 or 2 lines)
        const blockH = showMiddle ? (barH * 3 + barGap * 2) : (barH * 2 + barGap);
        const centerY = y0 + blockH / 2 + 2;
        if (r.lines.length === 1) {
          svg.appendChild(U.svgEl('text', {
            x: padL - 10, y: centerY + 3,
            fill: 'var(--ink)', 'font-size': '11.5', 'font-weight': '500', 'text-anchor': 'end'
          }, r.lines[0]));
        } else {
          svg.appendChild(U.svgEl('text', {
            x: padL - 10, y: centerY - 3,
            fill: 'var(--ink)', 'font-size': '11.3', 'font-weight': '500', 'text-anchor': 'end'
          }, r.lines[0]));
          svg.appendChild(U.svgEl('text', {
            x: padL - 10, y: centerY + 11,
            fill: 'var(--ink)', 'font-size': '11.3', 'font-weight': '500', 'text-anchor': 'end'
          }, r.lines[1]));
        }

        const bars = [
          { tier: 'Top priority', val: r.top, n: r.topN, color: U.TIER_COLORS['Top priority'] }
        ];
        if (showMiddle) {
          bars.push({ tier: 'Middle', val: r.mid, n: r.midN, color: U.TIER_COLORS['Middle'] });
        }
        bars.push({ tier: 'Low priority', val: r.low, n: r.lowN, color: U.TIER_COLORS['Low priority'] });

        bars.forEach(function (b, bIdx) {
          const by = y0 + bIdx * (barH + barGap);
          const bw = Math.max(1.5, xScale(b.val) - padL);
          const rect = U.svgEl('rect', {
            x: padL, y: by, width: bw, height: barH, fill: b.color
          });
          U.bindTooltip(rect, function () {
            return {
              title: r.label + ' — ' + b.tier,
              rows: [
                ['Scope', activeRegion === 'All' ? 'Maharashtra (All)' : activeRegion],
                ['Median value', b.val.toFixed(1) + '%'],
                ['GPs in tier', U.formatIndianNumber(b.n)],
                ['Top − Low gap', (r.gap >= 0 ? '+' : '') + r.gap.toFixed(1) + ' pp']
              ]
            };
          });
          svg.appendChild(rect);

          svg.appendChild(U.svgEl('text', {
            x: padL + bw + 6,
            y: by + barH - 2,
            fill: 'var(--ink)',
            'font-size': '10.2',
            'font-weight': b.tier === 'Top priority' ? '600' : '500',
            class: 'mono'
          }, b.val.toFixed(1) + '%'));
        });
      });

      stage.appendChild(svg);

      U.renderTable(
        tableWrap,
        [
          { key: 'label', label: 'Indicator' },
          { key: 'top', label: 'Top priority (%)', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
          { key: 'mid', label: 'Middle (%)', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
          { key: 'low', label: 'Low priority (%)', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
          {
            key: 'gap',
            label: 'Top–Low gap (pp)',
            numeric: true,
            format: function (v) { return (v >= 0 ? '+' : '') + v.toFixed(1); }
          }
        ],
        rows,
        { defaultSort: null }
      );
    }

    draw();

    U.initToggleGroup('sec06-region-toggle', function (btn) {
      activeRegion = btn.getAttribute('data-region');
      draw();
    });

    if (showMidBtn) {
      showMidBtn.addEventListener('click', function () {
        showMiddle = !showMiddle;
        showMidBtn.classList.toggle('is-active', showMiddle);
        showMidBtn.setAttribute('aria-pressed', String(showMiddle));
        if (midLegend) midLegend.hidden = !showMiddle;
        draw();
      });
    }
  }

  /* ========================================================================
     SECTION 07 — Risk Profiling Across Regions (Tall Bars + Rotated %) (was 05)
     ======================================================================== */
  function renderSection07(store) {
    const stage = document.getElementById('sec07-stage');
    const sourceEl = document.getElementById('sec07-source');
    const tableWrap = document.getElementById('sec07-table-wrap');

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
    U.initToggleGroup('sec07-region-toggle', function (btn) {
      draw(btn.getAttribute('data-region'));
    });
  }

  /* ========================================================================
     SECTION 08 — Decile Trend (was 06)
     ======================================================================== */
  function renderSection08(store) {
    const stage = document.getElementById('sec08-stage');
    const tableWrap = document.getElementById('sec08-table-wrap');
    const callout = document.getElementById('sec08-callout');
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
     SECTION 09 — Children at Risk by Region (Absolute / Share of Total) (was 07)
     ======================================================================== */
  function renderSection09(store) {
    const stage = document.getElementById('sec09-stage');
    const tableWrap = document.getElementById('sec09-table-wrap');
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
    U.initToggleGroup('sec09-toggle', function (btn) {
      draw(btn.getAttribute('data-mode'));
    });
  }

  global.FolioOverview = {
    render: renderOverviewSections
  };
})(window);

