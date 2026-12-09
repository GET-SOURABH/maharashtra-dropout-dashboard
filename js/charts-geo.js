(function (global) {
  'use strict';

  const U = global.FolioUtils;

  function renderGeoAndInteractiveSections(store) {
    if (!store.rankedGPs || !store.districtAggs) {
      ['sec02-stage', 'sec03-stage', 'sec10-blocks-stage', 'sec13-gp-results'].forEach(function (id) {
        U.renderSectionError(id, 'Primary dataset unavailable', store.errors.ranking || 'SECC_GP_Ranking.csv failed to load.');
      });
      return;
    }

    renderSection02Map(store);
    renderSection03Top10(store);
    renderSection10Blocks(store);
    renderSection13FindGP(store);
  }

  /* ========================================================================
     SECTION 02 — Where are the priority GPs? (D3 Map)
     ======================================================================== */
  function renderSection02Map(store) {
    const stage = document.getElementById('sec02-stage');
    const tableWrap = document.getElementById('sec02-table-wrap');
    const distSelect = document.getElementById('sec02-district-select');
    const statusEl = document.getElementById('sec02-map-status');
    const captionEl = document.getElementById('sec02-caption');
    const sourceEl = document.getElementById('sec02-source');
    const modeGroup = document.getElementById('sec02-mode-toggle');

    const outlines = global.GP_OUTLINES;
    if (!global.d3 || !outlines || !outlines.districts || !outlines.blocks) {
      U.renderSectionError(stage, 'Map outlines unavailable', 'data/d3.v7.min.js or data/geo.js did not load.');
      return;
    }

    // Populate District dropdown
    distSelect.innerHTML = '';
    const optAll = document.createElement('option');
    optAll.value = 'ALL';
    optAll.textContent = 'All 34 districts';
    distSelect.appendChild(optAll);
    store.districtAggs.forEach(function (d) {
      const opt = document.createElement('option');
      opt.value = d.district;
      opt.textContent = d.districtTitle;
      distSelect.appendChild(opt);
    });
    distSelect.value = 'ALL';

    const tierOrder = { 'Low priority': 0, 'Middle': 1, 'Top priority': 2 };
    const mappedGPs = store.rankedGPs
      .filter(function (g) { return typeof g.lon === 'number' && typeof g.lat === 'number' && !Number.isNaN(g.lon) && !Number.isNaN(g.lat); })
      .sort(function (a, b) { return tierOrder[a.priorityLevel] - tierOrder[b.priorityLevel]; });

    const W = 680;
    const H = 500;
    const projection = d3.geoMercator().fitExtent([[18, 18], [W - 18, H - 18]], outlines.districts);
    const path = d3.geoPath(projection);

    // Precompute projected coordinates once
    mappedGPs.forEach(function (g) {
      const xy = projection([g.lon, g.lat]);
      g._px = xy[0];
      g._py = xy[1];
    });

    stage.innerHTML = '';
    const svg = d3.select(stage)
      .append('svg')
      .attr('viewBox', '0 0 ' + W + ' ' + H)
      .attr('preserveAspectRatio', 'xMidYMid meet')
      .attr('role', 'img')
      .attr('aria-label', 'Interactive D3 priority map of Maharashtra Gram Panchayats');

    const zoomLayer = svg.append('g').attr('class', 'map-zoom-layer');

    // Block outlines
    const blockPaths = zoomLayer.append('g')
      .attr('class', 'map-blocks')
      .selectAll('path')
      .data(outlines.blocks.features)
      .join('path')
      .attr('d', path)
      .attr('fill', 'var(--bg)')
      .attr('stroke', 'var(--hairline)')
      .attr('stroke-width', 0.6);

    // District outlines (clickable to zoom to district)
    const distPaths = zoomLayer.append('g')
      .attr('class', 'map-districts')
      .selectAll('path')
      .data(outlines.districts.features)
      .join('path')
      .attr('d', path)
      .attr('fill', 'transparent')
      .attr('stroke', 'var(--muted)')
      .attr('stroke-width', 1.2)
      .style('cursor', 'pointer');

    const dotsGroup = zoomLayer.append('g').attr('class', 'map-dots');

    const distLabels = zoomLayer.append('g')
      .attr('class', 'map-dist-labels')
      .attr('pointer-events', 'none')
      .selectAll('text')
      .data(outlines.districts.features)
      .join('text')
      .attr('x', function (f) { return path.centroid(f)[0]; })
      .attr('y', function (f) { return path.centroid(f)[1]; })
      .attr('text-anchor', 'middle')
      .attr('font-size', 9.5)
      .attr('font-weight', 600)
      .attr('fill', 'var(--ink)')
      .attr('stroke', 'var(--surface)')
      .attr('stroke-width', 3)
      .attr('paint-order', 'stroke')
      .text(function (f) { return f.properties.district; });

    const hoverRing = zoomLayer.append('circle')
      .attr('r', 6)
      .attr('fill', 'none')
      .attr('stroke', 'var(--ink)')
      .attr('stroke-width', 1.5)
      .attr('visibility', 'hidden')
      .attr('pointer-events', 'none');

    let activeMode = 'all'; // 'all' | 'top' | 'district'
    let activeDistrict = 'ALL';
    let currentTransform = d3.zoomIdentity;
    let activePts = [];
    let activeDelaunay = null;

    function dotColor(level) {
      if (level === 'Top priority') return 'var(--tier-top)';
      if (level === 'Middle') return 'var(--tier-mid)';
      return 'var(--tier-low)';
    }

    let lastStyledK = -1;
    function applyZoomScaleStyles(k, force) {
      if (!force && lastStyledK > 0 && Math.abs(k - lastStyledK) / lastStyledK < 0.15) return;
      lastStyledK = k;
      const dotScale = activeDistrict === 'ALL' ? (activeMode === 'top' ? 0.85 : 0.55) : 1.15;
      const rFactor = dotScale / Math.pow(k, 0.55);
      dotsGroup.selectAll('circle')
        .attr('r', function (d) { return (d.priorityLevel === 'Top priority' ? 3.2 : 2.3) * rFactor; });
      blockPaths.attr('stroke-width', 0.6 / Math.pow(k, 0.65));
      distPaths.attr('stroke-width', function (f) {
        const isSel = activeDistrict !== 'ALL' && String(f.properties.district).toUpperCase() === activeDistrict;
        return (isSel ? 2.4 : 1.2) / Math.pow(k, 0.65);
      });
      distLabels.attr('font-size', 9.5 / Math.pow(k, 0.65));
      hoverRing.attr('r', 6 / Math.pow(k, 0.65)).attr('stroke-width', 1.6 / Math.pow(k, 0.65));
    }

    const zoom = d3.zoom()
      .scaleExtent([1, 18])
      .extent([[0, 0], [W, H]])
      .translateExtent([[0, 0], [W, H]])
      .filter(function (event) {
        if (event.type === 'wheel' && currentTransform.k <= 1 && event.deltaY > 0) {
          return false;
        }
        return !event.ctrlKey || event.type === 'wheel';
      })
      .on('zoom', function (event) {
        currentTransform = event.transform;
        zoomLayer.attr('transform', currentTransform);
        applyZoomScaleStyles(currentTransform.k, false);
      })
      .on('end', function () {
        applyZoomScaleStyles(currentTransform.k, true);
      });

    svg.call(zoom);

    function syncModeButtons(mode) {
      if (!modeGroup) return;
      modeGroup.querySelectorAll('.toggle-btn').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-mode') === mode);
      });
    }

    function updateMapPoints() {
      activePts = mappedGPs.filter(function (g) {
        const tierOk = activeMode !== 'top' || g.priorityLevel === 'Top priority';
        const distOk = activeDistrict === 'ALL' || g.district === activeDistrict;
        return tierOk && distOk;
      });

      const xy = activePts.map(function (g) { return [g._px, g._py]; });
      activeDelaunay = activePts.length > 0 ? d3.Delaunay.from(xy) : null;

      dotsGroup.selectAll('circle')
        .data(activePts, function (d) { return d.key; })
        .join('circle')
        .attr('cx', function (d) { return d._px; })
        .attr('cy', function (d) { return d._py; })
        .attr('fill', function (d) { return dotColor(d.priorityLevel); })
        .attr('fill-opacity', function (d) { return d.priorityLevel === 'Top priority' ? 0.92 : 0.72; });

      distPaths.attr('stroke', function (f) {
        const isSel = activeDistrict !== 'ALL' && String(f.properties.district).toUpperCase() === activeDistrict;
        return isSel ? 'var(--ink)' : 'var(--muted)';
      });

      applyZoomScaleStyles(currentTransform.k, true);

      const scopeTitle = activeDistrict === 'ALL' ? 'Maharashtra' : U.toTitleCase(activeDistrict);
      const filterDesc = activeMode === 'top' ? ' (Top priority only)' : '';
      captionEl.textContent = 'FIG. 02 — Spatial distribution of ranked GPs in ' + scopeTitle + filterDesc;
      sourceEl.textContent =
        'Source: data/geo.js + data/data.js · ' + U.formatIndianNumber(activePts.length) + ' mapped GPs shown';
      if (statusEl) {
        statusEl.textContent = U.formatIndianNumber(activePts.length) + ' GPs visible · click any dot';
      }
    }

    function zoomToDistrict(distUpper) {
      if (distUpper === 'ALL') {
        svg.transition().duration(450).call(zoom.transform, d3.zoomIdentity);
        return;
      }
      const feat = outlines.districts.features.find(function (f) {
        return String(f.properties.district).toUpperCase() === distUpper;
      });
      if (!feat) return;
      const b = path.bounds(feat);
      const dx = b[1][0] - b[0][0];
      const dy = b[1][1] - b[0][1];
      const cx = (b[0][0] + b[1][0]) / 2;
      const cy = (b[0][1] + b[1][1]) / 2;
      const k = Math.max(1.5, Math.min(10, 0.82 / Math.max(dx / W, dy / H)));
      const t = d3.zoomIdentity.translate(W / 2 - k * cx, H / 2 - k * cy).scale(k);
      svg.transition().duration(450).call(zoom.transform, t);
    }

    function nearestGP(event) {
      if (!activeDelaunay || activePts.length === 0) return null;
      const pt = d3.pointer(event, svg.node());
      const inv = currentTransform.invert(pt);
      const idx = activeDelaunay.find(inv[0], inv[1]);
      if (idx == null || idx < 0) return null;
      const g = activePts[idx];
      const distPx = Math.hypot(g._px - inv[0], g._py - inv[1]) * currentTransform.k;
      return distPx <= 16 ? g : null;
    }

    svg.on('mousemove', function (event) {
      const g = nearestGP(event);
      if (!g) {
        hoverRing.attr('visibility', 'hidden');
        svg.style('cursor', 'grab');
        U.hideTooltip();
        return;
      }
      svg.style('cursor', 'pointer');
      hoverRing.attr('cx', g._px).attr('cy', g._py).attr('visibility', 'visible');
      U.showTooltip(event, g.gpTitle + ' GP', [
        ['Block / District', g.blockTitle + ', ' + g.districtTitle],
        ['Priority level', g.priorityLevel + ' (#' + U.formatIndianNumber(g.stateRank) + ')'],
        ['Likely dropout %', g.likelyDropout.toFixed(1) + '%'],
        ['Children at risk', U.formatIndianNumber(g.childrenAtRisk)],
        ['Action', 'Click for full working']
      ]);
    });

    svg.on('mouseleave', function () {
      hoverRing.attr('visibility', 'hidden');
      U.hideTooltip();
    });

    svg.on('click', function (event) {
      if (event.defaultPrevented) return;
      const g = nearestGP(event);
      if (g) {
        global.FolioGPPanel.open(g, store);
        return;
      }
      // If clicked directly on a district polygon when no dot hit, zoom to that district
      const targetDatum = d3.select(event.target).datum();
      if (targetDatum && targetDatum.properties && targetDatum.properties.district) {
        const dUpper = String(targetDatum.properties.district).toUpperCase();
        if (store.districtMap && store.districtMap[dUpper]) {
          activeDistrict = dUpper;
          activeMode = 'district';
          distSelect.value = dUpper;
          syncModeButtons('district');
          updateMapPoints();
          zoomToDistrict(dUpper);
        }
      }
    });

    U.initToggleGroup('sec02-mode-toggle', function (btn) {
      const m = btn.getAttribute('data-mode');
      activeMode = m;
      if (m === 'all') {
        activeDistrict = 'ALL';
        distSelect.value = 'ALL';
        updateMapPoints();
        zoomToDistrict('ALL');
      } else if (m === 'top') {
        updateMapPoints();
      } else if (m === 'district') {
        if (activeDistrict === 'ALL') {
          activeDistrict = 'NANDURBAR';
          distSelect.value = 'NANDURBAR';
        }
        updateMapPoints();
        zoomToDistrict(activeDistrict);
      }
    });

    distSelect.addEventListener('change', function () {
      activeDistrict = distSelect.value;
      if (activeDistrict !== 'ALL' && activeMode === 'all') {
        activeMode = 'district';
        syncModeButtons('district');
      } else if (activeDistrict === 'ALL' && activeMode === 'district') {
        activeMode = 'all';
        syncModeButtons('all');
      }
      updateMapPoints();
      zoomToDistrict(activeDistrict);
    });

    document.getElementById('sec02-zoom-in').addEventListener('click', function () {
      svg.transition().duration(250).call(zoom.scaleBy, 1.6);
    });
    document.getElementById('sec02-zoom-out').addEventListener('click', function () {
      svg.transition().duration(250).call(zoom.scaleBy, 1 / 1.6);
    });
    document.getElementById('sec02-zoom-reset').addEventListener('click', function () {
      zoomToDistrict(activeDistrict);
    });

    // Initial render
    updateMapPoints();

    // Underlying data table: District mapped GP coverage
    const mappedCountByDist = {};
    mappedGPs.forEach(function (g) {
      mappedCountByDist[g.district] = (mappedCountByDist[g.district] || 0) + 1;
    });
    const tableRows = store.districtAggs.map(function (d) {
      return {
        districtTitle: d.districtTitle,
        region: d.region,
        gps: d.gps,
        mapped: mappedCountByDist[d.district] || 0,
        top: d.top,
        childrenAtRisk: d.childrenAtRisk
      };
    });
    U.renderTable(
      tableWrap,
      [
        { key: 'districtTitle', label: 'District' },
        { key: 'region', label: 'Region' },
        { key: 'gps', label: 'Ranked GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
        { key: 'mapped', label: 'Mapped GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
        { key: 'top', label: 'Top-priority GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
        { key: 'childrenAtRisk', label: 'Children at risk', numeric: true, format: function (v) { return U.formatIndianNumber(v); } }
      ],
      tableRows,
      { defaultSort: 'top', defaultDir: 'desc' }
    );
  }

  /* ========================================================================
     SECTION 03 — Start Here: The 10 GPs to Visit First
     ======================================================================== */
  function renderSection03Top10(store) {
    const stage = document.getElementById('sec03-stage');
    const distSelect = document.getElementById('sec03-district-select');
    const captionEl = document.getElementById('sec03-caption');
    const tableWrap = document.getElementById('sec03-table-wrap');

    distSelect.innerHTML = '';
    const optAll = document.createElement('option');
    optAll.value = 'ALL';
    optAll.textContent = 'Maharashtra (All 34 districts)';
    distSelect.appendChild(optAll);
    store.districtAggs.forEach(function (d) {
      const opt = document.createElement('option');
      opt.value = d.district;
      opt.textContent = d.districtTitle;
      distSelect.appendChild(opt);
    });
    distSelect.value = 'ALL';

    function draw() {
      const scope = distSelect.value || 'ALL';
      const top10 = store.rankedGPs
        .filter(function (g) { return scope === 'ALL' || g.district === scope; })
        .slice()
        .sort(function (a, b) { return a.stateRank - b.stateRank; })
        .slice(0, 10);

      captionEl.textContent = scope === 'ALL'
        ? 'FIG. 03 — Top 10 highest-priority Gram Panchayats statewide'
        : 'FIG. 03 — Top 10 highest-priority Gram Panchayats in ' + U.toTitleCase(scope);

      U.renderTable(
        stage,
        [
          {
            key: 'stateRank',
            label: 'Rank',
            numeric: true,
            format: function (v, r) { return scope === 'ALL' ? '#' + v : '#' + r.rankInDistrict + ' (State #' + v + ')'; }
          },
          {
            key: 'gpTitle',
            label: 'GP',
            render: function (g) {
              const span = U.htmlEl('span', 'district-tag');
              const dot = U.htmlEl('span', 'reg-dot');
              dot.style.background = U.TIER_COLORS[g.priorityLevel];
              span.appendChild(dot);
              span.appendChild(document.createTextNode(g.gpTitle));
              return span;
            }
          },
          { key: 'blockTitle', label: 'Block' },
          { key: 'districtTitle', label: 'District' },
          { key: 'likelyDropout', label: 'Dropout %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
          { key: 'hardshipScore', label: 'Hardship', numeric: true, format: function (v) { return Math.round(v); } },
          { key: 'childrenAtRisk', label: 'Children at risk', numeric: true, format: function (v) { return U.formatIndianNumber(v); } }
        ],
        top10,
        {
          defaultSort: 'stateRank',
          defaultDir: 'asc',
          onRowClick: function (g) {
            global.FolioGPPanel.open(g, store);
          },
          rowTitle: 'Click to open GP calculation panel'
        }
      );

      U.renderTable(
        tableWrap,
        [
          { key: 'stateRank', label: 'State rank', numeric: true },
          { key: 'rankInDistrict', label: 'District rank', numeric: true },
          { key: 'gpTitle', label: 'GP' },
          { key: 'blockTitle', label: 'Block' },
          { key: 'districtTitle', label: 'District' },
          { key: 'priorityScore', label: 'Priority score', numeric: true, format: function (v) { return v.toFixed(1); } },
          { key: 'socialRank', label: 'Social rank', numeric: true, format: function (v) { return v.toFixed(1); } },
          { key: 'hardshipRank', label: 'Hardship rank', numeric: true, format: function (v) { return v.toFixed(1); } },
          { key: 'children6_15', label: 'Children 6–15', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
          { key: 'childrenAtRisk', label: 'Children at risk', numeric: true, format: function (v) { return U.formatIndianNumber(v); } }
        ],
        top10,
        { defaultSort: 'stateRank', defaultDir: 'asc' }
      );
    }

    draw();
    distSelect.addEventListener('change', draw);
  }

  /* ========================================================================
     SECTION 10B — Blocks With the Most Top-Priority GPs
     ======================================================================== */
  function renderSection10Blocks(store) {
    const stage = document.getElementById('sec10-blocks-stage');
    const distSelect = document.getElementById('sec10-blocks-district');
    const captionEl = document.getElementById('sec10b-caption');
    const sourceEl = document.getElementById('sec10b-source');
    const tableWrap = document.getElementById('sec10b-table-wrap');

    distSelect.innerHTML = '';
    const optAll = document.createElement('option');
    optAll.value = 'ALL';
    optAll.textContent = 'All 34 districts (351 blocks)';
    distSelect.appendChild(optAll);
    store.districtAggs.forEach(function (d) {
      const opt = document.createElement('option');
      opt.value = d.district;
      opt.textContent = d.districtTitle;
      distSelect.appendChild(opt);
    });
    distSelect.value = 'ALL';

    function draw() {
      const scope = distSelect.value || 'ALL';
      const filtered = store.blockAggs
        .filter(function (b) { return (scope === 'ALL' || b.district === scope) && b.topGPs > 0; })
        .sort(function (a, b) {
          if (b.topGPs !== a.topGPs) return b.topGPs - a.topGPs;
          return b.topRiskChildren - a.topRiskChildren;
        });

      const top15 = filtered.slice(0, 15);
      const scopeLabel = scope === 'ALL' ? 'Maharashtra' : U.toTitleCase(scope);
      captionEl.textContent = 'FIG. 10B — Top ' + top15.length + ' blocks by Top-priority GPs (' + scopeLabel + ')';
      sourceEl.textContent = 'Source: SECC_GP_Ranking.csv · ' + filtered.length + ' blocks with Top-priority GPs';

      stage.innerHTML = '';
      if (top15.length === 0) {
        stage.appendChild(U.htmlEl('p', 'muted-note', 'No Top-priority GPs in this selection.'));
      } else {
        const W = 640;
        const padL = scope === 'ALL' ? 196 : 148;
        const padR = 92;
        const padT = 14;
        const rowH = 26;
        const H = padT + top15.length * rowH + 14;
        const plotW = W - padL - padR;
        const maxTop = Math.max.apply(null, top15.map(function (b) { return b.topGPs; }));

        const svg = U.svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Top 15 blocks by count of Top-priority GPs' });

        top15.forEach(function (b, idx) {
          const y = padT + idx * rowH;
          const lbl = scope === 'ALL' ? (b.blockTitle + ' (' + b.districtTitle + ')') : b.blockTitle;
          svg.appendChild(U.svgEl('text', {
            x: padL - 10, y: y + 16,
            fill: 'var(--ink)', 'font-size': '11.5', 'font-weight': '500', 'text-anchor': 'end'
          }, lbl));

          const w = Math.max(3, (b.topGPs / maxTop) * plotW);
          const rect = U.svgEl('rect', {
            x: padL, y: y + 4, width: w, height: 17, fill: U.TIER_COLORS['Top priority']
          });
          U.bindTooltip(rect, function () {
            return {
              title: b.blockTitle + ' block (' + b.districtTitle + ')',
              rows: [
                ['Top-priority GPs', b.topGPs + ' of ' + b.gps + ' GPs (' + ((b.topGPs / b.gps) * 100).toFixed(1) + '%)'],
                ['Children at risk (block total)', U.formatIndianNumber(b.childrenAtRisk)],
                ['At risk in Top-priority GPs', U.formatIndianNumber(b.topRiskChildren)],
                ['Children 6–15 in block', U.formatIndianNumber(b.children6_15)]
              ]
            };
          });
          svg.appendChild(rect);

          svg.appendChild(U.svgEl('text', {
            x: padL + w + 8, y: y + 16,
            fill: 'var(--muted)', 'font-size': '11', class: 'mono'
          }, b.topGPs + ' / ' + b.gps + ' GPs'));
        });

        stage.appendChild(svg);
      }

      U.renderTable(
        tableWrap,
        [
          { key: 'blockTitle', label: 'Block' },
          { key: 'districtTitle', label: 'District' },
          { key: 'topGPs', label: 'Top-priority GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
          { key: 'gps', label: 'Total GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
          { key: 'childrenAtRisk', label: 'Block children at risk', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
          { key: 'topRiskChildren', label: 'At risk in Top GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } }
        ],
        filtered,
        { defaultSort: 'topGPs', defaultDir: 'desc' }
      );
    }

    draw();
    distSelect.addEventListener('change', draw);
  }

  /* ========================================================================
     SECTION 13B — Find a GP Search
     ======================================================================== */
  function renderSection13FindGP(store) {
    const resultsHost = document.getElementById('sec13-gp-results');
    const searchInput = document.getElementById('sec13-gp-search');
    const distSelect = document.getElementById('sec13-gp-district');
    const countEl = document.getElementById('sec13-gp-count');
    const tableWrap = document.getElementById('sec13b-table-wrap');

    let query = '';
    let activeDistrict = 'ALL';
    let activeTier = 'All';

    distSelect.innerHTML = '';
    const optAll = document.createElement('option');
    optAll.value = 'ALL';
    optAll.textContent = 'All 34 districts';
    distSelect.appendChild(optAll);
    store.districtAggs.forEach(function (d) {
      const opt = document.createElement('option');
      opt.value = d.district;
      opt.textContent = d.districtTitle;
      distSelect.appendChild(opt);
    });
    distSelect.value = 'ALL';

    function draw() {
      const q = query.trim().toLowerCase();
      const matches = store.rankedGPs.filter(function (g) {
        if (activeDistrict !== 'ALL' && g.district !== activeDistrict) return false;
        if (activeTier !== 'All' && g.priorityLevel !== activeTier) return false;
        if (!q) return true;
        return (g.gpTitle + ' ' + g.blockTitle + ' ' + g.districtTitle + ' ' + g.gpCode).toLowerCase().indexOf(q) !== -1;
      });

      const MAX_SHOW = 250;
      const shown = matches.slice(0, MAX_SHOW);
      countEl.textContent = matches.length > MAX_SHOW
        ? 'Showing first ' + MAX_SHOW + ' of ' + U.formatIndianNumber(matches.length) + ' GPs (search to narrow)'
        : U.formatIndianNumber(matches.length) + ' GPs found';

      U.renderTable(
        resultsHost,
        [
          { key: 'stateRank', label: 'Rank', numeric: true, format: function (v) { return '#' + U.formatIndianNumber(v); } },
          { key: 'gpTitle', label: 'Gram Panchayat' },
          { key: 'blockTitle', label: 'Block' },
          { key: 'districtTitle', label: 'District' },
          {
            key: 'priorityLevel',
            label: 'Priority',
            render: function (g) {
              return U.htmlEl('span', global.FolioGPPanel.tierTagClass(g.priorityLevel), g.priorityLevel);
            }
          },
          { key: 'likelyDropout', label: 'Dropout %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
          { key: 'hardshipScore', label: 'Hardship', numeric: true, format: function (v) { return Math.round(v); } },
          { key: 'childrenAtRisk', label: 'Children at risk', numeric: true, format: function (v) { return U.formatIndianNumber(v); } }
        ],
        shown,
        {
          defaultSort: 'stateRank',
          defaultDir: 'asc',
          onRowClick: function (g) {
            global.FolioGPPanel.open(g, store);
          },
          rowTitle: 'Click to open GP calculation panel'
        }
      );

      // Summary table by tier for the current filter
      const tierSum = U.TIER_ORDER.map(function (t) {
        const sub = matches.filter(function (g) { return g.priorityLevel === t; });
        return {
          tier: t,
          gps: sub.length,
          children6_15: sub.reduce(function (a, g) { return a + g.children6_15; }, 0),
          childrenAtRisk: sub.reduce(function (a, g) { return a + g.childrenAtRisk; }, 0)
        };
      });
      U.renderTable(
        tableWrap,
        [
          { key: 'tier', label: 'Priority level' },
          { key: 'gps', label: 'Matching GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
          { key: 'children6_15', label: 'Children 6–15', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
          { key: 'childrenAtRisk', label: 'Children at risk', numeric: true, format: function (v) { return U.formatIndianNumber(v); } }
        ],
        tierSum
      );
    }

    draw();
    searchInput.addEventListener('input', function () {
      query = searchInput.value;
      draw();
    });
    distSelect.addEventListener('change', function () {
      activeDistrict = distSelect.value;
      draw();
    });
    U.initToggleGroup('sec13-gp-tier-toggle', function (btn) {
      activeTier = btn.getAttribute('data-level');
      draw();
    });
  }

  global.FolioGeo = {
    render: renderGeoAndInteractiveSections
  };
})(window);
