(function (global) {
  'use strict';

  const U = global.FolioUtils;

  const FACTOR_META = [
    { key: 'mgnrega', label: 'MGNREGA work', xAxisLabel: '% of households (2011 count) given work — avg 2018–23', shortLabel: 'Avg % households given work' },
    { key: 'pct_cotton', label: 'Cotton', xAxisLabel: '% crop area Cotton — avg 2018–23', shortLabel: 'Avg % area Cotton' },
    { key: 'pct_sugarcane', label: 'Sugarcane', xAxisLabel: '% crop area Sugarcane — avg 2018–23', shortLabel: 'Avg % area Sugarcane' },
    { key: 'pct_cereals', label: 'Cereals', xAxisLabel: '% crop area Cereals — avg 2018–23', shortLabel: 'Avg % area Cereals' },
    { key: 'pct_pulses', label: 'Pulses', xAxisLabel: '% crop area Pulses — avg 2018–23', shortLabel: 'Avg % area Pulses' },
    { key: 'pct_oilseeds', label: 'Oilseeds', xAxisLabel: '% crop area Oilseeds — avg 2018–23', shortLabel: 'Avg % area Oilseeds' }
  ];

  const STAGE_META = {
    overall: { label: 'Overall (Classes 1–10)', short: 'Overall', prop: 'overall' },
    primary: { label: 'Primary (Classes 1–5)', short: 'Primary', prop: 'primary' },
    upper: { label: 'Upper primary (Classes 6–8)', short: 'Upper primary', prop: 'upper' },
    secondary: { label: 'Secondary (Classes 9–10)', short: 'Secondary', prop: 'secondary' }
  };

  function getRhoBand(rho) {
    const a = Math.abs(rho);
    if (a < 0.2) return 'very weak';
    if (a < 0.4) return 'weak';
    if (a <= 0.6) return 'moderate';
    return 'strong';
  }

  function formatRhoLinkLabel(rho) {
    const band = getRhoBand(rho);
    return rho < 0 ? band + ' opposite link' : band + ' link';
  }

  function formatStrengthCell(rho) {
    const band = getRhoBand(rho);
    const cap = band.charAt(0).toUpperCase() + band.slice(1);
    return rho < 0 ? cap + ' (opposite)' : cap;
  }

  function formatRhoCaption(rho) {
    return 'ρ = ' + rho.toFixed(2) + ' (' + formatRhoLinkLabel(rho) + '; 0 = none, 1 = perfect)';
  }

  function populateDistrictSelect(selectEl, store, allLabel) {
    if (!selectEl) return;
    const prev = selectEl.value || 'MAHARASHTRA';
    selectEl.innerHTML = '';
    const optAll = document.createElement('option');
    optAll.value = 'MAHARASHTRA';
    optAll.textContent = allLabel || 'Maharashtra (All 34 rural districts)';
    selectEl.appendChild(optAll);

    const dists = (store.districtAggs || []).slice().sort(function (a, b) {
      return a.districtTitle.localeCompare(b.districtTitle);
    });
    dists.forEach(function (d) {
      const opt = document.createElement('option');
      opt.value = d.district;
      opt.textContent = d.districtTitle;
      selectEl.appendChild(opt);
    });
    selectEl.value = dists.some(function (d) { return d.district === prev; }) ? prev : 'MAHARASHTRA';
  }

  function getDistrictTitle(store, distKey) {
    if (!distKey || distKey === 'MAHARASHTRA') return 'Maharashtra';
    const dObj = store.districtMap ? store.districtMap[distKey] : null;
    return dObj ? dObj.districtTitle : U.toTitleCase(distKey);
  }

  function appendLegendSwatch(container, bg, label, isDot, borderStyle) {
    const span = document.createElement('span');
    const sw = U.htmlEl('i', isDot ? 'swatch dot' : 'swatch');
    sw.style.background = bg;
    if (borderStyle) sw.style.border = borderStyle;
    span.appendChild(sw);
    span.appendChild(document.createTextNode(label));
    container.appendChild(span);
  }

  function niceBounds(values, options) {
    const opts = options || {};
    const valid = values.filter(function (v) { return v !== null && v !== undefined && Number.isFinite(v); });
    if (!valid.length) return { min: -1, max: 5, ticks: [-1, 0, 1, 2, 3, 4, 5] };

    let lo = Math.min.apply(null, valid);
    let hi = Math.max.apply(null, valid);

    if (opts.includeZeroHeadroom) {
      lo = Math.min(lo, -0.45);
      hi = Math.max(hi, 0.8);
    } else if (opts.forceZero) {
      if (lo > 0) lo = 0;
      if (hi < 0) hi = 0;
    }

    const minSpan = opts.minSpan !== undefined ? opts.minSpan : Math.max(0.2, Math.abs(hi) * 0.14);
    if (hi - lo < minSpan) {
      const mid = (hi + lo) / 2;
      lo = mid - minSpan / 2;
      hi = mid + minSpan / 2;
      if (opts.includeZeroHeadroom) lo = Math.min(lo, -0.45);
      if (opts.forceZero && lo > 0 && !opts.includeZeroHeadroom) lo = 0;
    }

    const span = hi - lo;
    const rawStep = span / (opts.tickCount || 4);
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const norm = rawStep / mag;
    let step = mag;
    if (norm > 5) step = 10 * mag;
    else if (norm > 2.5) step = 5 * mag;
    else if (norm > 1.5) step = 2 * mag;

    let niceMin = Math.floor((lo - span * 0.08) / step) * step;
    if (opts.includeZeroHeadroom && niceMin >= 0) niceMin = -step;
    if (opts.forceZero && !opts.includeZeroHeadroom && lo >= 0 && niceMin < 0) niceMin = 0;

    let niceMax = Math.ceil((hi + span * 0.1) / step) * step;
    if (niceMax <= niceMin) niceMax = niceMin + step;

    const ticks = [];
    for (let v = niceMin; v <= niceMax + step * 0.01; v += step) {
      ticks.push(Math.round(v * 1000) / 1000);
    }
    return { min: niceMin, max: niceMax, ticks: ticks };
  }

  function splitSegments(years, values, breakYear, breakAfterYear) {
    const segs = [];
    let cur = [];
    for (let i = 0; i < years.length; i++) {
      const yr = years[i];
      const v = values[i];
      if (yr === breakYear || v === null || v === undefined || !Number.isFinite(v)) {
        if (cur.length) {
          segs.push(cur);
          cur = [];
        }
      } else {
        cur.push({ idx: i, year: yr, value: v });
        if (yr === breakAfterYear) {
          segs.push(cur);
          cur = [];
        }
      }
    }
    if (cur.length) segs.push(cur);
    return segs;
  }

  function buildPath(pts) {
    return pts.map(function (p, i) {
      return (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ',' + p.y.toFixed(1);
    }).join(' ');
  }

  function drawCovidAndBreakBand(svg, years, xScale, plotW, padL, yTop, height, opts) {
    const o = opts || {};
    const idx20 = years.indexOf('2020-21');
    const idx21 = years.indexOf('2021-22');
    const idx22 = years.indexOf('2022-23');
    const step = years.length > 1 ? plotW / (years.length - 1) : plotW;

    if (idx20 !== -1) {
      const rightIdx = idx21 !== -1 ? idx21 : idx20;
      const x0 = Math.max(padL, xScale(idx20) - step * 0.42);
      const x1 = Math.min(padL + plotW, xScale(rightIdx) + step * 0.42);
      svg.appendChild(U.svgEl('rect', {
        x: x0,
        y: yTop,
        width: Math.max(8, x1 - x0),
        height: height,
        fill: 'rgba(91, 75, 224, 0.085)'
      }));
      svg.appendChild(U.svgEl('text', {
        x: (x0 + x1) / 2,
        y: yTop + 13,
        fill: '#5B4BE0',
        'font-size': '9.5',
        'font-weight': '600',
        'text-anchor': 'middle'
      }, 'COVID school closures'));
    }

    if (idx21 !== -1) {
      const bx = o.breakBetween && idx22 !== -1
        ? (xScale(idx21) + xScale(idx22)) / 2
        : xScale(idx21);
      svg.appendChild(U.svgEl('line', {
        x1: bx,
        y1: yTop + 18,
        x2: bx,
        y2: yTop + height,
        stroke: '#D64545',
        'stroke-width': '1.2',
        'stroke-dasharray': '4,3',
        'stroke-opacity': '0.68'
      }));
      svg.appendChild(U.svgEl('text', {
        x: bx,
        y: yTop + 28,
        fill: '#D64545',
        'font-size': '8.8',
        'font-weight': '600',
        'text-anchor': 'middle',
        class: 'mono'
      }, o.breakLabel || '2021-22 break'));
    }
  }

  function drawZeroLine(svg, padL, W, padR, yTop, plotH, yScale, zeroRange, zeroNote) {
    if (!(zeroRange.min <= 0 && zeroRange.max >= 0)) return;
    const yZero = yScale(0);
    svg.appendChild(U.svgEl('line', {
      x1: padL,
      y1: yZero,
      x2: W - padR,
      y2: yZero,
      stroke: 'var(--ink)',
      'stroke-width': '1.25',
      'stroke-dasharray': '5,4',
      'stroke-opacity': '0.72'
    }));
    if (zeroNote === false) return;
    const roomBelow = (yTop + plotH) - yZero;
    const labelY = roomBelow >= 13 ? yZero + 11 : yZero - 5;
    svg.appendChild(U.svgEl('text', {
      x: W - padR - 4,
      y: labelY,
      fill: 'var(--muted)',
      'font-size': '9',
      'font-weight': '600',
      'text-anchor': 'end',
      class: 'mono'
    }, zeroNote || 'below 0 = more children joined than left'));
  }

  function drawYearTicks(svg, years, xScale, yBottom, mark2018) {
    years.forEach(function (yr, i) {
      const x = xScale(i);
      const label = (mark2018 && yr === '2018-19') ? '2018-19*' : yr;
      svg.appendChild(U.svgEl('line', {
        x1: x,
        y1: yBottom,
        x2: x,
        y2: yBottom + 5,
        stroke: 'var(--hairline)',
        'stroke-width': '1'
      }));
      svg.appendChild(U.svgEl('text', {
        x: x,
        y: yBottom + 18,
        fill: (mark2018 && yr === '2021-22') ? '#D64545' : 'var(--muted)',
        'font-size': '9.8',
        'text-anchor': 'middle',
        class: 'mono'
      }, label));
    });
  }

  function renderCollapsibleNotes(container, notesArr) {
    if (!container) return;
    container.innerHTML = '';
    const ul = U.htmlEl('ul', 'trend-notes-list');
    notesArr.forEach(function (item) {
      const li = document.createElement('li');
      const strong = U.htmlEl('strong', '', item.title + ': ');
      li.appendChild(strong);
      li.appendChild(document.createTextNode(item.body));
      ul.appendChild(li);
    });
    container.appendChild(ul);
  }

  function drawLineSeries(svg, years, seriesList, options) {
    const W = options.W || 640;
    const H = options.H || 305;
    const padL = options.padL || 58;
    const padR = options.padR || 26;
    const padT = options.padT || 34;
    const padB = options.padB || 42;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const allVals = [];
    seriesList.forEach(function (s) {
      s.values.forEach(function (v, idx) {
        if (s.breakYear && years[idx] === s.breakYear) return;
        if (v !== null && v !== undefined && Number.isFinite(v)) allVals.push(v);
      });
    });

    const b = niceBounds(allVals, {
      includeZeroHeadroom: Boolean(options.showZeroNote),
      forceZero: options.forceZero === true,
      minSpan: options.minSpan
    });

    const xScale = function (i) {
      return years.length > 1 ? padL + (i / (years.length - 1)) * plotW : padL + plotW / 2;
    };
    const yScale = function (v) {
      return padT + plotH - ((v - b.min) / (b.max - b.min)) * plotH;
    };

    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);

    drawCovidAndBreakBand(svg, years, xScale, plotW, padL, padT, plotH, {
      breakBetween: Boolean(options.breakBetween),
      breakLabel: options.breakLabel || '2021-22 break'
    });

    b.ticks.forEach(function (t) {
      const y = yScale(t);
      if (options.showZeroNote && Math.abs(t) < 1e-6) return;
      svg.appendChild(U.svgEl('line', {
        x1: padL,
        y1: y,
        x2: W - padR,
        y2: y,
        stroke: 'var(--hairline)',
        'stroke-width': '1',
        'stroke-dasharray': '2,3'
      }));
      svg.appendChild(U.svgEl('text', {
        x: padL - 8,
        y: y + 3.5,
        fill: 'var(--muted)',
        'font-size': '10',
        'text-anchor': 'end',
        class: 'mono'
      }, (options.yFormat ? options.yFormat(t) : t.toFixed(1) + '%')));
    });

    if (options.showZeroNote) {
      if (b.ticks.some(function (t) { return Math.abs(t) < 1e-6; })) {
        svg.appendChild(U.svgEl('text', {
          x: padL - 8,
          y: yScale(0) + 3.5,
          fill: 'var(--ink)',
          'font-size': '10',
          'font-weight': '600',
          'text-anchor': 'end',
          class: 'mono'
        }, '0.0%'));
      }
      drawZeroLine(svg, padL, W, padR, padT, plotH, yScale, b);
    }

    if (options.yLabel) {
      svg.appendChild(U.svgEl('text', {
        x: 13,
        y: padT + plotH / 2,
        fill: 'var(--muted)',
        'font-size': '10',
        'font-weight': '600',
        'text-anchor': 'middle',
        transform: 'rotate(-90 13 ' + (padT + plotH / 2) + ')'
      }, options.yLabel));
    }

    svg.appendChild(U.svgEl('line', {
      x1: padL,
      y1: padT + plotH,
      x2: W - padR,
      y2: padT + plotH,
      stroke: 'var(--ink)',
      'stroke-width': '1'
    }));
    drawYearTicks(svg, years, xScale, padT + plotH, options.mark2018 !== false);

    seriesList.forEach(function (s) {
      const segs = splitSegments(years, s.values, s.breakYear || null, s.breakAfterYear || null);
      segs.forEach(function (seg) {
        if (seg.length > 1) {
          const pathPts = seg.map(function (pt) {
            return { x: xScale(pt.idx), y: yScale(pt.value) };
          });
          svg.appendChild(U.svgEl('path', {
            d: buildPath(pathPts),
            fill: 'none',
            stroke: s.color,
            'stroke-width': String(s.width || 2.5),
            'stroke-dasharray': s.dash || null,
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round'
          }));
        }
        seg.forEach(function (pt) {
          const cx = xScale(pt.idx);
          const cy = yScale(pt.value);
          const dot = U.svgEl('circle', {
            cx: cx,
            cy: cy,
            r: String(s.dotRadius || 4.3),
            fill: s.color,
            stroke: s.dotStroke || 'var(--surface)',
            'stroke-width': '1.3'
          });
          U.bindTooltip(dot, function () {
            const yrTxt = pt.year === '2018-19' && options.mark2018 !== false ? '2018-19*' : pt.year;
            return {
              title: s.label + ' · ' + yrTxt,
              rows: options.tooltipRows ? options.tooltipRows(s, pt) : [
                [options.yLabel || 'Value', pt.value.toFixed(1) + '%']
              ]
            };
          });
          svg.appendChild(dot);

          if (s.labelPoints) {
            const showEdge = pt.idx === 0 || pt.idx === years.length - 1 || pt.idx === seg[seg.length - 1].idx || pt.idx === seg[0].idx;
            if (showEdge || s.labelAll) {
              const txtY = Math.max(padT + 11, Math.min(padT + plotH - 4, cy + (s.labelDy || -9)));
              const labelTxt = s.valueFormat ? s.valueFormat(pt.value) : pt.value.toFixed(1) + '%';
              svg.appendChild(U.svgEl('text', {
                x: cx,
                y: txtY,
                fill: s.textColor || s.color,
                'font-size': '10',
                'font-weight': '600',
                'text-anchor': 'middle',
                class: 'mono'
              }, labelTxt));
            }
          }
        });
      });
    });
  }

  function drawDistrictScatter(svg, points, options) {
    const W = 640;
    const H = 310;
    const padL = 56;
    const padR = 24;
    const padT = 22;
    const padB = 42;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const valid = points.filter(function (d) {
      return d.x !== null && d.y !== null && Number.isFinite(d.x) && Number.isFinite(d.y);
    });
    const bx = niceBounds(valid.map(function (d) { return d.x; }), { forceZero: true, minSpan: 5 });
    const by = niceBounds(valid.map(function (d) { return d.y; }), { includeZeroHeadroom: true, minSpan: 2 });

    const xScale = function (v) { return padL + ((v - bx.min) / (bx.max - bx.min)) * plotW; };
    const yScale = function (v) { return padT + plotH - ((v - by.min) / (by.max - by.min)) * plotH; };

    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);

    by.ticks.forEach(function (t) {
      const y = yScale(t);
      if (Math.abs(t) < 1e-6) return;
      svg.appendChild(U.svgEl('line', {
        x1: padL, y1: y, x2: W - padR, y2: y,
        stroke: 'var(--hairline)', 'stroke-width': '1', 'stroke-dasharray': '2,3'
      }));
      svg.appendChild(U.svgEl('text', {
        x: padL - 8, y: y + 3.5, fill: 'var(--muted)', 'font-size': '10', 'text-anchor': 'end', class: 'mono'
      }, options.yFormat ? options.yFormat(t) : t.toFixed(1) + '%'));
    });

    if (by.ticks.some(function (t) { return Math.abs(t) < 1e-6; })) {
      svg.appendChild(U.svgEl('text', {
        x: padL - 8, y: yScale(0) + 3.5, fill: 'var(--ink)', 'font-size': '10', 'font-weight': '600', 'text-anchor': 'end', class: 'mono'
      }, options.yFormat ? options.yFormat(0) : '0.0%'));
    }
    drawZeroLine(svg, padL, W, padR, padT, plotH, yScale, by, options.zeroNote);

    bx.ticks.forEach(function (t) {
      const x = xScale(t);
      svg.appendChild(U.svgEl('line', {
        x1: x, y1: padT, x2: x, y2: padT + plotH,
        stroke: 'var(--hairline)', 'stroke-width': '1', 'stroke-dasharray': '2,3'
      }));
      svg.appendChild(U.svgEl('text', {
        x: x, y: padT + plotH + 17, fill: 'var(--muted)', 'font-size': '10', 'text-anchor': 'middle', class: 'mono'
      }, options.xTickFormat ? options.xTickFormat(t) : t.toFixed(0) + '%'));
    });

    svg.appendChild(U.svgEl('line', {
      x1: padL, y1: padT + plotH, x2: W - padR, y2: padT + plotH,
      stroke: 'var(--ink)', 'stroke-width': '1'
    }));

    svg.appendChild(U.svgEl('text', {
      x: padL + plotW / 2, y: H - 6, fill: 'var(--muted)', 'font-size': '10.5', 'text-anchor': 'middle'
    }, options.xLabel));

    svg.appendChild(U.svgEl('text', {
      x: 13, y: padT + plotH / 2, fill: 'var(--muted)', 'font-size': '10', 'font-weight': '600',
      'text-anchor': 'middle', transform: 'rotate(-90 13 ' + (padT + plotH / 2) + ')'
    }, options.yLabel));

    const byX = valid.slice().sort(function (a, b) { return a.x - b.x; });
    const byY = valid.slice().sort(function (a, b) { return a.y - b.y; });
    const labelSet = new Set();
    if (byX.length) {
      labelSet.add(byX[0].district);
      labelSet.add(byX[byX.length - 1].district);
    }
    if (byY.length) {
      labelSet.add(byY[0].district);
      labelSet.add(byY[byY.length - 1].district);
      if (byY.length > 2) labelSet.add(byY[byY.length - 2].district);
    }
    if (options.selectedDistrict && options.selectedDistrict !== 'MAHARASHTRA') {
      labelSet.add(options.selectedDistrict);
    }

    const placedBoxes = [];
    const sorted = valid.slice().sort(function (a, b) {
      const aSel = a.district === options.selectedDistrict ? 1 : 0;
      const bSel = b.district === options.selectedDistrict ? 1 : 0;
      return aSel - bSel;
    });

    sorted.forEach(function (d) {
      const cx = xScale(d.x);
      const cy = yScale(d.y);
      const isSel = d.district === options.selectedDistrict;
      const dot = U.svgEl('circle', {
        cx: cx,
        cy: cy,
        r: isSel ? '7.2' : '5.2',
        fill: U.REGION_COLORS[d.region] || '#5B4BE0',
        'fill-opacity': isSel ? '1' : '0.84',
        stroke: isSel ? 'var(--ink)' : 'var(--surface)',
        'stroke-width': isSel ? '2.2' : '1.2'
      });
      U.bindTooltip(dot, function () {
        return {
          title: d.districtTitle + ' (' + d.region + ')',
          rows: [
            [options.xShortLabel || options.xLabel, options.xFormat ? options.xFormat(d.x) : d.x.toFixed(1) + '%'],
            [options.yTooltipLabel || 'Children lost between classes (%)', options.yFormat ? options.yFormat(d.y) : d.y.toFixed(1) + '%']
          ]
        };
      });
      svg.appendChild(dot);

      if (labelSet.has(d.district)) {
        const anchorRight = cx > W - padR - 80;
        const lx = anchorRight ? cx - 9 : cx + 9;
        const ly = Math.max(padT + 10, Math.min(padT + plotH - 6, cy + 3));
        const wApprox = d.districtTitle.length * 6.2 + 8;
        const box = {
          x1: anchorRight ? lx - wApprox : lx,
          x2: anchorRight ? lx : lx + wApprox,
          y1: ly - 10,
          y2: ly + 3
        };
        const overlaps = placedBoxes.some(function (p) {
          return !(box.x2 < p.x1 || box.x1 > p.x2 || box.y2 < p.y1 || box.y1 > p.y2);
        });
        if (!overlaps || isSel) {
          placedBoxes.push(box);
          svg.appendChild(U.svgEl('text', {
            x: lx,
            y: ly,
            fill: 'var(--ink)',
            'font-size': isSel ? '10.5' : '9.5',
            'font-weight': isSel ? '700' : '600',
            'text-anchor': anchorRight ? 'end' : 'start'
          }, d.districtTitle));
        }
      }
    });
  }

  function initNotesToggles() {
    document.querySelectorAll('.notes-toggle-btn').forEach(function (btn) {
      if (btn.dataset.bound === '1') return;
      btn.dataset.bound = '1';
      btn.addEventListener('click', function () {
        const target = document.getElementById(btn.getAttribute('data-target'));
        if (!target) return;
        const isHidden = target.hidden;
        target.hidden = !isHidden;
        btn.textContent = isHidden ? 'Hide notes ↑' : 'Notes ↓';
      });
    });
  }

  /* ========================================================================
     SECTION 11 — Children lost / Enrolment (2018–26)
     ======================================================================== */
  function renderSection11(store) {
    const T = store.trends;
    if (!T || !T.hasUdiseDistrict) {
      U.renderSectionError('trend11-stage', 'UDISE yearly dataset unavailable', store.errors.udiseDistrict || 'UDISE_District_Year_v2.csv failed to load.');
      return;
    }

    const selectEl = document.getElementById('trend11-district-select');
    const stageGroupEl = document.getElementById('trend11-stage-toggle');
    const stageEl = document.getElementById('trend11-stage');
    const headlineEl = document.getElementById('trend11-headline');
    const howReadEl = document.getElementById('trend11-how-read');
    const gapNote = document.getElementById('trend11-gap-note');
    const notesWrap = document.getElementById('trend11-notes-wrap');
    const captionEl = document.getElementById('trend11-caption');
    const sourceEl = document.getElementById('trend11-source');
    const legendEl = document.getElementById('trend11-legend');
    const allColsBtn = document.getElementById('trend11-all-cols-btn');
    const tableInner = document.getElementById('trend11-table-inner');
    const lossViewControls = document.getElementById('trend11-loss-view-controls');
    const enrolmentViewControls = document.getElementById('trend11-enrolment-view-controls');
    const simpleTitle = document.getElementById('trend11-simple-title');

    populateDistrictSelect(selectEl, store);

    const chartNotes = [
      { title: 'COVID school closures', body: 'Shaded band covers 2020-21 and 2021-22.' },
      { title: '2021-22 break', body: 'UDISE removed duplicate records after 2021-22, so transition loss leaves a gap at 2021-22 (excluded from averages) and enrolment breaks between 2021-22 and 2022-23.' },
      { title: '2018-19*', body: 'Children lost in 2018-19* is calculated without repeater data; later years include repeaters.' },
      { title: 'Below zero', body: 'On children lost charts, values below the dashed 0% line mean more children joined those grades than left.' }
    ];

    let activeMode = 'loss'; // 'loss' | 'enrolment'
    let activeStage = 'overall';
    let activeLossView = 'simple';
    let activeEnrolmentView = 'simple';
    let showAllCols = false;

    function fmtEnrolMove(pct) {
      if (pct <= -0.1) return 'fell ' + Math.abs(pct).toFixed(1) + '%';
      if (pct >= 0.1) return 'rose ' + pct.toFixed(1) + '%';
      return 'stayed flat (' + pct.toFixed(1) + '%)';
    }

    function drawSimpleLoss(years, values, distTitle, stMeta) {
      // Convert the original percentages before rounding the printed numbers.
      const perThousand = values.map(function (v, i) {
        return years[i] !== '2021-22' && v !== null && Number.isFinite(v) ? v * 10 : null;
      });
      const W = Math.max(280, Math.min(640, stageEl.clientWidth - 32 || 640));
      const H = 340;
      const padL = 36;
      const padR = 12;
      const padT = 54;
      const padB = 74;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;
      const bounds = niceBounds(perThousand, { forceZero: true, minSpan: 10 });
      const yScale = function (v) { return padT + (bounds.max - v) / (bounds.max - bounds.min) * plotH; };
      const zeroY = yScale(0);
      const step = plotW / years.length;
      const barWidth = step * 0.6;
      const svg = U.svgEl('svg', {
        viewBox: '0 0 ' + W + ' ' + H, role: 'img',
        'aria-label': distTitle + ': ' + stMeta.label + ' children lost per 1,000 between classes, by year'
      });
      bounds.ticks.forEach(function (tick) {
        const y = yScale(tick);
        svg.appendChild(U.svgEl('line', {
          x1: padL, y1: y, x2: W - padR, y2: y,
          stroke: tick === 0 ? 'var(--ink)' : 'var(--hairline)',
          'stroke-width': tick === 0 ? '1.5' : '1',
          'stroke-dasharray': tick === 0 ? null : '2,3'
        }));
        svg.appendChild(U.svgEl('text', {
          x: padL - 7, y: y + 4, fill: 'var(--muted)', 'font-size': '11',
          'text-anchor': 'end', class: 'mono'
        }, tick));
      });
      years.forEach(function (year, i) {
        const x = padL + step * (i + 0.5);
        const value = perThousand[i];
        if (value === null) {
          svg.appendChild(U.svgEl('text', {
            x: x, y: year === '2021-22' ? H - padB + 17 : 20,
            fill: 'var(--muted)', 'font-size': '11', 'text-anchor': 'middle'
          }, year === '2021-22' ? 'Not comparable' : 'No data'));
        } else {
          const bar = U.svgEl('rect', {
            x: x - barWidth / 2, y: Math.min(zeroY, yScale(value)),
            width: barWidth, height: Math.abs(yScale(value) - zeroY),
            fill: year === '2020-21' ? '#8A8899' : '#5B4BE0'
          });
          U.bindTooltip(bar, function () {
            return {
              title: distTitle + ' · ' + year + ' · ' + stMeta.short,
              rows: [
                ['Children lost per 1,000', String(Math.round(value))],
                ['Children lost (%)', values[i].toFixed(2) + '%'],
                ['Meaning', value < 0 ? 'more joined than left' : 'Children left between classes']
              ]
            };
          });
          svg.appendChild(bar);
          svg.appendChild(U.svgEl('text', {
            x: x, y: value < 0 ? yScale(value) + 16 : yScale(value) - 8,
            fill: 'var(--ink)', 'font-size': '14', 'font-weight': '700', 'text-anchor': 'middle', class: 'mono'
          }, Math.round(value)));
        }
        // Two-line year labels keep all seven years readable on narrow screens.
        svg.appendChild(U.svgEl('text', {
          x: x, y: H - padB + 33, fill: 'var(--muted)', 'font-size': '11', 'text-anchor': 'middle', class: 'mono'
        }, year.slice(0, 4)));
        svg.appendChild(U.svgEl('text', {
          x: x, y: H - padB + 47, fill: 'var(--muted)', 'font-size': '11', 'text-anchor': 'middle', class: 'mono'
        }, year.slice(4) + (year === '2018-19' ? '*' : '')));
        if (year === '2020-21') {
          svg.appendChild(U.svgEl('text', {
            x: x, y: H - 9, fill: 'var(--muted)', 'font-size': '10', 'font-weight': '600', 'text-anchor': 'middle'
          }, 'COVID'));
        }
      });
      stageEl.innerHTML = '';
      stageEl.appendChild(svg);
      if (perThousand.some(function (v) { return v !== null && v < 0; })) {
        stageEl.appendChild(U.htmlEl('p', 'muted-note', 'Below zero: more joined than left.'));
      }
    }

    function drawSimpleEnrolment(years, values, srcMap, distTitle) {
      const groups = [
        { label: 'Before record cleanup', years: years.filter(function (year) { return year <= '2021-22'; }), color: '#8A8899' },
        { label: 'After record cleanup', years: years.filter(function (year) { return year >= '2022-23'; }), color: '#5B4BE0' }
      ];
      // Both groups share a scale starting at zero, including when stacked on mobile.
      const bounds = niceBounds(values, { forceZero: true });
      const yMax = Math.max(1, bounds.max);
      const W = 320;
      const H = 280;
      const padL = 38;
      const padR = 12;
      const padT = 28;
      const padB = 48;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;
      const yScale = function (v) { return H - padB - v / yMax * plotH; };
      const panels = U.htmlEl('div');
      panels.style.display = 'flex';
      panels.style.flexWrap = 'wrap';
      panels.style.gap = '24px';
      groups.forEach(function (group) {
        const panel = U.htmlEl('div');
        panel.style.flex = '1 1 250px';
        panel.style.minWidth = '0';
        const title = U.htmlEl('h4', 'panel-title', group.label);
        title.style.marginBottom = '8px';
        panel.appendChild(title);
        const svg = U.svgEl('svg', {
          viewBox: '0 0 ' + W + ' ' + H, role: 'img',
          'aria-label': distTitle + ': enrolment in lakh, ' + group.label.toLowerCase()
        });
        bounds.ticks.filter(function (tick) { return tick >= 0; }).forEach(function (tick) {
          const y = yScale(tick);
          svg.appendChild(U.svgEl('line', {
            x1: padL, y1: y, x2: W - padR, y2: y,
            stroke: tick === 0 ? 'var(--ink)' : 'var(--hairline)',
            'stroke-width': tick === 0 ? '1.5' : '1',
            'stroke-dasharray': tick === 0 ? null : '2,3'
          }));
          svg.appendChild(U.svgEl('text', {
            x: padL - 7, y: y + 4, fill: 'var(--muted)', 'font-size': '11',
            'text-anchor': 'end', class: 'mono'
          }, tick.toFixed(yMax < 10 ? 1 : 0)));
        });
        const step = plotW / group.years.length;
        group.years.forEach(function (year, i) {
          const value = values[years.indexOf(year)];
          const x = padL + step * (i + 0.5);
          if (value !== null) {
            const bar = U.svgEl('rect', {
              x: x - step * 0.3, y: yScale(value), width: step * 0.6,
              height: value / yMax * plotH, fill: group.color
            });
            U.bindTooltip(bar, function () {
              return { title: distTitle + ' · ' + year, rows: [['Enrolment', value.toFixed(1) + ' lakh'], ['Period', group.label]] };
            });
            svg.appendChild(bar);
          }
          svg.appendChild(U.svgEl('text', {
            x: x, y: value !== null ? yScale(value) - 8 : H - padB - 8,
            fill: 'var(--ink)', 'font-size': '13', 'font-weight': '700', 'text-anchor': 'middle', class: 'mono'
          }, value !== null ? value.toFixed(1) : '—'));
          [year.slice(0, 4), year.slice(4)].forEach(function (label, line) {
            svg.appendChild(U.svgEl('text', {
              x: x, y: H - padB + 21 + line * 14, fill: 'var(--muted)',
              'font-size': '11', 'text-anchor': 'middle', class: 'mono'
            }, label));
          });
        });
        panel.appendChild(svg);
        const first = srcMap[group.years[0]];
        const last = srcMap[group.years[group.years.length - 1]];
        let change = 'Change unavailable';
        if (first && last && first.enrolment > 0 && last.enrolment > 0) {
          const difference = last.enrolment - first.enrolment;
          const pct = difference / first.enrolment * 100;
          const direction = difference > 0 ? 'up' : (difference < 0 ? 'down' : 'no change');
          change = direction + ' ' + Math.abs(difference / 1e5).toFixed(1) + ' lakh (' + Math.abs(pct).toFixed(1) + '%)';
        }
        panel.appendChild(U.htmlEl('p', 'muted-note', change));
        panels.appendChild(panel);
      });
      stageEl.innerHTML = '';
      stageEl.appendChild(panels);
    }

    function draw() {
      const distKey = selectEl ? selectEl.value : 'MAHARASHTRA';
      const distTitle = getDistrictTitle(store, distKey);
      const distRows = distKey !== 'MAHARASHTRA' ? (T.udiseByDist[distKey] || {}) : null;
      const srcMap = distRows || T.udiseState;
      const isSimpleLoss = activeMode === 'loss' && activeLossView === 'simple';
      const isSimpleEnrolment = activeMode === 'enrolment' && activeEnrolmentView === 'simple';
      lossViewControls.hidden = activeMode !== 'loss';
      enrolmentViewControls.hidden = activeMode !== 'enrolment';
      gapNote.hidden = activeMode !== 'enrolment';
      simpleTitle.hidden = !isSimpleLoss;
      renderCollapsibleNotes(notesWrap, isSimpleLoss ? chartNotes.map(function (note) {
        if (note.title === 'COVID school closures') return { title: note.title, body: 'Grey bar marks 2020-21. The 2021-22 break is not comparable.' };
        if (note.title === 'Below zero') return { title: note.title, body: 'Values below zero mean more children joined those grades than left.' };
        return note;
      }) : chartNotes);

      if (stageGroupEl) {
        const hideStage = activeMode === 'enrolment';
        stageGroupEl.hidden = hideStage;
        stageGroupEl.style.display = hideStage ? 'none' : '';
      }

      if (activeMode === 'loss') {
        const years = T.lossYears;
        const stMeta = STAGE_META[activeStage] || STAGE_META.overall;
        const stateSeries = years.map(function (yr) {
          const r = T.udiseState[yr];
          return r && !r.dataBreak ? r[stMeta.prop] : null;
        });
        const distSeries = distRows
          ? years.map(function (yr) {
              const r = distRows[yr];
              return r && !r.dataBreak ? r[stMeta.prop] : null;
            })
          : null;

        const focusVals = distSeries || stateSeries;
        const firstVal = focusVals[0];
        const lastVal = focusVals[focusVals.length - 1];
        if (firstVal !== null && lastVal !== null) {
          const verb = lastVal < firstVal - 0.15 ? 'fell' : (lastVal > firstVal + 0.15 ? 'rose' : 'stayed flat');
          const prefix = distKey === 'MAHARASHTRA'
            ? (activeStage === 'overall' ? 'Children lost between classes' : stMeta.short + ' children lost between classes')
            : (distTitle + ' ' + stMeta.short.toLowerCase() + ' children lost between classes');
          headlineEl.textContent =
            prefix + ' ' + verb + ' from ' + firstVal.toFixed(1) + '% to ' + lastVal.toFixed(1) + '% (2018-19 → 2024-25)';
        }

        if (howReadEl) {
          howReadEl.innerHTML = '<strong>How to read:</strong> Percentage of rural students who left between one grade and the next in rural schools open in both years.';
        }

        legendEl.innerHTML = '';
        if (isSimpleLoss) {
          appendLegendSwatch(legendEl, '#5B4BE0', distTitle, false);
        } else if (distSeries) {
          appendLegendSwatch(legendEl, '#5B4BE0', distTitle, false);
          appendLegendSwatch(legendEl, '#8A8899', 'Maharashtra average', false, '1px dashed var(--ink)');
        } else {
          appendLegendSwatch(legendEl, '#5B4BE0', 'Maharashtra (34 rural districts)', false);
        }

        const seriesList = [];
        if (distSeries) {
          seriesList.push({
            label: 'Maharashtra',
            values: stateSeries,
            breakYear: '2021-22',
            color: '#7A7890',
            width: 2,
            dash: '5,4',
            dotRadius: 3.4,
            tooltipRows: function (s, pt) {
              const row = T.udiseState[pt.year];
              return [
                [stMeta.label, pt.value.toFixed(1) + '%'],
                ['Rural schools open in both years', row ? U.formatIndianNumber(row.panelSchools) : '—'],
                ['Children counted', row ? U.formatIndianNumber(row.panelEnrolment) : '—']
              ];
            }
          });
          seriesList.push({
            label: distTitle,
            values: distSeries,
            breakYear: '2021-22',
            color: '#5B4BE0',
            width: 2.8,
            dotRadius: 4.5,
            labelPoints: true,
            tooltipRows: function (s, pt) {
              const row = distRows[pt.year];
              return [
                [stMeta.label, pt.value.toFixed(1) + '%'],
                ['Rural schools open in both years', row ? U.formatIndianNumber(row.panelSchools) : '—'],
                ['Children counted', row ? U.formatIndianNumber(row.panelEnrolment) : '—']
              ];
            }
          });
        } else {
          seriesList.push({
            label: 'Maharashtra',
            values: stateSeries,
            breakYear: '2021-22',
            color: '#5B4BE0',
            width: 2.8,
            dotRadius: 4.5,
            labelPoints: true,
            labelAll: true,
            tooltipRows: function (s, pt) {
              const row = T.udiseState[pt.year];
              return [
                [stMeta.label, pt.value.toFixed(1) + '%'],
                ['Rural schools open in both years', row ? U.formatIndianNumber(row.panelSchools) : '—'],
                ['Children counted', row ? U.formatIndianNumber(row.panelEnrolment) : '—']
              ];
            }
          });
        }

        if (isSimpleLoss) {
          drawSimpleLoss(years, focusVals, distTitle, stMeta);
        } else {
          stageEl.innerHTML = '';
          const svg = U.svgEl('svg', { role: 'img', 'aria-label': 'Children lost between classes 2018-19 to 2024-25' });
          drawLineSeries(svg, years, seriesList, {
            yLabel: 'Children lost between classes (%)',
            mark2018: true,
            showZeroNote: true,
            minSpan: 3
          });
          stageEl.appendChild(svg);
        }

        captionEl.textContent = 'FIG. 11 — ' + distTitle + ': ' + stMeta.label + ' children lost between classes (' + (isSimpleLoss ? 'per 1,000' : '%') + '), 2018-19 to 2024-25';
        if (sourceEl) sourceEl.textContent = 'Source: UDISE_District_Year_v2.csv · Rural schools open in both years (excluding Mumbai)';
      } else {
        // Enrolment mode: grouped bars or the original line chart in lakh.
        const years = T.allYears;
        const lakhSeries = years.map(function (yr) {
          const r = srcMap[yr];
          return r && r.enrolment > 0 ? r.enrolment / 1e5 : null;
        });

        const e18 = srcMap['2018-19'] ? srcMap['2018-19'].enrolment : 0;
        const e21 = srcMap['2021-22'] ? srcMap['2021-22'].enrolment : 0;
        const e22 = srcMap['2022-23'] ? srcMap['2022-23'].enrolment : 0;
        const e25 = srcMap['2025-26'] ? srcMap['2025-26'].enrolment : 0;
        const pct1 = e18 > 0 ? ((e21 / e18) - 1) * 100 : null;
        const pct2 = e22 > 0 ? ((e25 / e22) - 1) * 100 : null;

        if (pct1 !== null && pct2 !== null) {
          const bothFell = pct1 <= -0.1 && pct2 <= -0.1;
          const p2Phrase = bothFell ? Math.abs(pct2).toFixed(1) + '%' : fmtEnrolMove(pct2);
          const subj = distKey === 'MAHARASHTRA' ? 'Rural Classes 1–10 enrolment' : distTitle + ' rural enrolment';
          headlineEl.textContent = subj + ' ' + fmtEnrolMove(pct1) + ' to 2021-22, then ' + p2Phrase + ' to 2025-26';
        }

        if (howReadEl) {
          howReadEl.innerHTML = '<strong>How to read:</strong> Rural Classes 1–10 student count in lakh.';
        }

        legendEl.innerHTML = '';
        if (isSimpleEnrolment) {
          appendLegendSwatch(legendEl, '#8A8899', 'Before record cleanup', false);
          appendLegendSwatch(legendEl, '#5B4BE0', 'After record cleanup', false);
        } else {
          appendLegendSwatch(legendEl, '#5B4BE0', distTitle + ' Classes 1–10 enrolment (lakh)', false);
        }

        if (isSimpleEnrolment) {
          drawSimpleEnrolment(years, lakhSeries, srcMap, distTitle);
        } else {
          stageEl.innerHTML = '';
          const svg = U.svgEl('svg', { role: 'img', 'aria-label': 'Rural Classes 1 to 10 enrolment in lakh 2018-19 to 2025-26' });
          drawLineSeries(svg, years, [
            {
              label: distTitle + ' enrolment',
              values: lakhSeries,
              breakAfterYear: '2021-22',
              color: '#5B4BE0',
              width: 2.8,
              dotRadius: 4.5,
              labelPoints: true,
              labelAll: true,
              valueFormat: function (v) { return v.toFixed(1) + ' L'; },
              tooltipRows: function (s, pt) {
                const row = srcMap[pt.year];
                return [
                  ['Rural enrolment (1–10)', pt.value.toFixed(1) + ' lakh (' + (row ? U.formatIndianNumber(row.enrolment) : '—') + ')'],
                  ['Period', pt.year <= '2021-22' ? 'Before duplicate cleanup' : 'After duplicate cleanup']
                ];
              }
            }
          ], {
            yLabel: 'Rural enrolment (lakh)',
            yFormat: function (v) { return v.toFixed(1) + ' L'; },
            mark2018: false,
            showZeroNote: false,
            forceZero: false,
            breakBetween: true,
            breakLabel: 'record cleanup break'
          });
          stageEl.appendChild(svg);
        }

        captionEl.textContent = 'FIG. 11 — ' + distTitle + ': Rural Classes 1–10 enrolment (lakh), 2018-19 to 2025-26';
        if (sourceEl) sourceEl.textContent = 'Source: UDISE_District_Year_v2.csv · Rural schools, Classes 1–10 (excluding Mumbai)';
      }

      // Data table (1 decimal place, with Schools & Children counted behind "All columns" toggle)
      const rows = T.allYears.map(function (yr) {
        const r = srcMap[yr];
        const s = T.udiseState[yr];
        const isBreak = yr === '2021-22';
        return {
          yearLabel: yr === '2018-19' ? '2018-19*' : (isBreak ? '2021-22 (break)' : yr),
          enrolmentLakh: r && r.enrolment > 0 ? r.enrolment / 1e5 : null,
          schools: r ? r.panelSchools : 0,
          childrenCounted: r ? r.panelEnrolment : 0,
          primary: r ? r.primary : null,
          upper: r ? r.upper : null,
          secondary: r ? r.secondary : null,
          overall: r ? r.overall : null,
          stateOverall: s ? s.overall : null,
          isBreak: isBreak
        };
      });

      const cols = [
        { key: 'yearLabel', label: 'Year' },
        { key: 'enrolmentLakh', label: 'Enrolment (lakh)', align: 'right', render: function (r) { return r.enrolmentLakh === null ? '—' : r.enrolmentLakh.toFixed(1) + ' lakh'; } }
      ];
      if (showAllCols) {
        cols.push(
          { key: 'schools', label: 'Rural schools open in both years', align: 'right', render: function (r) { return r.schools > 0 ? U.formatIndianNumber(r.schools) : '—'; } },
          { key: 'childrenCounted', label: 'Children counted', align: 'right', render: function (r) { return r.childrenCounted > 0 ? U.formatIndianNumber(r.childrenCounted) : '—'; } }
        );
      }
      cols.push(
        { key: 'primary', label: 'Primary %', align: 'right', render: function (r) { return r.primary === null ? '—' : r.primary.toFixed(1) + '%' + (r.isBreak ? ' (break)' : ''); } },
        { key: 'upper', label: 'Upper primary %', align: 'right', render: function (r) { return r.upper === null ? '—' : r.upper.toFixed(1) + '%' + (r.isBreak ? ' (break)' : ''); } },
        { key: 'secondary', label: 'Secondary %', align: 'right', render: function (r) { return r.secondary === null ? '—' : r.secondary.toFixed(1) + '%' + (r.isBreak ? ' (break)' : ''); } },
        { key: 'overall', label: (distRows ? distTitle + ' Overall %' : 'Overall %'), align: 'right', render: function (r) { return r.overall === null ? '—' : r.overall.toFixed(1) + '%' + (r.isBreak ? ' (break)' : ''); } }
      );
      if (distRows) {
        cols.push({
          key: 'stateOverall',
          label: 'State Overall %',
          align: 'right',
          render: function (r) { return r.stateOverall === null ? '—' : r.stateOverall.toFixed(1) + '%' + (r.isBreak ? ' (break)' : ''); }
        });
      }
      U.renderTable(tableInner, cols, rows);
    }

    U.initToggleGroup('trend11-mode-toggle', function (btn) {
      activeMode = btn.getAttribute('data-value') || 'loss';
      draw();
    });
    U.initToggleGroup('trend11-stage-toggle', function (btn) {
      activeStage = btn.getAttribute('data-value') || 'overall';
      draw();
    });
    U.initToggleGroup('trend11-loss-view-toggle', function (btn) {
      activeLossView = btn.getAttribute('data-value') || 'simple';
      document.querySelectorAll('#trend11-loss-view-toggle .toggle-btn').forEach(function (button) {
        button.setAttribute('aria-pressed', String(button === btn));
      });
      draw();
    });
    U.initToggleGroup('trend11-enrolment-view-toggle', function (btn) {
      activeEnrolmentView = btn.getAttribute('data-value') || 'simple';
      document.querySelectorAll('#trend11-enrolment-view-toggle .toggle-btn').forEach(function (button) {
        button.setAttribute('aria-pressed', String(button === btn));
      });
      draw();
    });
    const simpleResizeObserver = new ResizeObserver(function () {
      if (activeMode === 'loss' && activeLossView === 'simple') draw();
    });
    simpleResizeObserver.observe(stageEl);
    if (allColsBtn) {
      allColsBtn.addEventListener('click', function () {
        showAllCols = !showAllCols;
        allColsBtn.classList.toggle('is-active', showAllCols);
        allColsBtn.setAttribute('aria-pressed', showAllCols ? 'true' : 'false');
        allColsBtn.textContent = showAllCols ? 'Fewer columns' : 'All columns';
        draw();
      });
    }
    if (selectEl) selectEl.addEventListener('change', draw);
    draw();
  }

  /* ========================================================================
     SECTION 12 — Did SECC 2011 predict it? (Tiers + 34-District Slope)
     ======================================================================== */
  function renderSection12(store) {
    const T = store.trends;
    if (!T || !T.hasUdiseTier || !T.hasUdiseDistrict) {
      ['trend12-simple-view', 'trend12-lines-stage'].forEach(function (id) {
        U.renderSectionError(id, 'UDISE tier dataset unavailable', store.errors.udiseTier || 'UDISE_Tier_Year_v2.csv failed to load.');
      });
      return;
    }

    const selectEl = document.getElementById('trend12-district-select');
    const headlineEl = document.getElementById('trend12-headline');
    const lineStage = document.getElementById('trend12-lines-stage');
    const slopeStage = document.getElementById('trend12-slope-stage');
    const notesWrap = document.getElementById('trend12-notes-wrap');
    const captionA = document.getElementById('trend12a-caption');
    const captionB = document.getElementById('trend12b-caption');
    const tableWrap = document.getElementById('trend12-table-wrap');
    const simpleView = document.getElementById('trend12-simple-view');
    const simpleRankPanel = document.getElementById('trend12-simple-rank-panel');
    const detailedRankPanel = document.getElementById('trend12-detailed-rank-panel');
    const detailedView = document.getElementById('trend12-detailed-view');
    const detailedLegend = document.getElementById('trend12-detailed-legend');
    const districtControls = document.getElementById('trend12-district-controls');
    const howReadEl = document.getElementById('trend12-how-read');
    const detailedHowRead = howReadEl.innerHTML;
    let activeView = 'simple';

    function setView(view) {
      activeView = view;
      const isSimple = view === 'simple';
      simpleView.hidden = !isSimple;
      simpleRankPanel.hidden = !isSimple;
      detailedRankPanel.hidden = isSimple;
      detailedView.hidden = isSimple;
      detailedLegend.hidden = isSimple;
      districtControls.hidden = isSimple;
      districtControls.style.display = isSimple ? 'none' : '';
      howReadEl.innerHTML = isSimple
        ? '<strong>How to read:</strong> Compare the 2011 estimates with children estimated missing by Class 10. The district table compares 2011 and recent-record ranks.'
        : detailedHowRead;
    }
    U.initToggleGroup('trend12-view-toggle', function (btn) {
      setView(btn.getAttribute('data-value'));
      drawSlopeAndHeadline();
      document.querySelectorAll('#trend12-view-toggle .toggle-btn').forEach(function (button) {
        button.setAttribute('aria-pressed', String(button === btn));
      });
    });
    setView('simple');

    populateDistrictSelect(selectEl, store);
    const years = T.lossYears;

    renderCollapsibleNotes(notesWrap, [
      { title: 'SECC vs UDISE measure', body: "SECC's 38.18% measures cumulative Class 1–10 dropout across years, while UDISE measures annual children lost between classes (%). Compare ranks and tier gaps, not raw numbers." },
      { title: 'Shared notes', body: 'See notes in section 11.' }
    ]);

    function avgTierLoss(tierName) {
      let sumW = 0, w = 0;
      years.forEach(function (yr) {
        if (yr === '2021-22') return;
        const r = T.udiseTiers[tierName] && T.udiseTiers[tierName][yr];
        if (r && !r.dataBreak && r.overall !== null && r.panelEnrolment > 0) {
          sumW += r.overall * r.panelEnrolment;
          w += r.panelEnrolment;
        }
      });
      return w > 0 ? sumW / w : null;
    }

    const highAvg = avgTierLoss('High');
    const midAvg = avgTierLoss('Medium');
    const lowAvg = avgTierLoss('Low');
    // Match the existing headline's enrolment-weighted, non-break yearly averages.
    // Tier records are statewide; keep Table A statewide for every district selection.
    const tierEstimates = U.TIER_ORDER.map(function (tier) {
      const totals = (store.rankedGPs || []).filter(function (gp) {
        return gp.priorityLevel === tier;
      }).reduce(function (sum, gp) {
        sum.atRisk += gp.childrenAtRisk;
        sum.children += gp.children6_15;
        return sum;
      }, { atRisk: 0, children: 0 });
      return {
        level: U.tierShortLabel(tier),
        risk2011: totals.children > 0 ? 100 * totals.atRisk / totals.children : null
      };
    });
    document.getElementById('trend12-simple-2011-estimate').textContent =
      tierEstimates.map(function (tier) {
        return tier.level + ' ' + (tier.risk2011 === null ? '—' : tier.risk2011.toFixed(1));
      }).join(', ');

    const simpleTierRows = years.map(function (year) {
      const row = { year: year === '2020-21' ? year + ' (COVID)' : year, isBreak: year === '2021-22' };
      ['High', 'Medium', 'Low'].forEach(function (tier) {
        const record = T.udiseTiers[tier][year];
        row[tier] = record && !record.dataBreak ? record.overall : null;
      });
      return row;
    });
    simpleTierRows.push({ year: 'Average', High: highAvg, Medium: midAvg, Low: lowAvg, isBreak: false });
    function renderTierYearValue(tier) {
      return function (row, td) {
        if (row.isBreak) {
          if (tier === 'High') {
            td.colSpan = 3;
            return 'Not comparable';
          }
          td.hidden = true;
          return '';
        }
        const value = row[tier];
        return value === null ? '—' : (value < 0 ? Math.abs(value).toFixed(1) + ' gained' : value.toFixed(1));
      };
    }
    U.renderTable(document.getElementById('trend12-simple-tier-table'), [
      { key: 'year', label: 'Year', sortable: false },
      { key: 'High', label: 'High', sortable: false, render: renderTierYearValue('High') },
      { key: 'Medium', label: 'Medium', sortable: false, render: renderTierYearValue('Medium') },
      { key: 'Low', label: 'Low', sortable: false, render: renderTierYearValue('Low') }
    ], simpleTierRows, { tableClass: 'trend12-simple-table' });

    if (T.class10Estimates) {
      const class10ByYear = {};
      T.class10Estimates.forEach(function (row) { class10ByYear[row.year] = row; });
      const baselineRow = { year: '2011 (SECC estimate)', is2011: true, isBreak: false, All: store.headlineKPIs ? store.headlineKPIs.riskRate : null };
      tierEstimates.forEach(function (tier) { baselineRow[tier.level] = tier.risk2011; });
      const class10Rows = [baselineRow].concat(years.map(function (year) {
        const record = class10ByYear[year];
        return {
          year: year === '2020-21' ? year + ' (COVID)' : year,
          isBreak: year === '2021-22',
          High: record ? record.High : null,
          Medium: record ? record.Medium : null,
          Low: record ? record.Low : null,
          All: record ? record.All : null
        };
      }));
      function renderClass10Value(tier) {
        return function (row, td) {
          if (row.isBreak) {
            if (tier === 'High') {
              td.colSpan = 4;
              return 'Not comparable';
            }
            td.hidden = true;
            return '';
          }
          const value = row[tier];
          return value === null ? '—' : (value < 0 ? 'None*' : (row.is2011 ? value.toFixed(1) : String(value)));
        };
      }
      U.renderTable(document.getElementById('trend12-simple-class10-table'), [
        { key: 'year', label: 'Year', sortable: false },
        { key: 'High', label: 'High', sortable: false, render: renderClass10Value('High') },
        { key: 'Medium', label: 'Medium', sortable: false, render: renderClass10Value('Medium') },
        { key: 'Low', label: 'Low', sortable: false, render: renderClass10Value('Low') },
        { key: 'All', label: 'All', sortable: false, render: renderClass10Value('All') }
      ], class10Rows, { tableClass: 'trend12-simple-table' });
    } else {
      U.renderSectionError('trend12-simple-class10-table', 'Class 10 estimates unavailable', store.errors.udiseClass10 || 'UDISE_Tier_Class10_Estimate.csv failed to load.');
    }

    if (T.districtClass10Estimates) {
      const class10DistrictRows = T.districtClass10Estimates.map(function (record) {
        const secc = T.districtSummaries.find(function (d) { return d.district === record.district; });
        return Object.assign({}, record, {
          seccRiskRate: secc ? secc.seccRiskRate : null,
          seccRank: secc ? secc.seccRank : null
        });
      });
      const class10TopTen = class10DistrictRows.filter(function (d) { return d.seccRank !== null && d.seccRank <= 10; });
      const class10StillTopTen = class10TopTen.filter(function (d) { return d.rank !== null && d.rank <= 10; }).length;
      document.getElementById('trend12-simple-rank-title').textContent =
        class10StillTopTen + ' of the ' + class10TopTen.length + ' highest-risk districts from 2011 are still in the top 10';
      const class10DistrictColumns = [
        { key: 'districtTitle', label: 'District', sortable: false },
        { key: 'seccRiskRate', label: '2011 risk (rank)', sortable: false, render: function (r) { return r.seccRiskRate === null ? '—' : r.seccRiskRate.toFixed(1) + '% (#' + r.seccRank + ')'; } }
      ].concat(years.filter(function (year) { return year !== '2021-22'; }).map(function (year) {
        return {
          key: year, label: year === '2020-21' ? year + ' (COVID)' : year, sortable: false,
          render: function (r) {
            const value = r.values[year];
            return value === null ? '—' : (value === 'None*' || value < 0 ? 'None*' : String(value));
          }
        };
      }), [
        { key: 'average', label: 'Average (rank)', sortable: false, render: function (r) { return r.average === null ? '—' : r.average + ' (#' + r.rank + ')'; } }
      ]);
      U.renderTable(document.getElementById('trend12-simple-rank-table'), class10DistrictColumns, class10DistrictRows, { tableClass: 'trend12-district-years-table' });
    } else {
      U.renderSectionError('trend12-simple-rank-table', 'District Class 10 estimates unavailable', store.errors.udiseDistrictClass10 || 'UDISE_District_Class10_Estimate.csv failed to load.');
    }

    const topTen = T.districtSummaries.filter(function (d) { return d.seccRank <= 10; });
    const stillTopTen = topTen.filter(function (d) { return d.udiseRank <= 10; }).length;
    document.getElementById('trend12-detailed-rank-title').textContent =
      stillTopTen + ' of the ' + topTen.length + ' highest-risk districts from 2011 are still in the top 10';
    const rankRho = U.spearmanRho(
      T.districtSummaries.map(function (d) { return d.seccRiskRate; }),
      T.districtSummaries.map(function (d) { return d.avgLoss6; })
    );

    captionA.textContent = 'FIG. 12A — Yearly children lost between classes (%) by SECC vulnerability tier (2018–25)';
    captionB.textContent = 'FIG. 12B — 34 districts ranked by SECC 2011 risk vs average UDISE children lost (excl. 2021-22 break; ' + formatRhoCaption(rankRho) + ')';

    const seriesList = [
      {
        label: 'High vulnerability GPs',
        values: years.map(function (yr) {
          const r = T.udiseTiers.High[yr];
          return r && !r.dataBreak ? r.overall : null;
        }),
        breakYear: '2021-22',
        color: '#D64545',
        width: 2.8,
        dotRadius: 4.5,
        labelPoints: true,
        labelDy: -10
      },
      {
        label: 'Medium vulnerability GPs',
        values: years.map(function (yr) {
          const r = T.udiseTiers.Medium[yr];
          return r && !r.dataBreak ? r.overall : null;
        }),
        breakYear: '2021-22',
        color: '#E8B931',
        dotStroke: '#785A00',
        textColor: '#946B00',
        width: 2.6,
        dotRadius: 4.2,
        labelPoints: true,
        labelDy: -10
      },
      {
        label: 'Low vulnerability GPs',
        values: years.map(function (yr) {
          const r = T.udiseTiers.Low[yr];
          return r && !r.dataBreak ? r.overall : null;
        }),
        breakYear: '2021-22',
        color: '#3BA272',
        width: 2.8,
        dotRadius: 4.5,
        labelPoints: true,
        labelDy: 14
      }
    ].map(function (s) {
      s.tooltipRows = function (_, pt) {
        const tierKey = s.label.split(' ')[0];
        const r = T.udiseTiers[tierKey][pt.year];
        return [
          ['Children lost between classes', pt.value.toFixed(1) + '%'],
          ['Rural schools open in both years', r ? U.formatIndianNumber(r.panelSchools) : '—'],
          ['Children counted', r ? U.formatIndianNumber(r.panelEnrolment) : '—']
        ];
      };
      return s;
    });

    lineStage.innerHTML = '';
    const lineSvg = U.svgEl('svg', { role: 'img', 'aria-label': 'Children lost between classes by SECC vulnerability tier' });
    drawLineSeries(lineSvg, years, seriesList, {
      W: 640,
      H: 300,
      yLabel: 'Children lost between classes (%)',
      mark2018: true,
      showZeroNote: true,
      minSpan: 6
    });
    lineStage.appendChild(lineSvg);

    function drawSlopeAndHeadline() {
      const selDist = selectEl ? selectEl.value : 'MAHARASHTRA';
      const selObj = T.districtSummaries.find(function (d) { return d.district === selDist; });
      const simpleRankRows = T.districtSummaries.filter(function (d) {
        return d.seccRank <= 10 || d.district === selDist;
      }).sort(function (a, b) { return a.seccRank - b.seccRank; });
      function formatDistrictLoss(value) {
        return value === null || value === undefined ? '—' : (value < 0 ? Math.abs(value).toFixed(1) + '% gained' : value.toFixed(1) + '%');
      }
      const rankColumns = [
        { key: 'districtTitle', label: 'District', sortable: false },
        { key: 'seccRiskRate', label: '2011 risk (rank)', sortable: false, render: function (r) { return r.seccRiskRate.toFixed(1) + '% (#' + r.seccRank + ')'; } }
      ].concat(years.filter(function (year) { return year !== '2021-22'; }).map(function (year) {
        return {
          key: year,
          label: year === '2020-21' ? year + ' (COVID)' : year,
          sortable: false,
          render: function (r) {
            const record = T.udiseByDist[r.district] && T.udiseByDist[r.district][year];
            return formatDistrictLoss(record && !record.dataBreak ? record.overall : null);
          }
        };
      }), [
        { key: 'avgLoss6', label: 'Average (rank)', sortable: false, render: function (r) { return r.avgLoss6 === null ? '—' : formatDistrictLoss(r.avgLoss6) + ' (#' + r.udiseRank + ')'; } }
      ]);
      U.renderTable(document.getElementById('trend12-detailed-rank-table'), rankColumns, simpleRankRows, { tableClass: 'trend12-district-years-table' });

      const lowPart = lowAvg < 0
        ? 'Low ones gain ' + Math.abs(lowAvg).toFixed(1) + '%'
        : 'Low ones lose ' + lowAvg.toFixed(1) + '%';
      const baseHeadline =
        'High-vulnerability GPs lose ' + highAvg.toFixed(1) + '% of children a year; ' + lowPart;
      const viewHeadline = activeView === 'simple'
        ? 'High-vulnerability GPs have the largest estimated loss by Class 10'
        : baseHeadline;
      headlineEl.textContent = viewHeadline;

      // Slope chart (34 districts): label ONLY top 5 and bottom 5 SECC districts + selected district; others = thin grey lines without labels
      const W = 640;
      const H = 370;
      const padL = 138;
      const padR = 138;
      const padT = 34;
      const padB = 18;
      const xLeft = padL;
      const xRight = W - padR;
      const n = T.districtSummaries.length;
      const yRank = function (rank) {
        return padT + ((rank - 1) / Math.max(1, n - 1)) * (H - padT - padB);
      };

      slopeStage.innerHTML = '';
      const svg = U.svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'SECC risk rank vs UDISE rank slope chart' });

      svg.appendChild(U.svgEl('text', {
        x: xLeft, y: 18, fill: 'var(--ink)', 'font-size': '11', 'font-weight': '700', 'text-anchor': 'middle'
      }, 'SECC 2011 risk rank'));
      svg.appendChild(U.svgEl('text', {
        x: xRight, y: 18, fill: 'var(--ink)', 'font-size': '11', 'font-weight': '700', 'text-anchor': 'middle'
      }, 'UDISE loss rank'));

      svg.appendChild(U.svgEl('line', {
        x1: xLeft, y1: padT - 4, x2: xLeft, y2: H - padB + 4, stroke: 'var(--hairline)', 'stroke-width': '1.2'
      }));
      svg.appendChild(U.svgEl('line', {
        x1: xRight, y1: padT - 4, x2: xRight, y2: H - padB + 4, stroke: 'var(--hairline)', 'stroke-width': '1.2'
      }));

      function isHighlightedDistrict(d) {
        return d.seccRank <= 5 || d.seccRank >= n - 4 || d.district === selDist;
      }

      // Draw thin grey background districts first, highlighted districts after, selected district last
      const ordered = T.districtSummaries.slice().sort(function (a, b) {
        const wa = a.district === selDist ? 2 : (isHighlightedDistrict(a) ? 1 : 0);
        const wb = b.district === selDist ? 2 : (isHighlightedDistrict(b) ? 1 : 0);
        return wa - wb;
      });

      const rightPlacedY = [];
      // Reserve selected district right-side label position first if selected so collisions never hide it
      if (selObj) rightPlacedY.push(yRank(selObj.udiseRank));

      ordered.forEach(function (d) {
        const y1 = yRank(d.seccRank);
        const y2 = yRank(d.udiseRank);
        const isSel = d.district === selDist;
        const isFeat = isHighlightedDistrict(d);
        const regColor = U.REGION_COLORS[d.region] || '#5B4BE0';

        const strokeCol = isSel ? '#5B4BE0' : (isFeat ? regColor : '#A2A0B2');
        const strokeW = isSel ? '3' : (isFeat ? '1.8' : '1');
        const strokeOp = isSel ? '1' : (isFeat ? '0.88' : '0.42');

        const line = U.svgEl('line', {
          x1: xLeft,
          y1: y1,
          x2: xRight,
          y2: y2,
          stroke: strokeCol,
          'stroke-width': strokeW,
          'stroke-opacity': strokeOp
        });
        U.bindTooltip(line, function () {
          return {
            title: d.districtTitle + ' (' + d.region + ')',
            rows: [
              ['SECC 2011 risk rank', '#' + d.seccRank + ' (' + d.seccRiskRate.toFixed(1) + '%)'],
              ['UDISE avg loss rank', '#' + d.udiseRank + ' (' + d.avgLoss6.toFixed(1) + '%)'],
              ['Rank change', (d.seccRank - d.udiseRank > 0 ? '+' : '') + (d.seccRank - d.udiseRank)]
            ]
          };
        });
        svg.appendChild(line);

        [
          { x: xLeft, y: y1 },
          { x: xRight, y: y2 }
        ].forEach(function (pt) {
          svg.appendChild(U.svgEl('circle', {
            cx: pt.x,
            cy: pt.y,
            r: isSel ? '4.2' : (isFeat ? '3.1' : '2'),
            fill: strokeCol,
            'fill-opacity': isSel ? '1' : (isFeat ? '0.92' : '0.5')
          }));
        });

        if (isFeat) {
          // Left label (all top 5 & bottom 5 SECC ranks sit at fixed well-spaced positions 1..5 and 30..34)
          svg.appendChild(U.svgEl('text', {
            x: xLeft - 8,
            y: y1 + 3.5,
            fill: isSel ? '#5B4BE0' : 'var(--ink)',
            'font-size': isSel ? '10.5' : '9.2',
            'font-weight': isSel ? '700' : '500',
            'text-anchor': 'end'
          }, '#' + d.seccRank + ' ' + d.districtTitle));

          // Right label nudged cleanly if needed
          let rightY = y2;
          if (!isSel) {
            rightPlacedY.forEach(function (usedY) {
              if (Math.abs(usedY - rightY) < 11) {
                rightY = rightY < usedY ? usedY - 11 : usedY + 11;
              }
            });
            rightY = Math.max(padT + 4, Math.min(H - padB, rightY));
            rightPlacedY.push(rightY);
          }
          svg.appendChild(U.svgEl('text', {
            x: xRight + 8,
            y: rightY + 3.5,
            fill: isSel ? '#5B4BE0' : 'var(--ink)',
            'font-size': isSel ? '10.5' : '9.2',
            'font-weight': isSel ? '700' : '500',
            'text-anchor': 'start'
          }, '#' + d.udiseRank + ' ' + d.districtTitle));
        }
      });

      slopeStage.appendChild(svg);

      tableWrap.innerHTML = '';
      const tierBlock = U.htmlEl('div', '');
      tierBlock.appendChild(U.htmlEl('h4', 'table-subhead', 'Yearly children lost between classes (%) by SECC vulnerability tier'));
      const tierDiv = U.htmlEl('div', '');
      const tierRows = years.map(function (yr) {
        const h = T.udiseTiers.High[yr];
        const m = T.udiseTiers.Medium[yr];
        const l = T.udiseTiers.Low[yr];
        const isBrk = yr === '2021-22';
        return {
          yearLabel: yr === '2018-19' ? '2018-19*' : (isBrk ? '2021-22 (break)' : yr),
          high: h ? h.overall : null,
          med: m ? m.overall : null,
          low: l ? l.overall : null,
          gap: h && l && h.overall !== null && l.overall !== null ? h.overall - l.overall : null,
          isBreak: isBrk
        };
      });
      tierRows.push({
        yearLabel: 'Avg (2018–25, excl. 2021-22)',
        high: highAvg,
        med: midAvg,
        low: lowAvg,
        gap: highAvg - lowAvg,
        isBreak: false
      });
      U.renderTable(tierDiv, [
        { key: 'yearLabel', label: 'Year' },
        { key: 'high', label: 'High vulnerability %', align: 'right', render: function (r) { return r.high === null ? '—' : r.high.toFixed(1) + '%' + (r.isBreak ? ' (break)' : ''); } },
        { key: 'med', label: 'Medium vulnerability %', align: 'right', render: function (r) { return r.med === null ? '—' : r.med.toFixed(1) + '%' + (r.isBreak ? ' (break)' : ''); } },
        { key: 'low', label: 'Low vulnerability %', align: 'right', render: function (r) { return r.low === null ? '—' : r.low.toFixed(1) + '%' + (r.isBreak ? ' (break)' : ''); } },
        { key: 'gap', label: 'High – Low gap (points)', align: 'right', render: function (r) { return r.gap === null ? '—' : (r.gap >= 0 ? '+' : '') + r.gap.toFixed(1); } }
      ], tierRows);
      tierBlock.appendChild(tierDiv);
      tableWrap.appendChild(tierBlock);

      const rankBlock = U.htmlEl('div', '', '');
      rankBlock.style.marginTop = '18px';
      rankBlock.appendChild(U.htmlEl('h4', 'table-subhead', '34 districts: SECC 2011 risk vs average UDISE children lost (excl. 2021-22 break)'));
      const rankDiv = U.htmlEl('div', '');
      U.renderTable(rankDiv, [
        { key: 'districtTitle', label: 'District' },
        { key: 'region', label: 'Region' },
        { key: 'seccRiskRate', label: 'SECC risk %', align: 'right', render: function (r) { return r.seccRiskRate.toFixed(1) + '%'; } },
        { key: 'seccRank', label: 'SECC rank', align: 'right', render: function (r) { return '#' + r.seccRank; } },
        { key: 'avgLoss6', label: 'UDISE avg lost %', align: 'right', render: function (r) { return r.avgLoss6 !== null ? r.avgLoss6.toFixed(1) + '%' : '—'; } },
        { key: 'udiseRank', label: 'UDISE rank', align: 'right', render: function (r) { return '#' + r.udiseRank; } }
      ], T.districtSummaries.slice().sort(function (a, b) { return a.seccRank - b.seccRank; }));
      rankBlock.appendChild(rankDiv);
      tableWrap.appendChild(rankBlock);
    }

    if (selectEl) selectEl.addEventListener('change', drawSlopeAndHeadline);
    drawSlopeAndHeadline();
  }

  /* ========================================================================
     SECTION 13 — Does anything else explain it? (MGNREGA & Crops Scatter)
     ======================================================================== */
  function renderSection13(store) {
    const T = store.trends;
    if (!T || !T.hasMgnregaYear || !T.hasCropsYear || !T.hasUdiseDistrict) {
      U.renderSectionError('trend13-scatter-stage', 'Factor datasets unavailable', store.errors.mgnregaYear || store.errors.cropsYear || 'MGNREGA / Crops yearly CSV failed to load.');
      return;
    }

    const factorSelect = document.getElementById('trend13-factor-select');
    const distSelect = document.getElementById('trend13-district-select');
    const headlineEl = document.getElementById('trend13-headline');
    const legendEl = document.getElementById('trend13-region-legend');
    const scatterStage = document.getElementById('trend13-scatter-stage');
    const captionEl = document.getElementById('trend13-caption');
    const sourceEl = document.getElementById('trend13-source');
    const notesWrap = document.getElementById('trend13-notes-wrap');
    const summaryWrap = document.getElementById('trend13-summary-wrap');
    const tableWrap = document.getElementById('trend13-table-wrap');
    const howReadEl = document.getElementById('trend13-how-read');
    const detailedHowRead = howReadEl.innerHTML;
    const estimateLabel = 'children missing by Class 10, out of 100 (estimate)';
    let activeView = 'simple';

    // Use an unweighted average of the four comparison years, with no rounding.
    // Keep the existing district summaries intact for the one-year Detailed view.
    const class10ByDistrict = {};
    (T.districtClass10All || []).forEach(function (row) {
      if (!class10ByDistrict[row.district]) class10ByDistrict[row.district] = {};
      class10ByDistrict[row.district][row.year] = row.missing;
    });
    const class10Averages = {};
    T.districtSummaries.forEach(function (d) {
      const byYear = class10ByDistrict[d.district] || {};
      const values = T.corrYears.map(function (year) { return byYear[year]; });
      class10Averages[d.district] = values.every(function (v) { return Number.isFinite(v); })
        ? values.reduce(function (sum, v) { return sum + v; }, 0) / values.length
        : null;
    });

    populateDistrictSelect(distSelect, store, 'None highlighted');

    const factorNotes = [
      { title: 'Why 2018–23 excludes 2021-22', body: 'Averages use 2018-19, 2019-20, 2020-21, and 2022-23 so every comparison avoids the break year when UDISE removed duplicate records.' },
      { title: 'How MGNREGA and crops are measured', body: 'MGNREGA divides yearly households given work by rural households in the 2011 SECC count; crop shares equal % of district cropped area.' },
      { title: 'Shared notes', body: 'See notes in section 11.' }
    ];

    // Region legend
    if (legendEl) {
      legendEl.innerHTML = '';
      U.REGION_ORDER.forEach(function (reg) {
        appendLegendSwatch(legendEl, U.REGION_COLORS[reg], U.REGION_SHORT[reg], true);
      });
    }

    function getFactorValue(distSummary, factorKey) {
      if (factorKey === 'mgnrega') return distSummary.avgMgnregaWork4;
      return distSummary.avgCrops4 ? distSummary.avgCrops4[factorKey] : null;
    }

    // Compute all 6 factors Spearman rho + SECC benchmark
    let factorSummaryRows = [];
    let seccRho = 0;
    function updateAnalysis() {
      const isSimple = activeView === 'simple';
      factorSummaryRows = FACTOR_META.map(function (fm) {
        const pts = T.districtSummaries.map(function (d) {
          return { x: getFactorValue(d, fm.key), y: isSimple ? class10Averages[d.district] : d.avgLoss4 };
        }).filter(function (p) { return p.x !== null && p.y !== null; });
        const rho = U.spearmanRho(
          pts.map(function (p) { return p.x; }),
          pts.map(function (p) { return p.y; })
        );
        return {
          key: fm.key,
          factor: fm.label,
          rho: rho,
          absRho: Math.abs(rho),
          strength: formatStrengthCell(rho)
        };
      }).sort(function (a, b) { return b.absRho - a.absRho; });

      seccRho = U.spearmanRho(
        T.districtSummaries.map(function (d) { return d.seccRiskRate; }),
        T.districtSummaries.map(function (d) { return isSimple ? class10Averages[d.district] : d.avgLoss6; })
      );
    }

    function renderFactorSummaryTable(activeKey) {
      if (!summaryWrap) return;
      summaryWrap.innerHTML = '';
      summaryWrap.hidden = activeView === 'simple';
      if (summaryWrap.hidden) return;
      summaryWrap.appendChild(U.htmlEl('h4', 'table-subhead', activeView === 'simple'
        ? 'All 6 factors compared with ' + estimateLabel + ' (34 districts, 2018–23 excl. 2021-22)'
        : 'All 6 factors compared with UDISE children lost (34 districts, 2018–23 excl. 2021-22)'));
      const tblHost = U.htmlEl('div', 'trend-summary-table-host');
      U.renderTable(tblHost, [
        { key: 'factor', label: 'Factor' },
        { key: 'rho', label: 'ρ', numeric: true, render: function (r) { return r.rho.toFixed(2); } },
        { key: 'strength', label: 'Strength' }
      ], factorSummaryRows, {
        onRowClick: function (r) {
          if (factorSelect) {
            factorSelect.value = r.key;
            draw();
          }
        },
        rowTitle: 'Click to show '
      });
      // Highlight currently selected factor row
      const trs = tblHost.querySelectorAll('tbody tr');
      factorSummaryRows.forEach(function (r, idx) {
        if (trs[idx]) {
          trs[idx].classList.toggle('is-selected-factor', r.key === activeKey);
        }
      });
      summaryWrap.appendChild(tblHost);
      summaryWrap.appendChild(
        U.htmlEl(
          'p',
          'trend-secc-compare',
          'For comparison, SECC 2011 vulnerability: ρ = ' + seccRho.toFixed(2) + ' (' + getRhoBand(seccRho) + ')'
        )
      );
    }

    function draw() {
      const isSimple = activeView === 'simple';
      howReadEl.innerHTML = isSimple
        ? '<strong>How to read:</strong> Each dot is a district: average factor share vs children missing by Class 10, out of 100 (estimate). Both average 2018-19, 2019-20, 2020-21 and 2022-23.'
        : detailedHowRead;
      renderCollapsibleNotes(notesWrap, isSimple ? factorNotes.concat([
        { title: 'Class 10 estimate', body: 'Rural schools present in both years. Multiply the nine next-class/current-class ratios within each district; the estimate is 100 × (1 − product). Not the same children followed over time.' }
      ]) : factorNotes);
      if (isSimple && T.districtSummaries.some(function (d) { return class10Averages[d.district] === null; })) {
        headlineEl.textContent = 'Children missing by Class 10, out of 100 (estimate): data unavailable';
        ['trend13-scatter-stage', 'trend13-summary-wrap', 'trend13-table-wrap'].forEach(function (id) {
          U.renderSectionError(id, 'Class 10 estimates unavailable', store.errors.udiseDistrictClass10All || 'All four comparison years are required for each district.');
        });
        return;
      }
      updateAnalysis();
      const factorKey = factorSelect ? factorSelect.value : 'mgnrega';
      const distKey = distSelect ? distSelect.value : 'MAHARASHTRA';
      const fMeta = FACTOR_META.find(function (f) { return f.key === factorKey; }) || FACTOR_META[0];
      const fRow = factorSummaryRows.find(function (r) { return r.key === factorKey; });
      const rho = fRow ? fRow.rho : 0;

      const pts = T.districtSummaries.map(function (d) {
        return {
          district: d.district,
          districtTitle: d.districtTitle,
          region: d.region,
          x: getFactorValue(d, fMeta.key),
          y: isSimple ? class10Averages[d.district] : d.avgLoss4
        };
      }).filter(function (p) { return p.x !== null && p.y !== null; });

      headlineEl.textContent =
        fMeta.label + ': ' + formatRhoLinkLabel(rho) + ' with ' + (isSimple ? 'children missing by Class 10' : 'children lost') + ' (ρ = ' + rho.toFixed(2) + ')';
      if (factorSelect) factorSelect.setAttribute('aria-label', isSimple ? 'Select factor to compare against ' + estimateLabel : 'Select factor to compare against children lost');

      scatterStage.innerHTML = '';
      const svg = U.svgEl('svg', { role: 'img', 'aria-label': fMeta.label + ' vs ' + (isSimple ? estimateLabel : 'children lost') + ' scatter plot' });
      drawDistrictScatter(svg, pts, {
        xLabel: fMeta.xAxisLabel + ' (excl. 2021-22)',
        xShortLabel: fMeta.shortLabel,
        yLabel: isSimple ? estimateLabel : 'Avg children lost (%)',
        yFormat: isSimple ? function (v) { return v.toFixed(1); } : null,
        yTooltipLabel: isSimple ? estimateLabel : null,
        zeroNote: isSimple ? false : null,
        selectedDistrict: distKey
      });
      scatterStage.appendChild(svg);
      if (isSimple) {
        const zeroNote = U.htmlEl('p', 'muted-note', 'more children in Class 10 than Class 1');
        zeroNote.style.margin = '8px 0 0';
        scatterStage.appendChild(zeroNote);
        scatterStage.appendChild(U.htmlEl('p', 'trend-secc-compare',
          'Work and crops have a weak link at best. The 2011 SECC estimate matches much better (ρ = ' + seccRho.toFixed(2) + ' on a 0 to 1 scale).'));
      }

      captionEl.textContent =
        'FIG. 13 — 34 districts: ' + fMeta.label + ' vs ' + (isSimple ? estimateLabel : 'children lost %') + ' (2018–23, excl. 2021-22 break; ' +
        formatRhoCaption(rho) + ')';
      if (sourceEl) {
        sourceEl.textContent = isSimple
          ? 'Source: ' + (factorKey === 'mgnrega' ? 'MGNREGA_District_Year.csv' : 'Crops_District_Year.csv') + ' + UDISE_District_Class10_All.csv · ' + estimateLabel + ' · n = 34 districts'
          : factorKey === 'mgnrega'
          ? 'Source: MGNREGA_District_Year.csv + UDISE_District_Year_v2.csv · n = 34 districts'
          : 'Source: Crops_District_Year.csv + UDISE_District_Year_v2.csv · n = 34 districts';
      }

      renderFactorSummaryTable(factorKey);

      let dataTableHost = tableWrap;
      if (isSimple) {
        tableWrap.innerHTML = '';
        tableWrap.appendChild(U.htmlEl('h4', 'table-subhead', '34 districts: ' + estimateLabel));
        dataTableHost = U.htmlEl('div');
        tableWrap.appendChild(dataTableHost);
      }
      U.renderTable(dataTableHost, [
        { key: 'districtTitle', label: 'District' },
        { key: 'region', label: 'Region' },
        { key: 'x', label: fMeta.label + ' %', align: 'right', render: function (r) { return r.x.toFixed(1) + '%'; } },
        { key: 'y', label: isSimple ? estimateLabel : 'Avg children lost (%)', align: 'right', render: function (r) { return r.y.toFixed(1) + (isSimple ? '' : '%'); } }
      ], pts.slice().sort(function (a, b) { return b.x - a.x; }));
    }

    U.initToggleGroup('trend13-view-toggle', function (btn) {
      activeView = btn.getAttribute('data-value') || 'simple';
      document.querySelectorAll('#trend13-view-toggle .toggle-btn').forEach(function (button) {
        button.setAttribute('aria-pressed', String(button === btn));
      });
      draw();
    });
    if (factorSelect) factorSelect.addEventListener('change', draw);
    if (distSelect) distSelect.addEventListener('change', draw);
    draw();
  }

  /* ========================================================================
     SECTION 14 — Rainfall and heat
     ======================================================================== */
  function renderSection14(store) {
    const T = store.trends;
    if (!T || !T.climate || !T.climate.length || !T.districtClass10All || !T.class10Estimates) {
      ['climate14-year-table', 'climate14-bars-stage', 'climate14-scatter-stage'].forEach(function (id) {
        U.renderSectionError(id, 'Rainfall and heat data unavailable',
          store.errors.climate || store.errors.udiseDistrictClass10All || store.errors.udiseClass10 || 'Climate or Class 10 estimates could not be loaded.');
      });
      return;
    }

    const factors = [
      { key: 'rainfall', label: 'Total rainfall', axis: 'Rainfall per year (mm)', unit: ' mm' },
      { key: 'rainVsNormal', label: 'Rain vs normal', axis: 'Rain above / below the 1991–2020 normal (%)', unit: '%' },
      { key: 'hotDays', label: 'Days above 40°C', axis: 'Days above 40°C per year', unit: ' days' },
      { key: 'tmax', label: 'Max temperature', axis: 'Average daily maximum temperature (°C)', unit: '°C' }
    ];
    const estimateLabel = 'children missing by Class 10, out of 100 (estimate)';
    const districts = store.districtAggs || [];
    const climateByDistrict = {};
    const missingByDistrict = {};
    const allByYear = {};
    T.climate.forEach(function (row) {
      if (!climateByDistrict[row.district]) climateByDistrict[row.district] = {};
      climateByDistrict[row.district][row.year] = row;
    });
    T.districtClass10All.forEach(function (row) {
      if (!missingByDistrict[row.district]) missingByDistrict[row.district] = {};
      missingByDistrict[row.district][row.year] = row.missing;
    });
    T.class10Estimates.forEach(function (row) { allByYear[row.year] = row.All; });

    function mean(values) {
      return values.length && values.every(function (v) { return Number.isFinite(v); })
        ? values.reduce(function (sum, v) { return sum + v; }, 0) / values.length
        : null;
    }

    function rainDeparture(value) {
      if (value === null) return '—';
      if (value === 0) return 'Normal';
      return Math.abs(value).toFixed(1) + '% ' + (value > 0 ? 'above' : 'below');
    }

    function rainType(value) {
      if (!Number.isFinite(value)) return '—';
      return value <= -20 ? 'Dry' : (value >= 20 ? 'Wet' : 'Normal');
    }

    const yearDistrictSelect = document.getElementById('climate14-year-district-select');
    populateDistrictSelect(yearDistrictSelect, store, 'Maharashtra (all 34 districts)');
    function drawYearTable() {
      const districtKey = yearDistrictSelect.value || 'MAHARASHTRA';
      const isAll = districtKey === 'MAHARASHTRA';
      const districtTitle = getDistrictTitle(store, districtKey);
      const yearlyRows = T.lossYears.map(function (year) {
        const records = (isAll ? districts : districts.filter(function (d) { return d.district === districtKey; }))
          .map(function (d) { return (climateByDistrict[d.district] || {})[year] || {}; });
        const rainVsNormal = mean(records.map(function (r) { return r.rainVsNormal; }));
        return {
          year: year,
          rainVsNormal: rainVsNormal,
          rainType: rainType(rainVsNormal),
          hotDays: mean(records.map(function (r) { return r.hotDays; })),
          missing: year === '2021-22' ? null : (isAll ? allByYear[year] : (missingByDistrict[districtKey] || {})[year]),
          isBreak: year === '2021-22',
          isAll: isAll
        };
      });
      U.renderTable(document.getElementById('climate14-year-table'), [
        { key: 'year', label: 'Year', sortable: false },
        { key: 'rainVsNormal', label: 'Rain vs normal', sortable: false, render: function (r) { return rainDeparture(r.rainVsNormal); } },
        { key: 'rainType', label: 'Rain type', sortable: false },
        { key: 'hotDays', label: 'Days above 40°C', sortable: false, render: function (r) { return r.hotDays === null ? '—' : r.hotDays.toFixed(1); } },
        { key: 'missing', label: 'Missing by Class 10, out of 100', sortable: false, render: function (r) {
          if (r.isBreak) return 'Not comparable';
          if (!Number.isFinite(r.missing)) return '—';
          return r.missing < 0 ? 'None*' : String(r.isAll ? r.missing : Math.round(r.missing));
        } }
      ], yearlyRows, { tableClass: 'trend12-simple-table' });
      document.getElementById('climate14-year-table').querySelectorAll('tbody tr').forEach(function (row, index) {
        row.classList.toggle('rain-dry-row', yearlyRows[index].rainType === 'Dry');
      });
      document.getElementById('climate14-year-title').textContent =
        (isAll ? '' : districtTitle + ': ') + 'Rain, heat and missing children each year';
      document.getElementById('climate14-year-how-read').textContent = isAll
        ? 'Maharashtra (all 34 districts). June to May. Rain and heat are simple averages of all 34 districts. Missing children use the same statewide “All” estimate as Section 12.'
        : districtTitle + '. June to May. Rain and heat are this district’s yearly values. Missing children are this district’s estimate, out of 100.';
      const rainfedLine = document.getElementById('climate14-rainfed-land');
      const rainfed = (T.rainfedLand || []).find(function (row) { return row.district === districtKey; });
      rainfedLine.hidden = isAll;
      rainfedLine.textContent = isAll ? '' : 'Rain-fed farm land: ' +
        (rainfed && Number.isFinite(rainfed.rainfedPct) ? Math.round(rainfed.rainfedPct) + '%' : 'unavailable') + ' (SECC 2011)';
      document.getElementById('climate14-year-caption').textContent =
        'FIG. 14A — ' + districtTitle + ': rain above or below the 1991–2020 normal, hot days and children missing by Class 10';
      document.getElementById('climate14-year-source').textContent =
        'Source: Climate_District_Year.csv + ' + (isAll ? 'UDISE_Tier_Class10_Estimate.csv' : 'UDISE_District_Class10_All.csv');
      document.getElementById('climate14-year-footnote').hidden = !yearlyRows.some(function (row) {
        return Number.isFinite(row.missing) && row.missing < 0;
      });
    }
    yearDistrictSelect.addEventListener('change', drawYearTable);
    drawYearTable();

    const nearestDistricts = new Set(T.climate.filter(function (row) {
      return row.tmaxNearest || row.tminNearest;
    }).map(function (row) { return row.district; }));
    document.getElementById('climate14-note').textContent =
      'Temperature data is coarse; ' + nearestDistricts.size + ' districts use the nearest grid square. A link, not a cause.';

    const legendEl = document.getElementById('climate14-region-legend');
    legendEl.innerHTML = '';
    U.REGION_ORDER.forEach(function (region) {
      appendLegendSwatch(legendEl, U.REGION_COLORS[region], U.REGION_SHORT[region], true);
    });

    const simpleView = document.getElementById('climate14-simple-view');
    const detailedView = document.getElementById('climate14-detailed-view');
    const barsStage = document.getElementById('climate14-bars-stage');
    let activeView = 'simple';
    let simpleFactor = factors[0].key;
    let activeFactor = factors[0].key;

    function drawSimpleBars(points, factor) {
      const sorted = points.slice().sort(function (a, b) {
        return a.x - b.x || a.district.localeCompare(b.district);
      });
      const outerSize = Math.floor(sorted.length / 3);
      const groups = [
        { label: 'Low', districts: sorted.slice(0, outerSize) },
        { label: 'Middle', districts: sorted.slice(outerSize, sorted.length - outerSize) },
        { label: 'High', districts: sorted.slice(sorted.length - outerSize) }
      ].map(function (group) {
        return {
          label: group.label,
          count: group.districts.length,
          average: mean(group.districts.map(function (d) { return d.y; })),
          min: group.districts[0].x,
          max: group.districts[group.districts.length - 1].x
        };
      });
      const W = Math.max(300, Math.min(640, barsStage.clientWidth ? barsStage.clientWidth - 24 : 480));
      const H = 350;
      const padL = 44, padR = 12, padT = 28, padB = 96;
      const plotW = W - padL - padR, plotH = H - padT - padB;
      const yMax = Math.max(5, Math.ceil(Math.max.apply(null, groups.map(function (g) { return g.average; })) / 5) * 5);
      const yScale = function (v) { return H - padB - v / yMax * plotH; };
      const svg = U.svgEl('svg', {
        viewBox: '0 0 ' + W + ' ' + H,
        role: 'img',
        'aria-label': factor.label + ' groups: average children missing by Class 10, out of 100. ' +
          groups.map(function (g) { return g.label + ' ' + Math.round(g.average) + ', ' + g.count + ' districts'; }).join('; ')
      });
      for (let tick = 0; tick <= yMax; tick += 5) {
        const y = yScale(tick);
        svg.appendChild(U.svgEl('line', {
          x1: padL, y1: y, x2: W - padR, y2: y,
          stroke: tick === 0 ? 'var(--ink)' : 'var(--hairline)',
          'stroke-width': tick === 0 ? '1.3' : '1',
          'stroke-dasharray': tick === 0 ? null : '2,3'
        }));
        svg.appendChild(U.svgEl('text', {
          x: padL - 7, y: y + 4, fill: 'var(--muted)', 'font-size': '11',
          'text-anchor': 'end', class: 'mono'
        }, String(tick)));
      }
      svg.appendChild(U.svgEl('line', {
        x1: padL, y1: padT, x2: padL, y2: H - padB, stroke: 'var(--ink)', 'stroke-width': '1'
      }));
      svg.appendChild(U.svgEl('text', {
        x: 12, y: padT + plotH / 2, fill: 'var(--muted)', 'font-size': '10',
        'text-anchor': 'middle', transform: 'rotate(-90 12 ' + (padT + plotH / 2) + ')'
      }, 'Children missing, out of 100'));
      const step = plotW / groups.length;
      const barWidth = Math.min(76, step * 0.54);
      groups.forEach(function (group, index) {
        const x = padL + step * (index + 0.5);
        const bar = U.svgEl('rect', {
          x: x - barWidth / 2, y: yScale(group.average), width: barWidth,
          height: group.average / yMax * plotH, fill: 'var(--accent)'
        });
        U.bindTooltip(bar, function () {
          return { title: group.label + ' ' + (factor.key === 'rainfall' ? 'rainfall' : 'hot days'), rows: [
            ['Average children missing by Class 10, out of 100', group.average.toFixed(1)],
            ['Districts', String(group.count)],
            [factor.label + ' range', group.min.toFixed(1) + '–' + group.max.toFixed(1) + factor.unit]
          ] };
        });
        svg.appendChild(bar);
        svg.appendChild(U.svgEl('text', {
          x: x, y: yScale(group.average) - 9, fill: 'var(--ink)', 'font-size': '20',
          'font-weight': '700', 'text-anchor': 'middle', class: 'mono'
        }, String(Math.round(group.average))));
        const rangeLines = W < 440
          ? [group.min.toFixed(1) + ' to', group.max.toFixed(1) + factor.unit]
          : [group.min.toFixed(1) + '–' + group.max.toFixed(1) + factor.unit];
        [group.label, group.count + ' districts'].concat(rangeLines).forEach(function (line, lineIndex) {
          svg.appendChild(U.svgEl('text', {
            x: x, y: H - padB + 21 + lineIndex * 17,
            fill: lineIndex === 0 ? 'var(--ink)' : 'var(--muted)',
            'font-size': lineIndex === 0 ? '13' : '12',
            'font-weight': lineIndex === 0 ? '600' : '400', 'text-anchor': 'middle'
          }, line));
        });
      });
      barsStage.innerHTML = '';
      barsStage.appendChild(svg);
      const factorName = factor.key === 'rainfall' ? 'rainfall' : 'hot days';
      document.getElementById('climate14-simple-how-read').textContent =
        'Districts ordered from low to high ' + factorName + '. Bars show average children missing by Class 10, out of 100. Both use 2018-19, 2019-20, 2020-21 and 2022-23.';
      document.getElementById('climate14-simple-caption').textContent =
        'FIG. 14B — Average children missing by Class 10, out of 100, by ' + factorName + ' group. Each district counts equally.';
    }

    function draw() {
      const isSimple = activeView === 'simple';
      simpleView.hidden = !isSimple;
      detailedView.hidden = isSimple;
      const factorKey = isSimple ? simpleFactor : activeFactor;
      const factor = factors.find(function (f) { return f.key === factorKey; }) || factors[0];
      const points = districts.map(function (d) {
        return {
          district: d.district,
          districtTitle: d.districtTitle,
          region: d.region,
          x: mean(T.corrYears.map(function (year) { return ((climateByDistrict[d.district] || {})[year] || {})[factor.key]; })),
          y: mean(T.corrYears.map(function (year) { return (missingByDistrict[d.district] || {})[year]; }))
        };
      });
      if (!points.length || points.some(function (p) { return p.x === null || p.y === null; })) {
        document.getElementById('climate14-rho').textContent = '';
        ['climate14-bars-stage', 'climate14-scatter-stage', 'climate14-table-wrap'].forEach(function (id) {
          U.renderSectionError(id, 'Comparison data unavailable', 'All four comparison years are needed for each district.');
        });
        return;
      }
      if (isSimple) {
        drawSimpleBars(points, factor);
        return;
      }
      const rho = U.spearmanRho(points.map(function (p) { return p.x; }), points.map(function (p) { return p.y; }));
      const strength = Math.abs(rho) < 0.1 ? 'no link' : getRhoBand(rho) + ' link';
      const score = 'ρ = ' + rho.toFixed(2) + ' (' + strength + ')';
      document.getElementById('climate14-rho').textContent = factor.label + ': ' + score;

      const stage = document.getElementById('climate14-scatter-stage');
      stage.innerHTML = '';
      const svg = U.svgEl('svg', { role: 'img', 'aria-label': factor.label + ' vs ' + estimateLabel });
      drawDistrictScatter(svg, points, {
        xLabel: factor.axis,
        xShortLabel: factor.label + ' (four-year average)',
        xTickFormat: function (v) { return v.toFixed(0) + (factor.key === 'rainVsNormal' ? '%' : ''); },
        xFormat: function (v) { return v.toFixed(1) + factor.unit; },
        yLabel: estimateLabel,
        yFormat: function (v) { return v.toFixed(1); },
        yTooltipLabel: estimateLabel,
        zeroNote: false
      });
      stage.appendChild(svg);
      document.getElementById('climate14-caption').textContent =
        'FIG. 14B — ' + points.length + ' districts: ' + factor.label + ' vs ' + estimateLabel + '. ' + score + '.';

      U.renderTable(document.getElementById('climate14-table-wrap'), [
        { key: 'districtTitle', label: 'District' },
        { key: 'region', label: 'Region' },
        { key: 'x', label: factor.axis, numeric: true, format: function (v) { return v.toFixed(1) + factor.unit; } },
        { key: 'y', label: estimateLabel, numeric: true, format: function (v) { return v.toFixed(1); } }
      ], points.slice().sort(function (a, b) { return b.x - a.x; }));
    }

    U.initToggleGroup('climate14-view-toggle', function (btn) {
      activeView = btn.getAttribute('data-value') || 'simple';
      document.querySelectorAll('#climate14-view-toggle .toggle-btn').forEach(function (button) {
        button.setAttribute('aria-pressed', String(button === btn));
      });
      draw();
    });
    U.initToggleGroup('climate14-simple-factor-toggle', function (btn) {
      simpleFactor = btn.getAttribute('data-value') || factors[0].key;
      document.querySelectorAll('#climate14-simple-factor-toggle .toggle-btn').forEach(function (button) {
        button.setAttribute('aria-pressed', String(button === btn));
      });
      draw();
    });
    U.initToggleGroup('climate14-factor-toggle', function (btn) {
      activeFactor = btn.getAttribute('data-value') || factors[0].key;
      document.querySelectorAll('#climate14-factor-toggle .toggle-btn').forEach(function (button) {
        button.setAttribute('aria-pressed', String(button === btn));
      });
      draw();
    });
    draw();
    if (global.ResizeObserver) {
      let lastWidth = barsStage.clientWidth;
      new global.ResizeObserver(function () {
        if (barsStage.clientWidth !== lastWidth) {
          lastWidth = barsStage.clientWidth;
          if (activeView === 'simple') draw();
        }
      }).observe(barsStage);
    }
  }

  /* ========================================================================
     SECTION 15 — Summary
     ======================================================================== */
  function renderSection15(store) {
    const T = store.trends;
    if (!T) {
      ['summary15-secc-stage', 'summary15-udise-stage', 'summary15-year-charts'].forEach(function (id) {
        U.renderSectionError(id, 'Summary data unavailable', 'The yearly datasets could not be loaded.');
      });
      return;
    }
    const years = T.lossYears;
    const allByYear = {};
    (T.class10Estimates || []).forEach(function (row) { allByYear[row.year] = row.All; });
    const missingValues = years.map(function (year) { return year === '2021-22' ? null : allByYear[year]; });
    const climateByYear = {};
    (T.climate || []).forEach(function (row) {
      if (!climateByYear[row.year]) climateByYear[row.year] = {};
      climateByYear[row.year][row.district] = row;
    });
    function climateMean(year, key) {
      const values = (store.districtAggs || []).map(function (district) {
        return ((climateByYear[year] || {})[district.district] || {})[key];
      });
      return values.length && values.every(function (v) { return Number.isFinite(v); })
        ? values.reduce(function (sum, v) { return sum + v; }, 0) / values.length
        : null;
    }
    const tiers = U.TIER_ORDER.map(function (tier) {
      const totals = (store.rankedGPs || []).filter(function (gp) { return gp.priorityLevel === tier; })
        .reduce(function (sum, gp) {
          sum.risk += gp.childrenAtRisk;
          sum.children += gp.children6_15;
          return sum;
        }, { risk: 0, children: 0 });
      return { label: U.tierShortLabel(tier), color: U.TIER_COLORS[tier], value: totals.children > 0 ? 100 * totals.risk / totals.children : null };
    });
    const series = [
      { key: 'missing', title: 'Children missing by Class 10, out of 100', values: missingValues, unit: '', decimals: 0, color: 'var(--accent)', class10: true },
      { key: 'work', title: 'MGNREGA work: % of households given work', values: years.map(function (year) { return (T.mgnregaState[year] || {}).pctWork; }), unit: '%', decimals: 1, color: '#3BA272' },
      { key: 'cotton', title: 'Cotton: % of crop area', values: years.map(function (year) { return (T.cropsState[year] || {}).pct_cotton; }), unit: '%', decimals: 1, color: '#E8B931' },
      { key: 'rain', title: 'Rain: % above or below normal', values: years.map(function (year) { return climateMean(year, 'rainVsNormal'); }), unit: '%', decimals: 1, color: '#5B9BD5', signed: true },
      { key: 'heat', title: 'Days above 40°C', values: years.map(function (year) { return climateMean(year, 'hotDays'); }), unit: ' days', decimals: 1, color: '#E5553A' }
    ];

    function drawBars(host, labels, values, options) {
      const W = Math.max(options.years ? 440 : 300, host.clientWidth ? host.clientWidth - 32 : 640);
      const H = options.compact ? 210 : 270;
      const padL = 50, padR = 16, padT = 28, padB = options.years ? 54 : 36;
      const plotW = W - padL - padR, plotH = H - padT - padB;
      const valid = values.filter(function (v) { return Number.isFinite(v); });
      const bounds = valid.length ? niceBounds(valid, { forceZero: true, minSpan: 1 }) : { min: 0, max: 5, ticks: [0, 1, 2, 3, 4, 5] };
      const yScale = function (v) { return padT + plotH - (v - bounds.min) / (bounds.max - bounds.min) * plotH; };
      const zeroY = yScale(0);
      function valueLabel(value) {
        return (options.signed && value > 0 ? '+' : '') + value.toFixed(options.decimals) + options.unit;
      }
      function missingLabel(label) {
        return options.class10 && label === '2021-22' ? 'Not comparable' : 'No data';
      }
      const svg = U.svgEl('svg', {
        viewBox: '0 0 ' + W + ' ' + H, role: 'img',
        'aria-label': options.title + '. ' + labels.map(function (label, i) {
          return label + ': ' + (Number.isFinite(values[i]) ? valueLabel(values[i]) : missingLabel(label));
        }).join('; ')
      });
      bounds.ticks.forEach(function (tick) {
        const y = yScale(tick);
        svg.appendChild(U.svgEl('line', {
          x1: padL, y1: y, x2: W - padR, y2: y,
          stroke: tick === 0 ? 'var(--ink)' : 'var(--hairline)',
          'stroke-width': tick === 0 ? '1.3' : '1',
          'stroke-dasharray': tick === 0 ? null : '2,3'
        }));
        svg.appendChild(U.svgEl('text', {
          x: padL - 7, y: y + 4, fill: 'var(--muted)', 'font-size': '10.5', 'text-anchor': 'end', class: 'mono'
        }, tick.toFixed(Math.abs(tick - Math.round(tick)) > 1e-6 ? 1 : 0) + (options.unit === '%' ? '%' : '')));
      });
      const step = plotW / labels.length;
      labels.forEach(function (label, i) {
        const value = values[i], x = padL + step * (i + 0.5);
        if (Number.isFinite(value)) {
          const bar = U.svgEl('rect', {
            x: x - step * 0.28, y: Math.min(zeroY, yScale(value)),
            width: step * 0.56, height: Math.abs(yScale(value) - zeroY),
            fill: options.colors ? options.colors[i] : options.color
          });
          U.bindTooltip(bar, function () {
            return { title: label, rows: [[options.title, valueLabel(value)]] };
          });
          svg.appendChild(bar);
          svg.appendChild(U.svgEl('text', {
            x: x, y: yScale(value) + (value < 0 ? 14 : -8), fill: 'var(--ink)',
            'font-size': options.compact ? '11' : '13', 'font-weight': '700', 'text-anchor': 'middle', class: 'mono'
          }, valueLabel(value)));
        } else {
          missingLabel(label).split(' ').forEach(function (word, line) {
            svg.appendChild(U.svgEl('text', {
              x: x, y: zeroY - 22 + line * 12, fill: 'var(--muted)', 'font-size': '10', 'text-anchor': 'middle'
            }, word));
          });
        }
        const labelLines = options.years ? [label.slice(0, 4), label.slice(4)] : [label];
        labelLines.forEach(function (line, j) {
          svg.appendChild(U.svgEl('text', {
            x: x, y: H - padB + 21 + j * 13, fill: 'var(--muted)',
            'font-size': '11', 'text-anchor': 'middle', class: 'mono'
          }, line));
        });
      });
      host.innerHTML = '';
      host.appendChild(svg);
    }

    function drawTierYearBars(host) {
      const byYear = {};
      (T.class10Estimates || []).forEach(function (row) { byYear[row.year] = row; });
      const valid = [];
      years.forEach(function (year) {
        if (year === '2021-22') return;
        tiers.forEach(function (tier) {
          const value = (byYear[year] || {})[tier.label];
          if (Number.isFinite(value) && value >= 0) valid.push(value);
        });
      });
      const W = Math.max(640, host.clientWidth ? host.clientWidth - 32 : 640);
      const H = 270, padL = 50, padR = 56, padT = 28, padB = 54;
      const plotW = W - padL - padR, plotH = H - padT - padB;
      const yMax = Math.max(10, Math.ceil(Math.max.apply(null, valid.concat([0])) / 10) * 10);
      const yScale = function (value) { return H - padB - value / yMax * plotH; };
      function labelFor(value) {
        return !Number.isFinite(value) ? 'No data' : (value < 0 ? 'None*' : String(value));
      }
      const svg = U.svgEl('svg', {
        viewBox: '0 0 ' + W + ' ' + H, role: 'img',
        'aria-label': 'Children missing by Class 10, out of 100, by GP vulnerability level. ' + years.map(function (year) {
          return year + ': ' + (year === '2021-22' ? 'Not comparable' : tiers.map(function (tier) {
            return tier.label + ' ' + labelFor((byYear[year] || {})[tier.label]);
          }).join(', '));
        }).join('; ')
      });
      for (let tick = 0; tick <= yMax; tick += 10) {
        const y = yScale(tick);
        svg.appendChild(U.svgEl('line', {
          x1: padL, y1: y, x2: W - padR, y2: y,
          stroke: tick === 0 ? 'var(--ink)' : 'var(--hairline)',
          'stroke-width': tick === 0 ? '1.3' : '1',
          'stroke-dasharray': tick === 0 ? null : '2,3'
        }));
        svg.appendChild(U.svgEl('text', {
          x: padL - 7, y: y + 4, fill: 'var(--muted)', 'font-size': '10.5', 'text-anchor': 'end', class: 'mono'
        }, String(tick)));
      }
      const step = plotW / years.length, barStep = step * 0.9 / tiers.length;
      years.forEach(function (year, index) {
        const centre = padL + step * (index + 0.5);
        if (year === '2021-22') {
          ['Not', 'comparable'].forEach(function (word, line) {
            svg.appendChild(U.svgEl('text', {
              x: centre, y: yScale(0) - 22 + line * 12, fill: 'var(--muted)', 'font-size': '10', 'text-anchor': 'middle'
            }, word));
          });
        } else {
          tiers.forEach(function (tier, tierIndex) {
            const value = (byYear[year] || {})[tier.label];
            const x = centre - step * 0.45 + barStep * (tierIndex + 0.5);
            if (Number.isFinite(value) && value >= 0) {
              const bar = U.svgEl('rect', {
                x: x - barStep * 0.36, y: yScale(value), width: barStep * 0.72,
                height: value / yMax * plotH, fill: tier.color
              });
              U.bindTooltip(bar, function () {
                return { title: year + ' · ' + tier.label, rows: [['Children missing by Class 10, out of 100', String(value)]] };
              });
              svg.appendChild(bar);
            }
            svg.appendChild(U.svgEl('text', {
              x: x, y: Number.isFinite(value) && value >= 0 ? yScale(value) - 8 : yScale(0) - 8,
              fill: Number.isFinite(value) && value < 0 ? tier.color : 'var(--ink)',
              'font-size': '11', 'font-weight': '600', 'text-anchor': 'middle', class: 'mono'
            }, labelFor(value)));
          });
        }
        [year.slice(0, 4), year.slice(4)].forEach(function (line, j) {
          svg.appendChild(U.svgEl('text', {
            x: centre, y: H - padB + 21 + j * 13, fill: 'var(--muted)',
            'font-size': '11', 'text-anchor': 'middle', class: 'mono'
          }, line));
        });
      });
      host.innerHTML = '';
      host.appendChild(svg);
    }

    const seccStage = document.getElementById('summary15-secc-stage');
    const udiseStage = document.getElementById('summary15-udise-stage');
    const udiseLegend = document.getElementById('summary15-udise-legend');
    udiseLegend.innerHTML = '';
    tiers.forEach(function (tier) { appendLegendSwatch(udiseLegend, tier.color, tier.label, false); });
    const stack = document.getElementById('summary15-year-charts');
    stack.innerHTML = '';
    series.forEach(function (item) {
      const panel = U.htmlEl('article', 'trend-subpanel');
      panel.appendChild(U.htmlEl('h4', 'panel-title', item.title));
      item.host = U.htmlEl('div', 'chart-stage summary15-year-stage');
      item.host.id = 'summary15-' + item.key + '-stage';
      item.host.setAttribute('tabindex', '0');
      item.host.setAttribute('aria-label', item.title + ' by year');
      panel.appendChild(item.host);
      stack.appendChild(panel);
    });
    function drawAll() {
      drawBars(seccStage, tiers.map(function (tier) { return tier.label; }), tiers.map(function (tier) { return tier.value; }), {
        title: '2011 estimate', unit: '%', decimals: 1, colors: tiers.map(function (tier) { return tier.color; })
      });
      drawTierYearBars(udiseStage);
      series.forEach(function (item) {
        drawBars(item.host, years, item.values, Object.assign({}, item, { years: true, compact: true }));
      });
    }
    drawAll();
    if (global.ResizeObserver) {
      const hosts = [seccStage, udiseStage].concat(series.map(function (item) { return item.host; }));
      const widths = function () { return hosts.map(function (host) { return host.clientWidth; }).join(','); };
      let lastWidths = widths();
      const observer = new global.ResizeObserver(function () {
        const currentWidths = widths();
        if (currentWidths !== lastWidths) {
          lastWidths = currentWidths;
          drawAll();
        }
      });
      hosts.forEach(function (host) { observer.observe(host); });
    }
  }

  function renderTrendsSections(store) {
    initNotesToggles();
    renderSection11(store);
    renderSection12(store);
    renderSection13(store);
    renderSection14(store);
    renderSection15(store);
  }

  global.FolioTrends = {
    render: renderTrendsSections
  };
})(window);
