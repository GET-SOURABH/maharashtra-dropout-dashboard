(function (global) {
  'use strict';

  const U = global.FolioUtils;
  let setBlocksDistrictFn = null;

  function renderGeoAndInteractiveSections(store) {
    if (!store.rankedGPs || !store.districtAggs) {
      ['sec02-stage', 'sec03-stage', 'sec08-blocks-stage', 'sec11-stage'].forEach(function (id) {
        U.renderSectionError(id, 'Primary dataset unavailable', store.errors.ranking || 'SECC_GP_Ranking.csv failed to load.');
      });
      return;
    }

    renderSection02Map(store);
    renderSection03Top10(store);
    renderSection08Blocks(store);
    renderSection11AllGPs(store);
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
      U.renderSectionError(stage, 'Map outlines unavailable', 'dashboard/data/d3.v7.min.js or dashboard/data/geo.js did not load.');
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
        .attr('r', function (d) { return (d.priorityLevel === 'Top priority' ? 3.2 : 2.3) * rFactor; })
        .attr('stroke-width', function (d) { return d.priorityLevel === 'Middle' ? 0.55 / Math.pow(k, 0.65) : 0; });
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
        .attr('fill-opacity', function (d) {
          if (d.priorityLevel === 'Top priority') return 0.92;
          if (d.priorityLevel === 'Middle') return 0.90;
          return 0.84;
        })
        .attr('stroke', function (d) { return d.priorityLevel === 'Middle' ? '#16161D' : 'none'; })
        .attr('stroke-opacity', function (d) { return d.priorityLevel === 'Middle' ? 0.55 : 0; });

      distPaths.attr('stroke', function (f) {
        const isSel = activeDistrict !== 'ALL' && String(f.properties.district).toUpperCase() === activeDistrict;
        return isSel ? 'var(--ink)' : 'var(--muted)';
      });

      applyZoomScaleStyles(currentTransform.k, true);

      const scopeTitle = activeDistrict === 'ALL' ? 'Maharashtra' : U.toTitleCase(activeDistrict);
      const filterDesc = activeMode === 'top' ? ' (High vulnerability only)' : '';
      captionEl.textContent = 'FIG. 02 — Spatial distribution of ranked GPs in ' + scopeTitle + filterDesc;
      sourceEl.textContent =
        'Source: dashboard/data/geo.js + dashboard/data/data.js · ' + U.formatIndianNumber(activePts.length) + ' mapped GPs shown';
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
        ['Vulnerability level', U.tierLabel(g.priorityLevel) + ' (#' + U.formatIndianNumber(g.stateRank) + ')'],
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
        { key: 'top', label: 'High-vulnerability GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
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
    const seeAllLink = document.getElementById('sec03-see-all');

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
      const rankKey = scope === 'ALL' ? 'stateRank' : 'rankInDistrict';
      const top10 = store.rankedGPs
        .filter(function (g) { return scope === 'ALL' || g.district === scope; })
        .slice()
        .sort(function (a, b) {
          if (a[rankKey] !== b[rankKey]) return a[rankKey] - b[rankKey];
          return a.stateRank - b.stateRank;
        })
        .slice(0, 10);

      captionEl.textContent = scope === 'ALL'
        ? 'FIG. 03 — Top 10 highest-vulnerability Gram Panchayats statewide'
        : 'FIG. 03 — Top 10 highest-vulnerability Gram Panchayats in ' + U.toTitleCase(scope);

      U.renderTable(
        stage,
        [
          {
            key: rankKey,
            label: scope === 'ALL' ? 'Rank' : 'Rank in district',
            numeric: true,
            format: function (v) { return '#' + U.formatIndianNumber(v); }
          },
          {
            key: 'gpTitle',
            label: 'GP',
            render: function (g) {
              const span = U.htmlEl('span', 'district-tag');
              const dot = U.htmlEl('span', 'reg-dot');
              dot.style.background = U.TIER_COLORS[g.priorityLevel];
              if (g.priorityLevel === 'Middle') {
                dot.style.border = '1px solid rgba(22, 22, 29, 0.45)';
              }
              span.appendChild(dot);
              span.appendChild(document.createTextNode(g.gpTitle));
              return span;
            }
          },
          { key: 'blockTitle', label: 'Block' },
          { key: 'districtTitle', label: 'District' },
          { key: 'likelyDropout', label: 'Dropout risk %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
          { key: 'hardshipScore', label: 'Hardship', numeric: true, format: function (v) { return Math.round(v); } },
          { key: 'childrenAtRisk', label: 'Children at risk', numeric: true, format: function (v) { return U.formatIndianNumber(v); } }
        ],
        top10,
        {
          defaultSort: rankKey,
          defaultDir: 'asc',
          onRowClick: function (g) {
            global.FolioGPPanel.open(g, store);
          },
          rowTitle: 'Click to open GP calculation panel'
        }
      );

      const tbl = stage.querySelector('table');
      if (tbl) tbl.classList.add('sec03-table');

      U.renderTable(
        tableWrap,
        [
          { key: 'stateRank', label: 'State rank', numeric: true },
          { key: 'rankInDistrict', label: 'Rank in district', numeric: true },
          { key: 'gpTitle', label: 'GP' },
          { key: 'blockTitle', label: 'Block' },
          { key: 'districtTitle', label: 'District' },
          { key: 'likelyDropout', label: 'Dropout risk %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
          { key: 'priorityScore', label: 'Priority score', numeric: true, format: function (v) { return v.toFixed(1); } },
          { key: 'socialRank', label: 'Social rank', numeric: true, format: function (v) { return v.toFixed(1); } },
          { key: 'hardshipRank', label: 'Hardship rank', numeric: true, format: function (v) { return v.toFixed(1); } },
          { key: 'children6_15', label: 'Children 6–15', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
          { key: 'childrenAtRisk', label: 'Children at risk', numeric: true, format: function (v) { return U.formatIndianNumber(v); } }
        ],
        top10,
        { defaultSort: rankKey, defaultDir: 'asc' }
      );
    }

    draw();
    distSelect.addEventListener('change', draw);

    if (seeAllLink) {
      seeAllLink.addEventListener('click', function (e) {
        const target = document.getElementById('sec-08');
        if (target && typeof target.scrollIntoView === 'function') {
          e.preventDefault();
          try {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } catch (_) {
            target.scrollIntoView();
          }
          if (global.history && typeof global.history.replaceState === 'function') {
            global.history.replaceState(null, '', '#sec-08');
          }
        }
      });
    }
  }

  /* ========================================================================
     SECTION 07B — Blocks With the Most High-Vulnerability GPs
     ======================================================================== */
  function renderSection08Blocks(store) {
    const stage = document.getElementById('sec08-blocks-stage');
    const distSelect = document.getElementById('sec08-blocks-district');
    const hintEl = document.getElementById('sec08-blocks-hint');
    const captionEl = document.getElementById('sec08b-caption');
    const sourceEl = document.getElementById('sec08b-source');
    const tableWrap = document.getElementById('sec08b-table-wrap');
    let activeMode = 'count';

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
      const isShare = activeMode === 'share';
      const filtered = store.blockAggs
        .filter(function (b) {
          if (!(scope === 'ALL' || b.district === scope)) return false;
          if (!(b.topGPs > 0)) return false;
          if (isShare && b.gps < 20) return false;
          return true;
        })
        .map(function (b) {
          return Object.assign({}, b, {
            sharePct: b.gps > 0 ? (b.topGPs / b.gps) * 100 : 0
          });
        })
        .sort(function (a, b) {
          if (isShare) {
            if (b.sharePct !== a.sharePct) return b.sharePct - a.sharePct;
            if (b.topGPs !== a.topGPs) return b.topGPs - a.topGPs;
          } else {
            if (b.topGPs !== a.topGPs) return b.topGPs - a.topGPs;
            if (b.sharePct !== a.sharePct) return b.sharePct - a.sharePct;
          }
          return b.topRiskChildren - a.topRiskChildren;
        });

      const top15 = filtered.slice(0, 15);
      const scopeLabel = scope === 'ALL' ? 'Maharashtra' : U.toTitleCase(scope);
      if (isShare) {
        captionEl.textContent = 'FIG. 07B — Top ' + top15.length + ' blocks by % High-vulnerability GPs (' + scopeLabel + ' · ≥20 GPs)';
        sourceEl.textContent = 'Source: SECC_GP_Ranking.csv · ' + filtered.length + ' blocks (≥20 GPs with High-vulnerability GPs)';
        if (hintEl) hintEl.textContent = 'Blocks with ≥20 GPs · hover bars for children at risk';
      } else {
        captionEl.textContent = 'FIG. 07B — Top ' + top15.length + ' blocks by High-vulnerability GPs (' + scopeLabel + ')';
        sourceEl.textContent = 'Source: SECC_GP_Ranking.csv · ' + filtered.length + ' blocks with High-vulnerability GPs';
        if (hintEl) hintEl.textContent = 'Top 15 blocks · hover bars for children at risk';
      }

      stage.innerHTML = '';
      if (top15.length === 0) {
        stage.appendChild(U.htmlEl('p', 'muted-note', isShare ? 'No blocks with ≥20 GPs and High-vulnerability GPs in this selection.' : 'No High-vulnerability GPs in this selection.'));
      } else {
        const W = 650;
        const padL = scope === 'ALL' ? 186 : 142;
        const padR = isShare ? 148 : 92;
        const padT = 14;
        const rowH = 26;
        const H = padT + top15.length * rowH + 14;
        const plotW = W - padL - padR;
        const maxTop = Math.max.apply(null, top15.map(function (b) { return b.topGPs; }));

        const svg = U.svgEl('svg', {
          viewBox: '0 0 ' + W + ' ' + H,
          role: 'img',
          'aria-label': isShare ? 'Top 15 blocks by share of High-vulnerability GPs' : 'Top 15 blocks by count of High-vulnerability GPs'
        });

        top15.forEach(function (b, idx) {
          const y = padT + idx * rowH;
          const lbl = scope === 'ALL' ? (b.blockTitle + ' (' + b.districtTitle + ')') : b.blockTitle;
          svg.appendChild(U.svgEl('text', {
            x: padL - 10, y: y + 16,
            fill: 'var(--ink)', 'font-size': '11.5', 'font-weight': '500', 'text-anchor': 'end'
          }, lbl));

          const w = isShare
            ? Math.max(3, (b.sharePct / 100) * plotW)
            : Math.max(3, (b.topGPs / maxTop) * plotW);
          const rect = U.svgEl('rect', {
            x: padL, y: y + 4, width: w, height: 17, fill: U.TIER_COLORS['Top priority']
          });
          U.bindTooltip(rect, function () {
            return {
              title: b.blockTitle + ' block (' + b.districtTitle + ')',
              rows: [
                ['High-vulnerability GPs', b.topGPs + ' of ' + b.gps + ' GPs (' + b.sharePct.toFixed(1) + '%)'],
                ['Children at risk (block total)', U.formatIndianNumber(b.childrenAtRisk)],
                ['At risk in High-vulnerability GPs', U.formatIndianNumber(b.topRiskChildren)],
                ['Children 6–15 in block', U.formatIndianNumber(b.children6_15)]
              ]
            };
          });
          svg.appendChild(rect);

          const valText = isShare
            ? (b.topGPs + ' / ' + b.gps + ' GPs (' + b.sharePct.toFixed(1) + '%)')
            : (b.topGPs + ' / ' + b.gps + ' GPs');
          svg.appendChild(U.svgEl('text', {
            x: padL + w + 8, y: y + 16,
            fill: 'var(--muted)', 'font-size': '11', class: 'mono'
          }, valText));
        });

        stage.appendChild(svg);
      }

      U.renderTable(
        tableWrap,
        [
          { key: 'blockTitle', label: 'Block' },
          { key: 'districtTitle', label: 'District' },
          { key: 'topGPs', label: 'High-vulnerability GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
          { key: 'gps', label: 'Total GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
          { key: 'sharePct', label: '% High GPs', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
          { key: 'childrenAtRisk', label: 'Block children at risk', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
          { key: 'topRiskChildren', label: 'At risk in High GPs', numeric: true, format: function (v) { return U.formatIndianNumber(v); } }
        ],
        filtered,
        { defaultSort: isShare ? 'sharePct' : 'topGPs', defaultDir: 'desc' }
      );
    }

    draw();
    distSelect.addEventListener('change', draw);
    U.initToggleGroup('sec08-blocks-mode-toggle', function (btn) {
      activeMode = btn.getAttribute('data-mode') || 'count';
      draw();
    });
    setBlocksDistrictFn = function (districtCode) {
      if (!distSelect) return;
      distSelect.value = districtCode || 'ALL';
      draw();
    };
  }

  /* ========================================================================
     SECTION 11 — All GPs (Full-Width 27,665 GP Explorer + Autocomplete + CSV)
     ======================================================================== */
  function renderSection11AllGPs(store) {
    const stage = document.getElementById('sec11-stage');
    const combo = document.getElementById('sec11-combo');
    const searchInput = document.getElementById('sec11-search');
    const clearBtn = document.getElementById('sec11-search-clear');
    const acList = document.getElementById('sec11-ac-list');
    const distSelect = document.getElementById('sec11-district-select');
    const allColsBtn = document.getElementById('sec11-all-cols-btn');
    const csvBtn = document.getElementById('sec11-download-csv');
    const showingEl = document.getElementById('sec11-showing-count');
    const showMoreBtn = document.getElementById('sec11-show-more');
    if (!stage) return;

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

    const PAGE_SIZE = 30;
    let query = '';
    let activeDistrict = 'ALL';
    let activeTier = 'All';
    let allCols = false;
    let sortCol = null;
    let sortDir = 'asc';
    let visibleLimit = PAGE_SIZE;

    let selectedGPKey = null;
    let pinnedGP = null;
    let scrollHighlighted = false;

    let acQuery = '';
    let acMatches = [];
    let acShownCount = 0;
    let acOpen = false;
    let acActiveIdx = -1;

    function shortTierLabel(level) {
      return U.tierShortLabel(level);
    }

    function tierClass(level) {
      if (global.FolioGPPanel && typeof global.FolioGPPanel.tierTagClass === 'function') {
        return global.FolioGPPanel.tierTagClass(level);
      }
      if (level === 'Top priority') return 'tier-tag tier-tag-top';
      if (level === 'Middle') return 'tier-tag tier-tag-mid';
      return 'tier-tag tier-tag-low';
    }

    function syncClearBtn() {
      if (clearBtn && searchInput) {
        clearBtn.hidden = searchInput.value.length === 0;
      }
    }

    function searchRelevance(g, qLower) {
      const gp = g.gpTitle.toLowerCase();
      if (gp === qLower) return 0;
      if (gp.indexOf(qLower) === 0) return 1;
      if (gp.indexOf(qLower) !== -1) return 2;
      if (g.blockTitle.toLowerCase().indexOf(qLower) !== -1) return 3;
      return 4;
    }

    function computeAcMatches() {
      const q = acQuery.trim().toLowerCase();
      const scope = activeDistrict;
      const rankKey = scope === 'ALL' ? 'stateRank' : 'rankInDistrict';

      const list = store.rankedGPs.filter(function (g) {
        if (scope !== 'ALL' && g.district !== scope) return false;
        if (!q) return true;
        return (g.gpTitle + ' ' + g.blockTitle + ' ' + g.districtTitle + ' ' + g.gpCode).toLowerCase().indexOf(q) !== -1;
      });

      list.sort(function (a, b) {
        if (q) {
          const ra = searchRelevance(a, q);
          const rb = searchRelevance(b, q);
          if (ra !== rb) return ra - rb;
        }
        if (a[rankKey] !== b[rankKey]) return a[rankKey] - b[rankKey];
        return a.stateRank - b.stateRank;
      });
      return list;
    }

    function appendAcBatch(startIdx, count) {
      if (!acList) return;
      const existingStatus = acList.querySelector('.ac-status');
      if (existingStatus && existingStatus.parentNode) {
        existingStatus.parentNode.removeChild(existingStatus);
      }

      const endIdx = Math.min(acMatches.length, startIdx + count);
      for (let i = startIdx; i < endIdx; i++) {
        const g = acMatches[i];
        const li = document.createElement('li');
        li.id = 'sec11-ac-opt-' + i;
        li.className = 'ac-item';
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', i === acActiveIdx ? 'true' : 'false');
        if (i === acActiveIdx) li.classList.add('is-active');

        const main = U.htmlEl('span', 'ac-main', g.gpTitle + ' · ' + g.blockTitle + ' · ' + g.districtTitle);
        const tag = U.htmlEl('span', tierClass(g.priorityLevel), shortTierLabel(g.priorityLevel));
        li.appendChild(main);
        li.appendChild(tag);

        li.addEventListener('click', function () {
          selectGP(g);
        });
        acList.appendChild(li);
      }

      acShownCount = endIdx;
      if (acShownCount < acMatches.length) {
        const statusLi = U.htmlEl(
          'li',
          'ac-status',
          'Showing ' + U.formatIndianNumber(acShownCount) + ' of ' + U.formatIndianNumber(acMatches.length) + ' GPs — scroll for more'
        );
        statusLi.setAttribute('aria-disabled', 'true');
        acList.appendChild(statusLi);
      }
    }

    function renderDropdown(openIt) {
      if (!acList) return;
      acMatches = computeAcMatches();
      acList.innerHTML = '';
      acShownCount = 0;
      acActiveIdx = -1;

      if (acMatches.length === 0) {
        const emptyLi = U.htmlEl('li', 'ac-empty', 'No matching Gram Panchayats');
        emptyLi.setAttribute('aria-disabled', 'true');
        acList.appendChild(emptyLi);
      } else {
        appendAcBatch(0, 50);
      }

      if (openIt) {
        acOpen = true;
        acList.hidden = false;
        acList.scrollTop = 0;
        if (searchInput) {
          searchInput.setAttribute('aria-expanded', 'true');
          searchInput.removeAttribute('aria-activedescendant');
        }
      }
    }

    function closeDropdown() {
      acOpen = false;
      acActiveIdx = -1;
      if (acList) acList.hidden = true;
      if (searchInput) {
        searchInput.setAttribute('aria-expanded', 'false');
        searchInput.removeAttribute('aria-activedescendant');
      }
    }

    function setActiveAcIndex(idx) {
      if (!acList || acMatches.length === 0) return;
      if (acActiveIdx >= 0) {
        const prev = document.getElementById('sec11-ac-opt-' + acActiveIdx);
        if (prev) {
          prev.classList.remove('is-active');
          prev.setAttribute('aria-selected', 'false');
        }
      }
      if (idx < 0 || idx >= acMatches.length) {
        acActiveIdx = -1;
        if (searchInput) searchInput.removeAttribute('aria-activedescendant');
        return;
      }
      while (idx >= acShownCount && acShownCount < acMatches.length) {
        appendAcBatch(acShownCount, 50);
      }
      acActiveIdx = idx;
      const cur = document.getElementById('sec11-ac-opt-' + idx);
      if (cur) {
        cur.classList.add('is-active');
        cur.setAttribute('aria-selected', 'true');
        if (searchInput) searchInput.setAttribute('aria-activedescendant', cur.id);
        if (typeof cur.scrollIntoView === 'function') {
          try { cur.scrollIntoView({ block: 'nearest' }); } catch (_) {}
        }
      }
    }

    function selectGP(gp) {
      if (!gp) return;
      if (searchInput) {
        searchInput.value = gp.gpTitle;
      }
      acQuery = gp.gpTitle;
      syncClearBtn();
      closeDropdown();

      selectedGPKey = gp.key;
      pinnedGP = gp;
      scrollHighlighted = true;
      draw();

      if (global.FolioGPPanel) {
        global.FolioGPPanel.open(gp, store);
      }
    }

    const tierSortMap = { 'Top priority': 1, 'Middle': 2, 'Low priority': 3 };
    const colPriorityRender = function (g) {
      return U.htmlEl('span', tierClass(g.priorityLevel), U.tierLabel(g.priorityLevel));
    };

    const COLS_DEFAULT = [
      { key: 'stateRank', label: 'State rank', numeric: true, format: function (v) { return '#' + U.formatIndianNumber(v); } },
      { key: 'gpTitle', label: 'GP', sticky: true },
      { key: 'blockTitle', label: 'Block' },
      { key: 'districtTitle', label: 'District' },
      { key: 'likelyDropout', label: 'Dropout risk %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
      { key: 'hardshipScore', label: 'Hardship score', numeric: true, format: function (v) { return String(Math.round(v)); } },
      { key: 'priorityLevel', label: 'Vulnerability level', sortValue: function (g) { return tierSortMap[g.priorityLevel] || 9; }, render: colPriorityRender },
      { key: 'childrenAtRisk', label: 'Children at risk', numeric: true, format: function (v) { return U.formatIndianNumber(v); } }
    ];

    const COLS_ALL = [
      { key: 'stateRank', label: 'State rank', numeric: true, format: function (v) { return '#' + U.formatIndianNumber(v); } },
      { key: 'districtTitle', label: 'District' },
      { key: 'blockTitle', label: 'Block' },
      { key: 'gpTitle', label: 'GP', sticky: true },
      { key: 'gpCode', label: 'GP code', cellClass: 'mono' },
      { key: 'likelyDropout', label: 'Dropout risk %', numeric: true, format: function (v) { return v.toFixed(1) + '%'; } },
      { key: 'socialRank', label: 'Social rank', numeric: true, format: function (v) { return v.toFixed(1); } },
      { key: 'hardshipScore', label: 'Hardship score', numeric: true, format: function (v) { return String(Math.round(v)); } },
      { key: 'hardshipRank', label: 'Hardship rank', numeric: true, format: function (v) { return v.toFixed(1); } },
      { key: 'priorityScore', label: 'Priority score', numeric: true, format: function (v) { return v.toFixed(1); } },
      { key: 'priorityLevel', label: 'Vulnerability level', sortValue: function (g) { return tierSortMap[g.priorityLevel] || 9; }, render: colPriorityRender },
      { key: 'rankInDistrict', label: 'Rank in district', numeric: true, format: function (v) { return '#' + U.formatIndianNumber(v); } },
      { key: 'children6_15', label: 'Children 6–15', numeric: true, format: function (v) { return U.formatIndianNumber(v); } },
      { key: 'childrenAtRisk', label: 'Children at risk', numeric: true, format: function (v) { return U.formatIndianNumber(v); } }
    ];

    let lastOrdered = [];

    function draw() {
      const q = query.trim().toLowerCase();
      const scope = activeDistrict;
      const defaultRankKey = scope === 'ALL' ? 'stateRank' : 'rankInDistrict';
      const columns = allCols ? COLS_ALL : COLS_DEFAULT;

      const matches = store.rankedGPs.filter(function (g) {
        if (scope !== 'ALL' && g.district !== scope) return false;
        if (activeTier !== 'All' && g.priorityLevel !== activeTier) return false;
        if (!q) return true;
        return (g.gpTitle + ' ' + g.blockTitle + ' ' + g.districtTitle + ' ' + g.gpCode).toLowerCase().indexOf(q) !== -1;
      });

      const sortColDef = sortCol ? columns.find(function (c) { return c.key === sortCol; }) : null;
      const ordered = matches.slice().sort(function (a, b) {
        if (sortCol) {
          const va = sortColDef && sortColDef.sortValue ? sortColDef.sortValue(a) : a[sortCol];
          const vb = sortColDef && sortColDef.sortValue ? sortColDef.sortValue(b) : b[sortCol];
          if (typeof va === 'number' && typeof vb === 'number') {
            if (va !== vb) return sortDir === 'asc' ? va - vb : vb - va;
          } else {
            const cmp = String(va).localeCompare(String(vb));
            if (cmp !== 0) return sortDir === 'asc' ? cmp : -cmp;
          }
        } else if (q) {
          const ra = searchRelevance(a, q);
          const rb = searchRelevance(b, q);
          if (ra !== rb) return ra - rb;
        }
        if (a[defaultRankKey] !== b[defaultRankKey]) return a[defaultRankKey] - b[defaultRankKey];
        return a.stateRank - b.stateRank;
      });

      lastOrdered = ordered;
      const baseShown = ordered.slice(0, visibleLimit);
      const allBaseShown = baseShown.length >= ordered.length;
      const shown = baseShown.slice();
      if (pinnedGP && shown.every(function (g) { return g.key !== pinnedGP.key; })) {
        shown.push(pinnedGP);
      }

      if (showingEl) {
        const totalAvail = Math.max(ordered.length, shown.length);
        showingEl.textContent = totalAvail === 0
          ? 'Showing 0 of 0 GPs'
          : 'Showing ' + U.formatIndianNumber(shown.length) + ' of ' + U.formatIndianNumber(totalAvail) + ' GPs';
      }
      if (showMoreBtn) {
        showMoreBtn.hidden = allBaseShown;
      }

      stage.innerHTML = '';
      const table = document.createElement('table');
      table.className = 'folio-table sec11-all-table';

      const thead = document.createElement('thead');
      const trHead = document.createElement('tr');
      const activeSortKey = sortCol || (q ? null : 'stateRank');
      columns.forEach(function (col) {
        const th = document.createElement('th');
        th.className = (col.numeric ? 'num-col ' : '') + (col.sticky ? 'is-gp-sticky ' : '') + 'is-sortable';
        th.appendChild(document.createTextNode(col.label));
        const ind = U.htmlEl(
          'span',
          'sort-ind',
          activeSortKey === col.key ? (sortDir === 'asc' ? '▲' : '▼') : '↕'
        );
        th.appendChild(ind);
        th.addEventListener('click', function () {
          if (sortCol === col.key) {
            sortDir = sortDir === 'asc' ? 'desc' : 'asc';
          } else {
            sortCol = col.key;
            sortDir = col.key === 'stateRank' || col.key === 'rankInDistrict' || !col.numeric ? 'asc' : 'desc';
          }
          draw();
        });
        trHead.appendChild(th);
      });
      thead.appendChild(trHead);
      table.appendChild(thead);

      let highlightedTr = null;
      const tbody = document.createElement('tbody');
      if (shown.length === 0) {
        const trEmpty = document.createElement('tr');
        const tdEmpty = U.htmlEl('td', 'mono', 'No matching Gram Panchayats');
        tdEmpty.colSpan = columns.length;
        trEmpty.appendChild(tdEmpty);
        tbody.appendChild(trEmpty);
      } else {
        shown.forEach(function (g) {
          const tr = document.createElement('tr');
          tr.className = 'clickable-row';
          if (selectedGPKey && g.key === selectedGPKey) {
            tr.classList.add('is-highlighted');
            highlightedTr = tr;
          }
          tr.tabIndex = 0;
          tr.title = 'Click to open GP calculation panel';
          tr.addEventListener('click', function () {
            selectedGPKey = g.key;
            stage.querySelectorAll('tbody tr.is-highlighted').forEach(function (el) {
              el.classList.remove('is-highlighted');
            });
            tr.classList.add('is-highlighted');
            global.FolioGPPanel.open(g, store);
          });
          tr.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              tr.click();
            }
          });
          columns.forEach(function (col) {
            const td = document.createElement('td');
            if (col.numeric) td.classList.add('num-col');
            if (col.sticky) td.classList.add('is-gp-sticky');
            if (col.cellClass) td.classList.add(col.cellClass);
            if (col.render) {
              td.appendChild(col.render(g));
            } else {
              const raw = g[col.key];
              td.textContent = col.format ? col.format(raw, g) : (raw !== undefined && raw !== null ? String(raw) : '—');
            }
            tr.appendChild(td);
          });
          tbody.appendChild(tr);
        });
      }
      table.appendChild(tbody);
      stage.appendChild(table);

      if (scrollHighlighted && highlightedTr && typeof highlightedTr.scrollIntoView === 'function') {
        scrollHighlighted = false;
        try { highlightedTr.scrollIntoView({ block: 'nearest' }); } catch (_) {}
      }
    }

    syncClearBtn();
    draw();

    if (searchInput) {
      searchInput.addEventListener('focus', function () {
        renderDropdown(true);
      });
      searchInput.addEventListener('click', function () {
        if (!acOpen) renderDropdown(true);
      });
      searchInput.addEventListener('input', function () {
        query = searchInput.value;
        acQuery = searchInput.value;
        sortCol = null;
        sortDir = 'asc';
        visibleLimit = PAGE_SIZE;
        pinnedGP = null;
        syncClearBtn();
        draw();
        renderDropdown(true);
      });
      searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (!acOpen) renderDropdown(true);
          if (acMatches.length > 0) {
            setActiveAcIndex(acActiveIdx < 0 ? 0 : Math.min(acMatches.length - 1, acActiveIdx + 1));
          }
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (!acOpen) renderDropdown(true);
          if (acMatches.length > 0) {
            setActiveAcIndex(acActiveIdx <= 0 ? 0 : acActiveIdx - 1);
          }
        } else if (e.key === 'Enter') {
          if (acOpen && acMatches.length > 0) {
            e.preventDefault();
            const pick = acMatches[acActiveIdx >= 0 ? acActiveIdx : 0];
            selectGP(pick);
          }
        } else if (e.key === 'Escape') {
          if (acOpen) {
            e.preventDefault();
            e.stopPropagation();
            closeDropdown();
          }
        }
      });
    }

    if (clearBtn && searchInput) {
      clearBtn.addEventListener('click', function () {
        searchInput.value = '';
        query = '';
        acQuery = '';
        sortCol = null;
        sortDir = 'asc';
        visibleLimit = PAGE_SIZE;
        selectedGPKey = null;
        pinnedGP = null;
        syncClearBtn();
        draw();
        renderDropdown(true);
        searchInput.focus();
      });
    }

    if (acList) {
      acList.addEventListener('scroll', function () {
        if (!acOpen || acShownCount >= acMatches.length) return;
        if (acList.scrollTop + acList.clientHeight >= acList.scrollHeight - 48) {
          appendAcBatch(acShownCount, 50);
        }
      });
    }

    document.addEventListener('click', function (e) {
      if (acOpen && combo && !combo.contains(e.target)) {
        closeDropdown();
      }
    });
    document.addEventListener('focusin', function (e) {
      if (acOpen && combo && !combo.contains(e.target)) {
        closeDropdown();
      }
    });

    if (distSelect) {
      distSelect.addEventListener('change', function () {
        activeDistrict = distSelect.value || 'ALL';
        sortCol = null;
        sortDir = 'asc';
        visibleLimit = PAGE_SIZE;
        if (pinnedGP) {
          selectedGPKey = null;
          pinnedGP = null;
          if (searchInput) searchInput.value = '';
          query = '';
          acQuery = '';
          syncClearBtn();
        }
        draw();
        if (acOpen) renderDropdown(true);
      });
    }

    U.initToggleGroup('sec11-tier-toggle', function (btn) {
      activeTier = btn.getAttribute('data-level') || 'All';
      visibleLimit = PAGE_SIZE;
      pinnedGP = null;
      draw();
    });

    if (allColsBtn) {
      allColsBtn.addEventListener('click', function () {
        allCols = !allCols;
        allColsBtn.classList.toggle('is-active', allCols);
        allColsBtn.setAttribute('aria-pressed', allCols ? 'true' : 'false');
        draw();
      });
    }

    if (showMoreBtn) {
      showMoreBtn.addEventListener('click', function () {
        visibleLimit += PAGE_SIZE;
        draw();
      });
    }

    if (csvBtn) {
      csvBtn.addEventListener('click', function () {
        const headers = [
          'State rank', 'District', 'Block', 'GP', 'GP code',
          'Dropout risk %', 'Social rank', 'Hardship score', 'Hardship rank',
          'Priority score', 'Vulnerability level', 'Rank in district',
          'Children 6-15', 'Children at risk'
        ];
        const rows = lastOrdered.map(function (g) {
          return [
            g.stateRank,
            g.districtTitle,
            g.blockTitle,
            g.gpTitle,
            g.gpCode,
            g.likelyDropout.toFixed(2),
            g.socialRank.toFixed(1),
            Math.round(g.hardshipScore),
            g.hardshipRank.toFixed(1),
            g.priorityScore.toFixed(1),
            U.tierLabel(g.priorityLevel),
            g.rankInDistrict,
            g.children6_15,
            g.childrenAtRisk
          ];
        });
        const suffix = activeDistrict === 'ALL' ? '' : '_' + activeDistrict.toLowerCase().replace(/[^a-z0-9]+/g, '_');
        U.downloadCSV('maharashtra_all_gps' + suffix + '.csv', headers, rows);
      });
    }
  }

  global.FolioGeo = {
    render: renderGeoAndInteractiveSections,
    setBlocksDistrict: function (districtCode) {
      if (setBlocksDistrictFn) setBlocksDistrictFn(districtCode);
    }
  };
})(window);
