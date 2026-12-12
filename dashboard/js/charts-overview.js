(function (global) {
  'use strict';

  const U = global.FolioUtils;

  function renderOverviewSections(store) {
    if (!store.rankedGPs || !store.headlineKPIs) {
      ['sec01-stage', 'sec01-kpis', 'sec05-stage', 'sec06-stage', 'sec07-stage'].forEach(
        function (id) {
          U.renderSectionError(id, 'Primary dataset failed to load', store.errors.ranking || 'SECC_GP_Ranking.csv unavailable.');
        }
      );
      return;
    }

    renderSection01(store);
    renderSection05(store);
    renderSection06(store);
    renderSection07(store);
  }

  /* ========================================================================
     SECTION 01 — 400-Square Animated Unit Matrix (1 square ≈ 29,000 children)
     ======================================================================== */
  function renderSection01(store) {
    const stage = document.getElementById('sec01-stage');
    const tableWrap = document.getElementById('sec01-table-wrap');
    const topCallout = document.getElementById('sec01-top-callout');
    const unitLabel = document.getElementById('sec01-unit-label');
    const captionEl = document.getElementById('sec01-caption');
    const sourceEl = document.getElementById('sec01-source');
    const kpi = store.headlineKPIs;
    const regions = store.regionAggs;
    const districts = store.districtAggs;

    const totalChildren = kpi.childrenTotal;
    const totalAtRisk = kpi.childrenAtRisk;
    const likelyStay = totalChildren - totalAtRisk;
    const topGpRisk = kpi.topRiskChildren;
    const otherGpRisk = kpi.otherRiskChildren;
    const topOfRiskPct = (topGpRisk / totalAtRisk) * 100;
    const totalSquares = 400;
    const perSquareRaw = totalChildren / totalSquares;
    const perSquareApprox = perSquareRaw >= 1000 ? Math.round(perSquareRaw / 1000) * 1000 : Math.round(perSquareRaw);
    const totalShort = U.formatIndianShort(totalChildren);
    const perSquareText = U.formatIndianNumber(perSquareApprox);

    if (unitLabel) {
      unitLabel.textContent = '1 square ≈ ' + perSquareText + ' children';
    }
    if (captionEl) {
      captionEl.textContent =
        'FIG. 01 — ' + totalShort + ' children aged 6–15 (' + totalSquares + ' squares, 1 square ≈ ' + perSquareText + ' children)';
    }
    if (sourceEl) {
      sourceEl.textContent =
        'Source: SECC_GP_Ranking.csv · n = ' + U.formatIndianNumber(kpi.gpCount) + ' GPs';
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
          const pctTop = (r.topRiskChildren / r.childrenAtRisk) * 100;
          return {
            name: r.region,
            label: r.region + ' · ' + U.formatIndianShort(r.childrenAtRisk) + ' (' + share.toFixed(1) + '%)',
            subLabel: U.formatIndianShort(r.childrenAtRisk) + ' (' + share.toFixed(1) + '%)',
            count: r.childrenAtRisk,
            topRiskChildren: r.topRiskChildren,
            otherRiskChildren: r.otherRiskChildren,
            pctInTopGPs: pctTop,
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
        r.setAttribute('stroke', g.color === U.TIER_COLORS['Middle'] ? 'rgba(22, 22, 29, 0.25)' : 'none');
        r.setAttribute('stroke-width', g.color === U.TIER_COLORS['Middle'] ? '0.6' : '0');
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
      if (mode === 'region') {
        U.renderTable(
          unitTableHost,
          [
            { key: 'name', label: 'Region' },
            { key: 'count', label: 'Children at risk', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
            { key: 'topRiskChildren', label: 'in Top-priority GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
            { key: 'otherRiskChildren', label: 'in other GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
            { key: 'pctInTopGPs', label: '% in Top GPs', numeric: true, format: function (v) { return U.formatPct(v, 1); } },
            {
              key: 'pct',
              label: 'Share of state %',
              numeric: true,
              format: function (_, r) { return U.formatPct(r.pct, 1); }
            },
            { key: 'squares', label: 'Unit squares (of 400)', numeric: true }
          ],
          groups,
          {
            defaultSort: null,
            footerRow: {
              name: 'All Maharashtra',
              count: totalAtRisk,
              topRiskChildren: topGpRisk,
              otherRiskChildren: otherGpRisk,
              pctInTopGPs: topOfRiskPct,
              pct: 100,
              squares: 400
            }
          }
        );
      } else {
        U.renderTable(
          unitTableHost,
          [
            {
              key: 'name',
              label: 'Group',
              render: function (r) {
                const span = U.htmlEl('span', 'district-tag');
                const dot = U.htmlEl('span', 'reg-dot');
                dot.style.background = r.color;
                if (r.color === U.TIER_COLORS['Middle']) {
                  dot.style.border = '1px solid rgba(22, 22, 29, 0.45)';
                }
                span.appendChild(dot);
                span.appendChild(document.createTextNode(r.name));
                return span;
              }
            },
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
    }

    const kpiContainer = document.getElementById('sec01-kpis');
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

    if (kpiContainer) {
      kpiContainer.innerHTML = '';
      cards.forEach(function (c) {
        const cell = U.htmlEl('div', 'kpi-cell');
        cell.appendChild(U.htmlEl('div', 'kpi-value', c.val));
        cell.appendChild(U.htmlEl('div', 'kpi-label', c.label));
        cell.appendChild(U.htmlEl('div', 'kpi-sub', c.sub));
        cell.appendChild(U.htmlEl('div', 'kpi-src', 'Source: ' + c.src));
        kpiContainer.appendChild(cell);
      });
    }

    tableWrap.innerHTML = '';
    const unitTableHost = document.createElement('div');
    const kpiSubhead = U.htmlEl('div', 'subtable-label mono sec01-table-subhead', 'Statewide control totals (SECC_GP_Ranking.csv)');
    const kpiTableHost = document.createElement('div');
    tableWrap.appendChild(unitTableHost);
    tableWrap.appendChild(kpiSubhead);
    tableWrap.appendChild(kpiTableHost);

    const controlRows = [
      { metric: 'Ranked Gram Panchayats', value: U.formatIndianNumber(kpi.gpCount), detail: kpi.districtCount + ' districts, ' + kpi.blockCount + ' blocks' },
      { metric: 'Children aged 6–15', value: U.formatIndianNumber(kpi.childrenTotal), detail: U.formatIndianShort(kpi.childrenTotal) },
      { metric: 'Estimated children at risk', value: U.formatIndianNumber(kpi.childrenAtRisk), detail: kpi.riskRate.toFixed(1) + '% of children 6–15' },
      { metric: 'Top priority GPs', value: U.formatIndianNumber(kpi.topGPs), detail: U.formatIndianNumber(kpi.topRiskChildren) + ' children at risk' },
      { metric: 'Middle priority GPs', value: U.formatIndianNumber(kpi.midGPs), detail: ((kpi.midGPs / kpi.gpCount) * 100).toFixed(1) + '% of GPs' },
      { metric: 'Low priority GPs', value: U.formatIndianNumber(kpi.lowGPs), detail: ((kpi.lowGPs / kpi.gpCount) * 100).toFixed(1) + '% of GPs' }
    ];

    U.renderTable(
      kpiTableHost,
      [
        { key: 'metric', label: 'Control metric', sortable: false },
        { key: 'value', label: 'Exact total', numeric: true, sortable: false },
        { key: 'detail', label: 'Note', sortable: false }
      ],
      controlRows
    );

    layout('all');
    U.initToggleGroup('sec01-toggle', function (btn) {
      layout(btn.getAttribute('data-mode'));
    });
  }

  /* ========================================================================
     SECTION 04 — Geographic Distribution of Tiers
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
        { label: 'Middle', pct: r.pctMid, count: r.mid, color: U.TIER_COLORS['Middle'], textColor: '#16161D' },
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
     SECTION 07 — Risk Profiling Across Regions (100% Stacked Horizontal Bars)
     ======================================================================== */
  function renderSection07(store) {
    const stage = document.getElementById('sec07-stage');
    const headlineEl = document.getElementById('sec07-headline');
    const top10CardEl = document.getElementById('sec07-top10-card');
    const topHost = document.getElementById('sec07-top-districts');
    const sourceEl = document.getElementById('sec07-source');
    const tableWrap = document.getElementById('sec07-table-wrap');

    const regionRows = store.regionAggs
      .map(function (r) {
        return {
          label: r.region,
          region: r.region,
          isState: false,
          total: r.gps,
          high: r.bands.high,
          moderate: r.bands.moderate,
          low: r.bands.low,
          highPct: (r.bands.high / r.gps) * 100,
          modPct: (r.bands.moderate / r.gps) * 100,
          lowPct: (r.bands.low / r.gps) * 100
        };
      })
      .sort(function (a, b) { return b.highPct - a.highPct; });

    const bAll = store.riskBandsAll;
    const stateRow = {
      label: 'All Maharashtra',
      region: 'Maharashtra',
      isState: true,
      total: bAll.total,
      high: bAll.high,
      moderate: bAll.moderate,
      low: bAll.low,
      highPct: (bAll.high / bAll.total) * 100,
      modPct: (bAll.moderate / bAll.total) * 100,
      lowPct: (bAll.low / bAll.total) * 100
    };

    const highestReg = regionRows[0];
    const lowestReg = regionRows[regionRows.length - 1];
    if (headlineEl && highestReg && lowestReg) {
      headlineEl.textContent =
        'In ' + highestReg.label + ', ' + highestReg.highPct.toFixed(1) + '% of GPs are high-risk (over 50% likely dropout). ' +
        'In ' + lowestReg.label + ', it\'s only ' + lowestReg.highPct.toFixed(1) + '%.';
    }
    if (sourceEl) {
      sourceEl.textContent = 'Source: SECC_GP_Ranking.csv · n = ' + U.formatIndianNumber(stateRow.total);
    }

    const chartRows = regionRows.concat([stateRow]);
    const W = 650;
    const padL = 166;
    const padR = 94;
    const barH = 30;
    const rowGap = 14;
    const dividerGap = 18;
    const topY = 26;
    const barMaxW = W - padL - padR;
    const H = topY + regionRows.length * (barH + rowGap) + dividerGap + barH + 14;

    stage.innerHTML = '';
    const svg = U.svgEl('svg', {
      viewBox: '0 0 ' + W + ' ' + H,
      role: 'img',
      'aria-label': 'Share of GPs by likely dropout band across Maharashtra regions'
    });

    svg.appendChild(U.svgEl('text', {
      x: padL, y: 14, fill: 'var(--muted)', 'font-size': '9.5', class: 'mono'
    }, 'High (>50%) first →'));
    svg.appendChild(U.svgEl('text', {
      x: padL + barMaxW + 10, y: 14, fill: 'var(--muted)', 'font-size': '9.5', class: 'mono'
    }, 'High-risk'));

    chartRows.forEach(function (r, idx) {
      const y = topY + idx * (barH + rowGap) + (r.isState ? dividerGap : 0);

      if (r.isState) {
        const prevY = topY + (idx - 1) * (barH + rowGap);
        const divY = prevY + barH + (rowGap + dividerGap) / 2;
        svg.appendChild(U.svgEl('line', {
          x1: 0, y1: divY, x2: W, y2: divY,
          stroke: 'var(--hairline)', 'stroke-width': '1.2'
        }));
        svg.appendChild(U.svgEl('rect', {
          x: 3, y: y + barH / 2 - 4, width: 8, height: 8,
          fill: 'var(--ink)'
        }));
      } else {
        svg.appendChild(U.svgEl('circle', {
          cx: 7, cy: y + barH / 2, r: 4.5,
          fill: U.REGION_COLORS[r.region]
        }));
      }

      svg.appendChild(U.svgEl('text', {
        x: 18, y: y + barH / 2 + 4,
        fill: 'var(--ink)',
        'font-size': '12.5',
        'font-weight': r.isState ? '700' : '600'
      }, r.label));

      const barGroup = U.svgEl('g', { style: 'cursor: pointer;' });
      const segs = [
        { label: 'High (>50%)', pct: r.highPct, count: r.high, color: U.TIER_COLORS['Top priority'], textColor: '#FFFFFF' },
        { label: 'Moderate (35–50%)', pct: r.modPct, count: r.moderate, color: U.TIER_COLORS['Middle'], textColor: '#16161D' },
        { label: 'Low (<35%)', pct: r.lowPct, count: r.low, color: U.TIER_COLORS['Low priority'], textColor: '#16161D' }
      ];

      let curX = padL;
      segs.forEach(function (seg) {
        const w = (seg.pct / 100) * barMaxW;
        barGroup.appendChild(U.svgEl('rect', {
          x: curX,
          y: y,
          width: w,
          height: barH,
          fill: seg.color,
          stroke: 'var(--surface)',
          'stroke-width': '1'
        }));
        if (w >= 36) {
          barGroup.appendChild(U.svgEl('text', {
            x: curX + w / 2,
            y: y + barH / 2 + 4,
            fill: seg.textColor,
            'font-size': '10.5',
            'font-weight': '600',
            'text-anchor': 'middle',
            'pointer-events': 'none',
            class: 'mono'
          }, seg.pct.toFixed(1) + '%'));
        }
        curX += w;
      });

      U.bindTooltip(barGroup, function () {
        return {
          title: r.label + ' (' + U.formatIndianNumber(r.total) + ' GPs)',
          rows: [
            ['High (>50%)', U.formatIndianNumber(r.high) + ' (' + r.highPct.toFixed(1) + '%)'],
            ['Moderate (35–50%)', U.formatIndianNumber(r.moderate) + ' (' + r.modPct.toFixed(1) + '%)'],
            ['Low (<35%)', U.formatIndianNumber(r.low) + ' (' + r.lowPct.toFixed(1) + '%)']
          ]
        };
      });
      svg.appendChild(barGroup);

      svg.appendChild(U.svgEl('text', {
        x: padL + barMaxW + 10,
        y: y + barH / 2 + 4,
        fill: 'var(--ink)',
        'font-size': '11',
        'font-weight': r.isState ? '700' : '600',
        class: 'mono'
      }, U.formatIndianNumber(r.high) + ' GPs'));
    });

    stage.appendChild(svg);

    // Top 10% vs Bottom 10% by Priority score card above top-5 districts list
    const deciles = store.deciles || [];
    const bot10 = deciles[0] || null;
    const top10 = deciles[deciles.length - 1] || null;
    if (top10CardEl && top10 && bot10) {
      top10CardEl.innerHTML = '';
      top10CardEl.appendChild(U.htmlEl('div', 'stat-card-val sec07-stat-val', top10.avgDropout.toFixed(1) + '%'));
      top10CardEl.appendChild(
        U.htmlEl(
          'div',
          'stat-card-label',
          'Average likely dropout in the top 10% of GPs (≈' +
            U.formatIndianNumber(top10.count) +
            ' GPs), vs ' +
            bot10.avgDropout.toFixed(1) +
            '% in the bottom 10%.'
        )
      );
    }

    // Top 5 districts by % of GPs over 50%
    if (topHost) {
      topHost.innerHTML = '';
      topHost.appendChild(U.htmlEl('div', 'subtable-label mono', 'Districts with the most high-risk GPs'));
      const list = U.htmlEl('div', 'sec07-top-list');
      const topDistricts = store.districtAggs
        .slice()
        .sort(function (a, b) {
          if (b.highBandPct !== a.highBandPct) return b.highBandPct - a.highBandPct;
          return b.bands.high - a.bands.high;
        })
        .slice(0, 5);

      topDistricts.forEach(function (d) {
        const row = U.htmlEl('div', 'sec07-top-row');

        const name = U.htmlEl('span', 'sec07-top-name');
        const dot = U.htmlEl('span', 'reg-dot');
        dot.style.background = U.REGION_COLORS[d.region];
        name.appendChild(dot);
        name.appendChild(document.createTextNode(d.districtTitle));
        row.appendChild(name);

        const track = U.htmlEl('div', 'sec07-top-track');
        const fill = U.htmlEl('div', 'sec07-top-fill');
        fill.style.width = Math.min(100, d.highBandPct).toFixed(1) + '%';
        track.appendChild(fill);
        row.appendChild(track);

        const stat = U.htmlEl('span', 'sec07-top-stat mono');
        const pctB = document.createElement('strong');
        pctB.textContent = d.highBandPct.toFixed(1) + '%';
        stat.appendChild(pctB);
        stat.appendChild(document.createTextNode(' '));
        const cntSpan = U.htmlEl('span', 'sec07-top-count', '(' + U.formatIndianNumber(d.bands.high) + ' GPs)');
        stat.appendChild(cntSpan);
        row.appendChild(stat);

        U.bindTooltip(row, function () {
          return {
            title: d.districtTitle + ' (' + d.region + ')',
            rows: [
              ['High (>50%)', U.formatIndianNumber(d.bands.high) + ' (' + d.highBandPct.toFixed(1) + '%)'],
              ['Moderate (35–50%)', U.formatIndianNumber(d.bands.moderate) + ' (' + d.modBandPct.toFixed(1) + '%)'],
              ['Low (<35%)', U.formatIndianNumber(d.bands.low) + ' (' + d.lowBandPct.toFixed(1) + '%)'],
              ['Total GPs', U.formatIndianNumber(d.gps)]
            ]
          };
        });

        list.appendChild(row);
      });
      topHost.appendChild(list);
    }

    // Show data table: Regions (sum = 27,665) + Top/Bottom 10% rows + All 34 Districts (sum = 27,665)
    tableWrap.innerHTML = '';

    const regBlock = U.htmlEl('div', 'sec07-table-block');
    regBlock.appendChild(U.htmlEl('div', 'subtable-label mono', 'By region (sum = ' + U.formatIndianNumber(stateRow.total) + ' GPs)'));
    const regTableHost = document.createElement('div');
    regBlock.appendChild(regTableHost);
    tableWrap.appendChild(regBlock);

    const bandMetricCols = [
      { key: 'total', label: 'Total GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
      { key: 'highPct', label: 'High (>50%)', numeric: true, format: function (v, r) { return U.formatIndianNumber(r.high) + ' (' + v.toFixed(1) + '%)'; } },
      { key: 'modPct', label: 'Moderate (35–50%)', numeric: true, format: function (v, r) { return U.formatIndianNumber(r.moderate) + ' (' + v.toFixed(1) + '%)'; } },
      { key: 'lowPct', label: 'Low (<35%)', numeric: true, format: function (v, r) { return U.formatIndianNumber(r.low) + ' (' + v.toFixed(1) + '%)'; } }
    ];

    U.renderTable(
      regTableHost,
      [{ key: 'label', label: 'Region' }].concat(bandMetricCols),
      regionRows,
      { defaultSort: 'highPct', defaultDir: 'desc', footerRow: stateRow }
    );

    if (top10 && bot10) {
      const extBlock = U.htmlEl('div', 'sec07-table-block');
      extBlock.appendChild(U.htmlEl('div', 'subtable-label mono', 'Top 10% vs bottom 10% of GPs (sorted by Priority score)'));
      const extTableHost = document.createElement('div');
      extBlock.appendChild(extTableHost);
      tableWrap.appendChild(extBlock);

      const extRows = [
        { label: 'Top 10% by Priority score', dec: top10 },
        { label: 'Bottom 10% by Priority score', dec: bot10 }
      ].map(function (item) {
        const d = item.dec;
        return {
          label: item.label,
          total: d.count,
          avgDropout: d.avgDropout,
          high: d.high,
          moderate: d.moderate,
          low: d.low,
          highPct: (d.high / d.count) * 100,
          modPct: (d.moderate / d.count) * 100,
          lowPct: (d.low / d.count) * 100
        };
      });

      U.renderTable(
        extTableHost,
        [
          { key: 'label', label: 'Priority decile slice', sortable: false },
          { key: 'avgDropout', label: 'Avg dropout %', numeric: true, sortable: false, format: function (v) { return v.toFixed(1) + '%'; } }
        ].concat(bandMetricCols.map(function (c) {
          return Object.assign({}, c, { sortable: false });
        })),
        extRows,
        { defaultSort: null }
      );
    }

    const distBlock = U.htmlEl('div', 'sec07-table-block');
    distBlock.appendChild(U.htmlEl('div', 'subtable-label mono', 'By district (' + store.districtAggs.length + ' districts · sum = ' + U.formatIndianNumber(stateRow.total) + ' GPs)'));
    const distTableHost = document.createElement('div');
    distBlock.appendChild(distTableHost);
    tableWrap.appendChild(distBlock);

    const distRows = store.districtAggs.map(function (d) {
      return {
        districtTitle: d.districtTitle,
        region: d.region,
        total: d.gps,
        high: d.bands.high,
        moderate: d.bands.moderate,
        low: d.bands.low,
        highPct: d.highBandPct,
        modPct: d.modBandPct,
        lowPct: d.lowBandPct
      };
    });

    U.renderTable(
      distTableHost,
      [{ key: 'districtTitle', label: 'District' }, { key: 'region', label: 'Region' }].concat(bandMetricCols),
      distRows,
      {
        defaultSort: 'highPct',
        defaultDir: 'desc',
        footerRow: {
          districtTitle: 'All Maharashtra (34 districts)',
          region: 'Statewide',
          total: stateRow.total,
          high: stateRow.high,
          moderate: stateRow.moderate,
          low: stateRow.low,
          highPct: stateRow.highPct,
          modPct: stateRow.modPct,
          lowPct: stateRow.lowPct
        }
      }
    );
  }

  global.FolioOverview = {
    render: renderOverviewSections
  };
})(window);

