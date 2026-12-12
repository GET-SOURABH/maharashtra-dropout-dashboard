(function (global) {
  'use strict';

  const U = global.FolioUtils;

  function renderOverviewSections(store) {
    if (!store.rankedGPs || !store.headlineKPIs) {
      ['sec01-stage', 'sec01-kpis', 'sec06-stage', 'sec07-stage'].forEach(
        function (id) {
          U.renderSectionError(id, 'Primary dataset failed to load', store.errors.ranking || 'SECC_GP_Ranking.csv unavailable.');
        }
      );
      return;
    }

    renderSection01(store);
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
        'Focusing on ' + U.formatIndianNumber(kpi.topGPs) + ' High-vulnerability GPs (20%) reaches ' +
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
            name: 'At risk in High-vulnerability GPs',
            label: 'At risk in High-vulnerability GPs · ' + U.formatIndianShort(topGpRisk) + ' (' + topOfRiskPct.toFixed(1) + '% of at-risk)',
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

      // Render unified sortable summary table behind current view
      const isDistrictMode = mode === 'top-districts';
      let tableRows;
      if (isDistrictMode) {
        const sortedD = districts.slice().sort(function (a, b) { return b.childrenAtRisk - a.childrenAtRisk; });
        const top5 = sortedD.slice(0, 5);
        const rest = sortedD.slice(5);
        const restGps = rest.reduce(function (acc, d) { return acc + d.gps; }, 0);
        const restRisk = rest.reduce(function (acc, d) { return acc + d.childrenAtRisk; }, 0);
        const restTopRisk = rest.reduce(function (acc, d) { return acc + d.topRiskChildren; }, 0);

        tableRows = top5.map(function (d) {
          return {
            name: d.districtTitle,
            gps: d.gps,
            childrenAtRisk: d.childrenAtRisk,
            sharePct: (d.childrenAtRisk / totalAtRisk) * 100,
            topRiskChildren: d.topRiskChildren,
            pctInTopGPs: d.childrenAtRisk > 0 ? (d.topRiskChildren / d.childrenAtRisk) * 100 : 0
          };
        });
        tableRows.push({
          name: 'Other ' + rest.length + ' districts',
          gps: restGps,
          childrenAtRisk: restRisk,
          sharePct: (restRisk / totalAtRisk) * 100,
          topRiskChildren: restTopRisk,
          pctInTopGPs: restRisk > 0 ? (restTopRisk / restRisk) * 100 : 0
        });
      } else {
        const sortedR = regions.slice().sort(function (a, b) { return b.childrenAtRisk - a.childrenAtRisk; });
        tableRows = sortedR.map(function (r) {
          return {
            name: r.region,
            gps: r.gps,
            childrenAtRisk: r.childrenAtRisk,
            sharePct: (r.childrenAtRisk / totalAtRisk) * 100,
            topRiskChildren: r.topRiskChildren,
            pctInTopGPs: r.childrenAtRisk > 0 ? (r.topRiskChildren / r.childrenAtRisk) * 100 : 0
          };
        });
      }

      U.renderTable(
        tableWrap,
        [
          { key: 'name', label: isDistrictMode ? 'District' : 'Region' },
          { key: 'gps', label: 'GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
          { key: 'childrenAtRisk', label: 'Children at risk', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
          {
            key: 'sharePct',
            label: 'Share of state %',
            numeric: true,
            format: function (v, r) { return r && r._isTotal ? '100%' : U.formatPct(v, 1); }
          },
          { key: 'topRiskChildren', label: 'In High-vulnerability GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
          { key: 'pctInTopGPs', label: '% in High GPs', numeric: true, format: function (v) { return U.formatPct(v, 1); } }
        ],
        tableRows,
        {
          tableClass: 'sec01-summary-table',
          defaultSort: isDistrictMode ? null : 'childrenAtRisk',
          defaultDir: 'desc',
          footerRow: {
            _isTotal: true,
            name: 'All Maharashtra',
            gps: kpi.gpCount,
            childrenAtRisk: totalAtRisk,
            sharePct: 100,
            topRiskChildren: topGpRisk,
            pctInTopGPs: topOfRiskPct
          }
        }
      );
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
        label: 'High-vulnerability GPs',
        sub: U.formatIndianNumber(kpi.topRiskChildren) + ' at-risk children inside top 20%',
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

    layout('all');
    U.initToggleGroup('sec01-toggle', function (btn) {
      layout(btn.getAttribute('data-mode'));
    });
  }

  /* ========================================================================
     SECTION 04 — What a High-Vulnerability GP Looks Like (Group Totals)
     ======================================================================== */
  function renderSection06(store) {
    const stage = document.getElementById('sec06-stage');
    const tableWrap = document.getElementById('sec06-table-wrap');
    const headlineEl = document.getElementById('sec06-headline');
    const sourceEl = document.getElementById('sec06-source');
    const showMidBtn = document.getElementById('sec06-show-middle');
    const midLegend = document.getElementById('sec06-mid-legend');

    if (!store.rawCountsAvailable) {
      U.renderSectionError(
        stage,
        'Raw GP input counts unavailable',
        store.errors.inputVillage || store.errors.inputGp || store.errors.calcGp ||
          'SECC_Input_Village.csv / SECC_Input_GP.csv / SECC_Calc_GP.csv failed to load.'
      );
      return;
    }

    let activeRegion = 'All';
    let showMiddle = true;

    if (showMidBtn) {
      showMidBtn.classList.toggle('is-active', showMiddle);
      showMidBtn.setAttribute('aria-pressed', String(showMiddle));
    }
    if (midLegend) {
      midLegend.hidden = !showMiddle;
    }

    const INDICATORS = [
      {
        key: 'v_inc5',
        lines: ['Households earning under', '₹5,000/month'],
        label: 'Households earning under ₹5,000/month',
        unit: 'households',
        getCounts: function (g) {
          return g.raw ? { num: g.raw.inc5Hh, den: g.raw.totalHh } : null;
        },
        headline: function (scope, topS, lowS) {
          return topS + ' of households in ' + scope + 'high-vulnerability GPs earn under ₹5,000/month, vs ' + lowS + ' in low-vulnerability GPs.';
        }
      },
      {
        key: 'st_share',
        lines: ['People who are ST'],
        label: 'People who are ST',
        unit: 'people',
        getCounts: function (g) {
          return g.popTotal > 0 ? { num: g.popSt || 0, den: g.popTotal } : null;
        },
        headline: function (scope, topS, lowS) {
          return topS + ' of people in ' + scope + 'high-vulnerability GPs are ST, vs ' + lowS + ' in low-vulnerability GPs.';
        }
      },
      {
        key: 'stopped',
        lines: ['Of people who went to school,', '% who stopped before Class 10'],
        label: 'Of people who went to school, % who stopped before Class 10',
        unit: 'school-goers',
        getCounts: function (g) {
          return g.wentToSchool > 0 ? { num: g.stoppedBefore10 || 0, den: g.wentToSchool } : null;
        },
        headline: function (scope, topS, lowS) {
          return topS + ' of school-goers in ' + scope + 'high-vulnerability GPs stopped before Class 10, vs ' + lowS + ' in low-vulnerability GPs.';
        }
      },
      {
        key: 'v_rainfed',
        lines: ['Farmland that is rainfed'],
        label: 'Farmland that is rainfed',
        unit: 'ha',
        trackOutliers: true,
        getCounts: function (g) {
          return g.raw ? { num: g.raw.rainfedArea, den: g.raw.totalFarmArea, outliers: g.raw.outlierLandVillages || 0 } : null;
        },
        headline: function (scope, topS, lowS) {
          return topS + ' of farmland in ' + scope + 'high-vulnerability GPs is rainfed, vs ' + lowS + ' in low-vulnerability GPs.';
        }
      },
      {
        key: 'v_landless',
        lines: ['Landless, casual-labour', 'households'],
        label: 'Landless, casual-labour households',
        unit: 'households',
        getCounts: function (g) {
          return g.raw ? { num: g.raw.landlessHh, den: g.raw.totalHh } : null;
        },
        headline: function (scope, topS, lowS) {
          return topS + ' of households in ' + scope + 'high-vulnerability GPs are landless casual labourers, vs ' + lowS + ' in low-vulnerability GPs.';
        }
      },
      {
        key: 'v_nolit',
        lines: ['Households with no literate', 'adult (25+)'],
        label: 'Households with no literate adult (25+)',
        unit: 'households',
        getCounts: function (g) {
          return g.raw ? { num: g.raw.nolitHh, den: g.raw.totalHh } : null;
        },
        headline: function (scope, topS, lowS) {
          return topS + ' of households in ' + scope + 'high-vulnerability GPs have no literate adult (25+), vs ' + lowS + ' in low-vulnerability GPs.';
        }
      },
      {
        key: 'v_kucha',
        lines: ['Households living in', 'one kucha room'],
        label: 'Households living in one kucha room',
        unit: 'households',
        getCounts: function (g) {
          return g.raw ? { num: g.raw.kuchaHh, den: g.raw.totalHh } : null;
        },
        headline: function (scope, topS, lowS) {
          return topS + ' of households in ' + scope + 'high-vulnerability GPs live in one kucha room, vs ' + lowS + ' in low-vulnerability GPs.';
        }
      },
      {
        key: 'v_female',
        lines: ['Households headed', 'by a woman'],
        label: 'Households headed by a woman',
        unit: 'households',
        getCounts: function (g) {
          return g.raw ? { num: g.raw.femaleHh, den: g.raw.totalHh } : null;
        },
        headline: function (scope, topS, lowS) {
          return topS + ' of households in ' + scope + 'high-vulnerability GPs are headed by a woman, vs ' + lowS + ' in low-vulnerability GPs.';
        }
      },
      {
        key: 'likely_dropout',
        lines: ['Children likely to drop out'],
        label: 'Children likely to drop out',
        unit: 'children 6–15',
        isLast: true,
        getCounts: function (g) {
          return g.children6_15 > 0 ? { num: g.childrenAtRisk || 0, den: g.children6_15 } : null;
        },
        headline: function (scope, topS, lowS) {
          return topS + ' of children aged 6–15 in ' + scope + 'high-vulnerability GPs are likely to drop out, vs ' + lowS + ' in low-vulnerability GPs.';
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

      const rawRows = INDICATORS.map(function (ind) {
        const sumFor = function (tierName) {
          let num = 0;
          let den = 0;
          let outliers = 0;
          const list = byTier[tierName];
          for (let i = 0; i < list.length; i++) {
            const c = ind.getCounts(list[i]);
            if (c) {
              num += c.num;
              den += c.den;
              outliers += c.outliers || 0;
            }
          }
          return {
            pct: den > 0 ? (num / den) * 100 : 0,
            num: num,
            den: den,
            outliers: outliers
          };
        };

        const hi = sumFor('Top priority');
        const md = sumFor('Middle');
        const lo = sumFor('Low priority');
        const totalOutliers = hi.outliers + md.outliers + lo.outliers;
        const note = ind.trackOutliers && totalOutliers > 0
          ? '2 villages in Junnar (Pune), Ajanawale and Ghatghar, are excluded from this row because of clearly wrong land figures in SECC.'
          : null;

        return {
          ind: ind,
          label: ind.label,
          lines: ind.lines,
          unit: ind.unit,
          note: note,
          top: hi.pct,
          topNum: hi.num,
          topDen: hi.den,
          mid: md.pct,
          midNum: md.num,
          midDen: md.den,
          low: lo.pct,
          lowNum: lo.num,
          lowDen: lo.den,
          gap: hi.pct - lo.pct,
          topN: byTier['Top priority'].length,
          midN: byTier['Middle'].length,
          lowN: byTier['Low priority'].length
        };
      });

      const drivers = rawRows.filter(function (r) { return !r.ind.isLast; });
      drivers.sort(function (a, b) { return b.gap - a.gap; });
      const lastRows = rawRows.filter(function (r) { return r.ind.isLast; });

      return { rows: drivers.concat(lastRows), totalN: subset.length };
    }

    function formatBarLabel(val) {
      const pctTxt = val.toFixed(1) + '%';
      if (val >= 10) {
        const xIn10 = Math.min(10, Math.max(1, Math.round(val / 10)));
        return pctTxt + ' (' + xIn10 + ' in 10)';
      }
      return pctTxt;
    }

    function formatRatio(num, den, unit) {
      const nTxt = U.formatIndianNumber(Math.round(num));
      const dTxt = U.formatIndianNumber(Math.round(den));
      return nTxt + ' / ' + dTxt + (unit === 'ha' ? ' ha' : '');
    }

    function draw() {
      const res = computeRows(activeRegion);
      const rows = res.rows;

      // Update headline automatically from the row with the biggest High-vs-Low gap
      let best = rows[0];
      rows.forEach(function (r) {
        if (r.gap > best.gap) best = r;
      });
      const scopeTag = activeRegion === 'All' ? '' : (activeRegion + ' ');
      if (headlineEl && best) {
        headlineEl.textContent = best.ind.headline(scopeTag, best.top.toFixed(1) + '%', best.low.toFixed(1) + '%');
      }
      if (sourceEl) {
        const baseSrc = 'Source: SECC_Input_Village.csv, SECC_Input_GP.csv, SECC_Calc_GP.csv, SECC_GP_Ranking.csv · n = ' +
          U.formatIndianNumber(res.totalN);
        sourceEl.textContent = activeRegion === 'All' ? baseSrc : baseSrc + ' (' + activeRegion + ')';
      }

      const W = 640;
      const padL = 188;
      const padR = 104;
      const padT = 12;
      const padB = 42;
      const barH = 12;
      const barGap = 3;
      const rowH = showMiddle ? 58 : 44;
      const H = padT + rows.length * rowH + padB;
      const chartW = W - padL - padR;
      const xScale = function (v) { return padL + (Math.max(0, Math.min(100, v)) / 100) * chartW; };

      stage.innerHTML = '';
      const svg = U.svgEl('svg', {
        viewBox: '0 0 ' + W + ' ' + H,
        role: 'img',
        'aria-label': 'Share of all households, people, farmland and children across High, Medium, and Low vulnerability GPs'
      });

      // X-axis gridlines, 0–100% ticks, and axis title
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

      svg.appendChild(U.svgEl('text', {
        x: padL + chartW / 2,
        y: padT + rows.length * rowH + 31,
        fill: 'var(--muted)',
        'font-size': '10.8',
        'text-anchor': 'middle'
      }, '% of all households / people in the group'));

      rows.forEach(function (r, idx) {
        const y0 = padT + idx * rowH;

        if (idx > 0) {
          svg.appendChild(U.svgEl('line', {
            x1: 0, y1: y0 - 4, x2: W - 12, y2: y0 - 4,
            stroke: 'var(--hairline)', 'stroke-width': '0.7', opacity: '0.6'
          }));
        }

        const blockH = showMiddle ? (barH * 3 + barGap * 2) : (barH * 2 + barGap);
        const centerY = y0 + blockH / 2 + 2;
        if (r.lines.length === 1) {
          svg.appendChild(U.svgEl('text', {
            x: padL - 10, y: centerY + 3,
            fill: 'var(--ink)', 'font-size': '11.4', 'font-weight': '500', 'text-anchor': 'end'
          }, r.lines[0]));
        } else {
          svg.appendChild(U.svgEl('text', {
            x: padL - 10, y: centerY - 3,
            fill: 'var(--ink)', 'font-size': '10.6', 'font-weight': '500', 'text-anchor': 'end'
          }, r.lines[0]));
          svg.appendChild(U.svgEl('text', {
            x: padL - 10, y: centerY + 11,
            fill: 'var(--ink)', 'font-size': '10.6', 'font-weight': '500', 'text-anchor': 'end'
          }, r.lines[1]));
        }

        const bars = [
          { tier: 'Top priority', val: r.top, num: r.topNum, den: r.topDen, n: r.topN, color: U.TIER_COLORS['Top priority'] }
        ];
        if (showMiddle) {
          bars.push({ tier: 'Middle', val: r.mid, num: r.midNum, den: r.midDen, n: r.midN, color: U.TIER_COLORS['Middle'] });
        }
        bars.push({ tier: 'Low priority', val: r.low, num: r.lowNum, den: r.lowDen, n: r.lowN, color: U.TIER_COLORS['Low priority'] });

        bars.forEach(function (b, bIdx) {
          const by = y0 + bIdx * (barH + barGap);
          const bw = Math.max(1.5, xScale(b.val) - padL);
          const rect = U.svgEl('rect', {
            x: padL, y: by, width: bw, height: barH, fill: b.color
          });
          U.bindTooltip(rect, function () {
            const tipRows = [
              ['Scope', activeRegion === 'All' ? 'Maharashtra (All)' : activeRegion],
              ['Group share', formatBarLabel(b.val)],
              ['Counts (' + r.unit + ')', U.formatIndianNumber(Math.round(b.num)) + ' / ' + U.formatIndianNumber(Math.round(b.den))],
              ['GPs in level', U.formatIndianNumber(b.n)],
              ['High − Low gap', (r.gap >= 0 ? '+' : '') + r.gap.toFixed(1) + ' pp']
            ];
            if (r.note) tipRows.push(['Note', r.note]);
            return {
              title: r.label + ' — ' + U.tierLabel(b.tier),
              rows: tipRows
            };
          });
          svg.appendChild(rect);

          svg.appendChild(U.svgEl('text', {
            x: padL + bw + 6,
            y: by + barH - 2,
            fill: 'var(--ink)',
            'font-size': '9.7',
            'font-weight': b.tier === 'Top priority' ? '600' : '500',
            class: 'mono'
          }, formatBarLabel(b.val)));
        });
      });

      stage.appendChild(svg);

      const renderTierCell = function (pct, num, den, unit) {
        const wrap = document.createElement('div');
        wrap.appendChild(U.htmlEl('div', 'sec04-cell-pct mono', pct.toFixed(1) + '%'));
        wrap.appendChild(U.htmlEl('div', 'sec04-cell-sub', formatRatio(num, den, unit)));
        return wrap;
      };

      U.renderTable(
        tableWrap,
        [
          {
            key: 'label',
            label: 'Indicator',
            render: function (r) {
              const wrap = document.createElement('div');
              wrap.appendChild(U.htmlEl('div', '', r.label));
              if (r.note) {
                const n = U.htmlEl('div', 'muted-note', r.note);
                n.style.fontSize = '0.73rem';
                n.style.fontWeight = '400';
                n.style.lineHeight = '1.38';
                n.style.marginTop = '4px';
                n.style.whiteSpace = 'normal';
                wrap.appendChild(n);
              }
              return wrap;
            }
          },
          {
            key: 'top',
            label: 'High vulnerability',
            numeric: true,
            render: function (r) { return renderTierCell(r.top, r.topNum, r.topDen, r.unit); }
          },
          {
            key: 'mid',
            label: 'Medium vulnerability',
            numeric: true,
            render: function (r) { return renderTierCell(r.mid, r.midNum, r.midDen, r.unit); }
          },
          {
            key: 'low',
            label: 'Low vulnerability',
            numeric: true,
            render: function (r) { return renderTierCell(r.low, r.lowNum, r.lowDen, r.unit); }
          },
          {
            key: 'gap',
            label: 'High–Low gap (pp)',
            numeric: true,
            format: function (v) { return (v >= 0 ? '+' : '') + v.toFixed(1); }
          }
        ],
        rows,
        { tableClass: 'sec04-group-table', defaultSort: null }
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
    const BAND_COLORS = {
      high: '#8B1E1E',
      moderate: '#E08A3C',
      low: '#8A8F98'
    };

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
        { label: 'High (>50%)', pct: r.highPct, count: r.high, color: BAND_COLORS.high, textColor: '#FFFFFF' },
        { label: 'Moderate (35–50%)', pct: r.modPct, count: r.moderate, color: BAND_COLORS.moderate, textColor: '#16161D' },
        { label: 'Low (<35%)', pct: r.lowPct, count: r.low, color: BAND_COLORS.low, textColor: '#16161D' }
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
        fill.style.background = BAND_COLORS.high;
        track.appendChild(fill);
        row.appendChild(track);

        const stat = U.htmlEl('span', 'sec07-top-stat mono');
        const pctB = document.createElement('strong');
        pctB.textContent = d.highBandPct.toFixed(1) + '%';
        stat.appendChild(pctB);
        stat.appendChild(document.createTextNode(' '));
        const cntSpan = U.htmlEl(
          'span',
          'sec07-top-count',
          U.formatIndianNumber(d.bands.high) + ' of ' + U.formatIndianNumber(d.gps) + ' GPs'
        );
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

    const tableLegend = U.htmlEl('div', 'legend-inline sec07-table-legend');
    tableLegend.setAttribute('aria-label', 'Dropout risk band colour key');
    tableLegend.appendChild(U.htmlEl('span', 'sec07-legend-label', 'Dropout risk:'));
    [
      { label: 'High (>50%)', color: BAND_COLORS.high },
      { label: 'Moderate (35–50%)', color: BAND_COLORS.moderate },
      { label: 'Low (<35%)', color: BAND_COLORS.low }
    ].forEach(function (item) {
      const sp = document.createElement('span');
      const sw = U.htmlEl('i', 'swatch');
      sw.style.background = item.color;
      sp.appendChild(sw);
      sp.appendChild(document.createTextNode(item.label));
      tableLegend.appendChild(sp);
    });
    tableWrap.appendChild(tableLegend);

    const regBlock = U.htmlEl('div', 'sec07-table-block');
    regBlock.appendChild(U.htmlEl('div', 'subtable-label mono', 'By region (sum = ' + U.formatIndianNumber(stateRow.total) + ' GPs)'));
    const regTableHost = document.createElement('div');
    regBlock.appendChild(regTableHost);
    tableWrap.appendChild(regBlock);

    function makeBandCol(key, label, countKey, color) {
      return {
        key: key,
        label: label,
        numeric: true,
        render: function (r) {
          const wrap = U.htmlEl('span', 'sec07-band-cell');
          const dot = U.htmlEl('i', 'sec07-band-dot');
          dot.style.background = color;
          dot.setAttribute('aria-hidden', 'true');
          wrap.appendChild(dot);
          wrap.appendChild(
            document.createTextNode(U.formatIndianNumber(r[countKey]) + ' (' + r[key].toFixed(1) + '%)')
          );
          return wrap;
        }
      };
    }

    const bandMetricCols = [
      { key: 'total', label: 'Total GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
      makeBandCol('highPct', 'High (>50%)', 'high', BAND_COLORS.high),
      makeBandCol('modPct', 'Moderate (35–50%)', 'moderate', BAND_COLORS.moderate),
      makeBandCol('lowPct', 'Low (<35%)', 'low', BAND_COLORS.low)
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

