(function (global) {
  'use strict';

  const U = global.FolioUtils;

  const CROP_META = [
    { key: 'pct_cotton', label: 'Cotton', color: '#5B4BE0' },
    { key: 'pct_sugarcane', label: 'Sugarcane', color: '#E5553A' },
    { key: 'pct_cereals', label: 'Cereals', color: '#D97706' },
    { key: 'pct_pulses', label: 'Pulses', color: '#2A7B4C' },
    { key: 'pct_oilseeds', label: 'Oilseeds', color: '#0891B2' }
  ];

  const STAGE_META = {
    overall: { label: 'Overall (Classes 1–10)', short: 'Overall', prop: 'overall' },
    primary: { label: 'Primary (Classes 1–5)', short: 'Primary', prop: 'primary' },
    upper: { label: 'Upper primary (Classes 6–8)', short: 'Upper primary', prop: 'upper' },
    secondary: { label: 'Secondary (Classes 9–10)', short: 'Secondary', prop: 'secondary' }
  };

  function populateDistrictSelect(selectEl, store) {
    if (!selectEl) return;
    const prev = selectEl.value || 'MAHARASHTRA';
    selectEl.innerHTML = '';
    const optAll = document.createElement('option');
    optAll.value = 'MAHARASHTRA';
    optAll.textContent = 'Maharashtra (All 34 rural districts)';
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

  function niceBounds(values, forceZero, minSpan) {
    const valid = values.filter(function (v) { return v !== null && v !== undefined && Number.isFinite(v); });
    if (!valid.length) return { min: 0, max: 10, ticks: [0, 5, 10] };
    let lo = Math.min.apply(null, valid);
    let hi = Math.max.apply(null, valid);
    if (forceZero) {
      if (lo > 0) lo = 0;
      if (hi < 0) hi = 0;
    }
    if (hi - lo < (minSpan || 2)) {
      const mid = (hi + lo) / 2;
      lo = mid - (minSpan || 2) / 2;
      hi = mid + (minSpan || 2) / 2;
      if (forceZero && lo > 0) lo = 0;
    }
    const span = hi - lo;
    const rawStep = span / 4;
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const norm = rawStep / mag;
    let step = mag;
    if (norm > 5) step = 10 * mag;
    else if (norm > 2.5) step = 5 * mag;
    else if (norm > 1.5) step = 2 * mag;

    let niceMin = Math.floor((lo - span * 0.08) / step) * step;
    if (forceZero && lo >= 0 && niceMin < 0) niceMin = 0;
    let niceMax = Math.ceil((hi + span * 0.1) / step) * step;
    if (niceMax <= niceMin) niceMax = niceMin + step;

    const ticks = [];
    for (let v = niceMin; v <= niceMax + step * 0.01; v += step) {
      ticks.push(Math.round(v * 1000) / 1000);
    }
    return { min: niceMin, max: niceMax, ticks: ticks };
  }

  function splitSegmentsAtBreak(years, values, breakYear) {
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

  function drawCovidAndBreak(svg, years, xScale, plotW, padL, padT, plotH) {
    const idx20 = years.indexOf('2020-21');
    const idx21 = years.indexOf('2021-22');
    const step = years.length > 1 ? plotW / (years.length - 1) : plotW;

    if (idx20 !== -1) {
      const rightIdx = idx21 !== -1 ? idx21 : idx20;
      const x0 = Math.max(padL, xScale(idx20) - step * 0.42);
      const x1 = Math.min(padL + plotW, xScale(rightIdx) + step * 0.42);
      svg.appendChild(U.svgEl('rect', {
        x: x0,
        y: padT,
        width: Math.max(8, x1 - x0),
        height: plotH,
        fill: 'rgba(91, 75, 224, 0.09)'
      }));
      svg.appendChild(U.svgEl('text', {
        x: (x0 + x1) / 2,
        y: padT + 14,
        fill: '#5B4BE0',
        'font-size': '10',
        'font-weight': '600',
        'text-anchor': 'middle'
      }, 'COVID school closures'));
    }

    if (idx21 !== -1) {
      const bx = xScale(idx21);
      svg.appendChild(U.svgEl('line', {
        x1: bx,
        y1: padT + 20,
        x2: bx,
        y2: padT + plotH,
        stroke: '#D64545',
        'stroke-width': '1.2',
        'stroke-dasharray': '4,3',
        'stroke-opacity': '0.65'
      }));
      const pill = U.svgEl('text', {
        x: bx,
        y: padT + 29,
        fill: '#D64545',
        'font-size': '9',
        'font-weight': '600',
        'text-anchor': 'middle',
        class: 'mono'
      }, 'data break');
      svg.appendChild(pill);
    }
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
        y: yBottom + 19,
        fill: yr === '2021-22' ? '#D64545' : 'var(--muted)',
        'font-size': '10',
        'text-anchor': 'middle',
        class: 'mono'
      }, label));
    });
  }

  function renderChartNotes(container, hasNonPositive, extraNotes) {
    if (!container) return;
    container.innerHTML = '';
    const notes = [
      '* calculated without repeater data (2018-19)',
      'data break: UDISE removed duplicate records (2021-22 gap excluded from averages)'
    ];
    if (hasNonPositive) {
      notes.push('0 or below = more children joined than left');
    }
    if (Array.isArray(extraNotes)) {
      extraNotes.forEach(function (n) {
        if (n) notes.push(n);
      });
    }
    notes.forEach(function (txt) {
      container.appendChild(U.htmlEl('span', 'trend-note-pill', txt));
    });
  }

  function drawLineSeries(svg, years, seriesList, options) {
    const W = options.W || 640;
    const H = options.H || 305;
    const padL = options.padL || 54;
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

    const b = niceBounds(allVals, options.forceZero !== false, options.minSpan || 3);
    const xScale = function (i) {
      return years.length > 1 ? padL + (i / (years.length - 1)) * plotW : padL + plotW / 2;
    };
    const yScale = function (v) {
      return padT + plotH - ((v - b.min) / (b.max - b.min)) * plotH;
    };

    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);

    // COVID & break backdrop
    drawCovidAndBreak(svg, years, xScale, plotW, padL, padT, plotH);

    // Horizontal gridlines & y-axis labels
    b.ticks.forEach(function (t) {
      const y = yScale(t);
      const isZero = Math.abs(t) < 1e-6;
      svg.appendChild(U.svgEl('line', {
        x1: padL,
        y1: y,
        x2: W - padR,
        y2: y,
        stroke: isZero ? 'var(--ink)' : 'var(--hairline)',
        'stroke-width': isZero ? '1.15' : '1',
        'stroke-dasharray': isZero ? '4,3' : '2,3',
        'stroke-opacity': isZero ? '0.6' : '1'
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

    // Axis title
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

    // X-axis base & year ticks
    svg.appendChild(U.svgEl('line', {
      x1: padL,
      y1: padT + plotH,
      x2: W - padR,
      y2: padT + plotH,
      stroke: 'var(--ink)',
      'stroke-width': '1'
    }));
    drawYearTicks(svg, years, xScale, padT + plotH, options.mark2018 !== false);

    // Plot each line series with break gap
    seriesList.forEach(function (s) {
      const segs = splitSegmentsAtBreak(years, s.values, s.breakYear || null);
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
                [options.yLabel || 'Value', pt.value.toFixed(2) + '%']
              ]
            };
          });
          svg.appendChild(dot);

          if (s.labelPoints) {
            const showEdge = pt.idx === 0 || pt.idx === years.length - 1 || pt.idx === seg[seg.length - 1].idx;
            if (showEdge || s.labelAll) {
              svg.appendChild(U.svgEl('text', {
                x: cx,
                y: cy + (s.labelDy || -9),
                fill: s.textColor || s.color,
                'font-size': '10',
                'font-weight': '600',
                'text-anchor': 'middle',
                class: 'mono'
              }, pt.value.toFixed(1) + '%'));
            }
          }
        });
      });
    });
  }

  function drawDualAxisChart(svg, years, leftSeries, rightSeries, options) {
    const W = options.W || 640;
    const H = options.H || 315;
    const padL = 56;
    const padR = 56;
    const padT = 36;
    const padB = 42;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const lVals = leftSeries.values.filter(function (v, idx) {
      if (leftSeries.breakYear && years[idx] === leftSeries.breakYear) return false;
      return v !== null && v !== undefined && Number.isFinite(v);
    });
    const rVals = rightSeries.values.filter(function (v, idx) {
      if (rightSeries.breakYear && years[idx] === rightSeries.breakYear) return false;
      return v !== null && v !== undefined && Number.isFinite(v);
    });

    const bL = niceBounds(lVals, leftSeries.forceZero !== false, leftSeries.minSpan || 4);
    const bR = niceBounds(rVals, rightSeries.forceZero !== false, rightSeries.minSpan || 2);

    const xScale = function (i) {
      return years.length > 1 ? padL + (i / (years.length - 1)) * plotW : padL + plotW / 2;
    };
    const yL = function (v) {
      return padT + plotH - ((v - bL.min) / (bL.max - bL.min)) * plotH;
    };
    const yR = function (v) {
      return padT + plotH - ((v - bR.min) / (bR.max - bR.min)) * plotH;
    };

    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);

    drawCovidAndBreak(svg, years, xScale, plotW, padL, padT, plotH);

    // Subtle horizontal grid from left ticks
    bL.ticks.forEach(function (t) {
      const y = yL(t);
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
        fill: leftSeries.color,
        'font-size': '10',
        'font-weight': '600',
        'text-anchor': 'end',
        class: 'mono'
      }, leftSeries.axisFormat ? leftSeries.axisFormat(t) : t.toFixed(1) + '%'));
    });

    // Right ticks + zero baseline if inside right range
    if (bR.min <= 0 && bR.max >= 0) {
      const yZero = yR(0);
      svg.appendChild(U.svgEl('line', {
        x1: padL,
        y1: yZero,
        x2: W - padR,
        y2: yZero,
        stroke: rightSeries.color,
        'stroke-width': '1',
        'stroke-dasharray': '4,3',
        'stroke-opacity': '0.55'
      }));
    }
    bR.ticks.forEach(function (t) {
      const y = yR(t);
      svg.appendChild(U.svgEl('text', {
        x: W - padR + 8,
        y: y + 3.5,
        fill: rightSeries.color,
        'font-size': '10',
        'font-weight': '600',
        'text-anchor': 'start',
        class: 'mono'
      }, t.toFixed(1) + '%'));
    });

    // Left & right vertical axis titles
    svg.appendChild(U.svgEl('text', {
      x: 13,
      y: padT + plotH / 2,
      fill: leftSeries.color,
      'font-size': '10',
      'font-weight': '600',
      'text-anchor': 'middle',
      transform: 'rotate(-90 13 ' + (padT + plotH / 2) + ')'
    }, leftSeries.axisLabel));

    svg.appendChild(U.svgEl('text', {
      x: W - 12,
      y: padT + plotH / 2,
      fill: rightSeries.color,
      'font-size': '10',
      'font-weight': '600',
      'text-anchor': 'middle',
      transform: 'rotate(90 ' + (W - 12) + ' ' + (padT + plotH / 2) + ')'
    }, rightSeries.axisLabel));

    svg.appendChild(U.svgEl('line', {
      x1: padL,
      y1: padT + plotH,
      x2: W - padR,
      y2: padT + plotH,
      stroke: 'var(--ink)',
      'stroke-width': '1'
    }));
    drawYearTicks(svg, years, xScale, padT + plotH, true);

    function plotAxisSeries(s, yFn, breakYr) {
      const segs = splitSegmentsAtBreak(years, s.values, breakYr || null);
      segs.forEach(function (seg) {
        if (seg.length > 1) {
          const pathPts = seg.map(function (pt) {
            return { x: xScale(pt.idx), y: yFn(pt.value) };
          });
          svg.appendChild(U.svgEl('path', {
            d: buildPath(pathPts),
            fill: 'none',
            stroke: s.color,
            'stroke-width': '2.6',
            'stroke-dasharray': s.dash || null,
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round'
          }));
        }
        seg.forEach(function (pt) {
          const cx = xScale(pt.idx);
          const cy = yFn(pt.value);
          const dot = U.svgEl('circle', {
            cx: cx,
            cy: cy,
            r: '4.3',
            fill: s.color,
            stroke: 'var(--surface)',
            'stroke-width': '1.3'
          });
          U.bindTooltip(dot, function () {
            const yrTxt = pt.year === '2018-19' ? '2018-19*' : pt.year;
            return {
              title: s.label + ' · ' + yrTxt,
              rows: s.tooltipRows(pt)
            };
          });
          svg.appendChild(dot);
        });
      });
    }

    plotAxisSeries(leftSeries, yL, leftSeries.breakYear || null);
    plotAxisSeries(rightSeries, yR, rightSeries.breakYear || '2021-22');
  }

  function drawDistrictScatter(svg, points, options) {
    const W = 640;
    const H = 295;
    const padL = 56;
    const padR = 24;
    const padT = 22;
    const padB = 42;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const valid = points.filter(function (d) {
      return d.x !== null && d.y !== null && Number.isFinite(d.x) && Number.isFinite(d.y);
    });
    const bx = niceBounds(valid.map(function (d) { return d.x; }), true, 5);
    const by = niceBounds(valid.map(function (d) { return d.y; }), false, 2);

    const xScale = function (v) { return padL + ((v - bx.min) / (bx.max - bx.min)) * plotW; };
    const yScale = function (v) { return padT + plotH - ((v - by.min) / (by.max - by.min)) * plotH; };

    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);

    by.ticks.forEach(function (t) {
      const y = yScale(t);
      const isZero = Math.abs(t) < 1e-6;
      svg.appendChild(U.svgEl('line', {
        x1: padL, y1: y, x2: W - padR, y2: y,
        stroke: isZero ? 'var(--ink)' : 'var(--hairline)',
        'stroke-width': isZero ? '1.1' : '1',
        'stroke-dasharray': isZero ? '4,3' : '2,3',
        'stroke-opacity': isZero ? '0.6' : '1'
      }));
      svg.appendChild(U.svgEl('text', {
        x: padL - 8, y: y + 3.5, fill: 'var(--muted)', 'font-size': '10', 'text-anchor': 'end', class: 'mono'
      }, t.toFixed(1) + '%'));
    });

    bx.ticks.forEach(function (t) {
      const x = xScale(t);
      svg.appendChild(U.svgEl('line', {
        x1: x, y1: padT, x2: x, y2: padT + plotH,
        stroke: 'var(--hairline)', 'stroke-width': '1', 'stroke-dasharray': '2,3'
      }));
      svg.appendChild(U.svgEl('text', {
        x: x, y: padT + plotH + 17, fill: 'var(--muted)', 'font-size': '10', 'text-anchor': 'middle', class: 'mono'
      }, t.toFixed(0) + '%'));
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

    // Identify extreme districts + selected district for clean non-overlapping labels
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
            [options.xShortLabel || options.xLabel, d.x.toFixed(2) + '%'],
            ['Children lost between classes (%)', d.y.toFixed(2) + '%']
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

  /* ========================================================================
     SECTION 12 — Children lost between classes, 2018–25
     ======================================================================== */
  function renderSection12(store) {
    const T = store.trends;
    if (!T || !T.hasUdiseDistrict) {
      U.renderSectionError('trend12-stage', 'UDISE yearly dataset unavailable', store.errors.udiseDistrict || 'UDISE_District_Year_v2.csv failed to load.');
      return;
    }

    const selectEl = document.getElementById('trend12-district-select');
    const stageEl = document.getElementById('trend12-stage');
    const headlineEl = document.getElementById('trend12-headline');
    const notesEl = document.getElementById('trend12-chart-notes');
    const captionEl = document.getElementById('trend12-caption');
    const legendEl = document.getElementById('trend12-legend');
    const tableWrap = document.getElementById('trend12-table-wrap');

    populateDistrictSelect(selectEl, store);

    const years = T.lossYears;
    let activeStage = 'overall';

    function draw() {
      const distKey = selectEl ? selectEl.value : 'MAHARASHTRA';
      const distTitle = getDistrictTitle(store, distKey);
      const stMeta = STAGE_META[activeStage] || STAGE_META.overall;
      const distRows = distKey !== 'MAHARASHTRA' ? (T.udiseByDist[distKey] || {}) : null;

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

      // Dynamic plain-language headline
      const focusVals = distSeries || stateSeries;
      const firstVal = focusVals[0];
      const lastVal = focusVals[focusVals.length - 1];
      if (firstVal !== null && lastVal !== null) {
        const verb = lastVal < firstVal - 0.15 ? 'fell' : (lastVal > firstVal + 0.15 ? 'rose' : 'stayed nearly flat');
        const subj = distKey === 'MAHARASHTRA'
          ? 'Rural Maharashtra ' + stMeta.short.toLowerCase() + ' children lost between classes'
          : distTitle + ' rural ' + stMeta.short.toLowerCase() + ' children lost between classes';
        headlineEl.textContent = subj + ' ' + verb + ' from ' + firstVal.toFixed(1) + '% in 2018-19 to ' + lastVal.toFixed(1) + '% in 2024-25.';
      } else {
        headlineEl.textContent = 'Children lost between classes, 2018-19 to 2024-25.';
      }

      // Legend
      legendEl.innerHTML = '';
      if (distSeries) {
        legendEl.appendChild(U.htmlEl('span', '', '<span class="swatch" style="background:#5B4BE0"></span>' + distTitle));
        legendEl.appendChild(U.htmlEl('span', '', '<span class="swatch" style="background:#8A8899;border:1px dashed var(--ink)"></span>Maharashtra average'));
      } else {
        legendEl.appendChild(U.htmlEl('span', '', '<span class="swatch" style="background:#5B4BE0"></span>Maharashtra (34 rural districts pooled)'));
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
              [stMeta.label, pt.value.toFixed(2) + '%'],
              ['Panel schools', row ? U.formatIndianNumber(row.panelSchools) : '—'],
              ['Panel enrolment', row ? U.formatIndianNumber(row.panelEnrolment) : '—']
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
              [stMeta.label, pt.value.toFixed(2) + '%'],
              ['Panel schools', row ? U.formatIndianNumber(row.panelSchools) : '—'],
              ['Panel enrolment', row ? U.formatIndianNumber(row.panelEnrolment) : '—']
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
              [stMeta.label, pt.value.toFixed(2) + '%'],
              ['Panel schools', row ? U.formatIndianNumber(row.panelSchools) : '—'],
              ['Panel enrolment', row ? U.formatIndianNumber(row.panelEnrolment) : '—']
            ];
          }
        });
      }

      const hasNonPos = seriesList.some(function (s) {
        return s.values.some(function (v) { return v !== null && v <= 0; });
      });

      stageEl.innerHTML = '';
      const svg = U.svgEl('svg', { role: 'img', 'aria-label': 'Children lost between classes 2018-19 to 2024-25' });
      drawLineSeries(svg, years, seriesList, {
        yLabel: 'Children lost between classes (%)',
        mark2018: true,
        forceZero: false,
        minSpan: 3
      });
      stageEl.appendChild(svg);

      renderChartNotes(notesEl, hasNonPos, []);

      captionEl.textContent = 'FIG. 12 — ' + distTitle + ': ' + stMeta.label + ' children lost between classes (%), 2018-19 to 2024-25';

      // Data table
      const rows = years.map(function (yr) {
        const r = distRows ? distRows[yr] : T.udiseState[yr];
        const s = T.udiseState[yr];
        const isBreak = yr === '2021-22';
        return {
          yearLabel: yr === '2018-19' ? '2018-19*' : (isBreak ? '2021-22 (break)' : yr),
          schools: r ? r.panelSchools : 0,
          enrolment: r ? r.panelEnrolment : 0,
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
        { key: 'schools', label: 'Same-school panel', align: 'right', render: function (r) { return U.formatIndianNumber(r.schools); } },
        { key: 'enrolment', label: 'Panel enrolment', align: 'right', render: function (r) { return U.formatIndianNumber(r.enrolment); } },
        { key: 'primary', label: 'Primary %', align: 'right', render: function (r) { return r.primary === null ? '—' : r.primary.toFixed(2) + '%' + (r.isBreak ? ' (break)' : ''); } },
        { key: 'upper', label: 'Upper primary %', align: 'right', render: function (r) { return r.upper === null ? '—' : r.upper.toFixed(2) + '%' + (r.isBreak ? ' (break)' : ''); } },
        { key: 'secondary', label: 'Secondary %', align: 'right', render: function (r) { return r.secondary === null ? '—' : r.secondary.toFixed(2) + '%' + (r.isBreak ? ' (break)' : ''); } },
        { key: 'overall', label: (distRows ? distTitle + ' Overall %' : 'Overall %'), align: 'right', render: function (r) { return r.overall === null ? '—' : r.overall.toFixed(2) + '%' + (r.isBreak ? ' (break)' : ''); } }
      ];
      if (distRows) {
        cols.push({
          key: 'stateOverall',
          label: 'State Overall %',
          align: 'right',
          render: function (r) { return r.stateOverall === null ? '—' : r.stateOverall.toFixed(2) + '%' + (r.isBreak ? ' (break)' : ''); }
        });
      }
      U.renderTable(tableWrap, cols, rows);
    }

    U.initToggleGroup('trend12-stage-toggle', function (btn) {
      activeStage = btn.getAttribute('data-value') || 'overall';
      draw();
    });
    if (selectEl) selectEl.addEventListener('change', draw);
    draw();
  }

  /* ========================================================================
     SECTION 13 — Did SECC 2011 predict it? (Tiers + 34-District Slope)
     ======================================================================== */
  function renderSection13(store) {
    const T = store.trends;
    if (!T || !T.hasUdiseTier || !T.hasUdiseDistrict) {
      U.renderSectionError('trend13-lines-stage', 'UDISE tier dataset unavailable', store.errors.udiseTier || 'UDISE_Tier_Year_v2.csv failed to load.');
      return;
    }

    const selectEl = document.getElementById('trend13-district-select');
    const headlineEl = document.getElementById('trend13-headline');
    const lineStage = document.getElementById('trend13-lines-stage');
    const slopeStage = document.getElementById('trend13-slope-stage');
    const notesEl = document.getElementById('trend13-chart-notes');
    const captionA = document.getElementById('trend13a-caption');
    const captionB = document.getElementById('trend13b-caption');
    const tableWrap = document.getElementById('trend13-table-wrap');

    populateDistrictSelect(selectEl, store);
    const years = T.lossYears;

    // Precompute non-break pooled averages for High / Medium / Low tiers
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
    const rankRho = U.spearmanRho(
      T.districtSummaries.map(function (d) { return d.seccRiskRate; }),
      T.districtSummaries.map(function (d) { return d.avgLoss6; })
    );

    captionA.textContent = 'FIG. 13A — Yearly children lost between classes (%) by SECC vulnerability tier (2018–25)';
    captionB.textContent = 'FIG. 13B — 34 districts ranked by SECC 2011 risk vs average UDISE children lost (excl. 2021-22 break; Spearman ρ = ' + rankRho.toFixed(3) + ')';

    // Draw Tier Line Chart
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
        labelDy: 16
      }
    ].map(function (s) {
      s.tooltipRows = function (_, pt) {
        const tierKey = s.label.split(' ')[0];
        const r = T.udiseTiers[tierKey][pt.year];
        return [
          ['Children lost between classes', pt.value.toFixed(2) + '%'],
          ['Panel schools', r ? U.formatIndianNumber(r.panelSchools) : '—'],
          ['Panel enrolment', r ? U.formatIndianNumber(r.panelEnrolment) : '—']
        ];
      };
      return s;
    });

    lineStage.innerHTML = '';
    const lineSvg = U.svgEl('svg', { role: 'img', 'aria-label': 'Children lost between classes by SECC vulnerability tier' });
    drawLineSeries(lineSvg, years, seriesList, {
      W: 640,
      H: 295,
      yLabel: 'Children lost between classes (%)',
      mark2018: true,
      forceZero: false,
      minSpan: 6
    });
    lineStage.appendChild(lineSvg);

    const hasNonPos = seriesList.some(function (s) {
      return s.values.some(function (v) { return v !== null && v <= 0; });
    });
    renderChartNotes(notesEl, hasNonPos, [
      'SECC 2011 38.18% = cumulative Class 1–10 dropout across years; UDISE = annual transition %'
    ]);

    function drawSlopeAndHeadline() {
      const selDist = selectEl ? selectEl.value : 'MAHARASHTRA';
      const selObj = T.districtSummaries.find(function (d) { return d.district === selDist; });

      if (selObj) {
        headlineEl.textContent =
          'High-vulnerability GPs lose ' + highAvg.toFixed(1) + '% of children a year vs ' + lowAvg.toFixed(1) +
          '% in Low; ' + selObj.districtTitle + ' ranks #' + selObj.seccRank + ' on SECC risk and #' + selObj.udiseRank + ' on UDISE loss.';
      } else {
        headlineEl.textContent =
          'GPs SECC flagged as High vulnerability still lose ' + highAvg.toFixed(1) +
          '% of children a year on average, vs ' + lowAvg.toFixed(1) + '% in Low.';
      }

      // Slope chart (34 districts)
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

      const hasSelection = Boolean(selObj);
      const sorted = T.districtSummaries.slice().sort(function (a, b) {
        const aSel = a.district === selDist ? 1 : 0;
        const bSel = b.district === selDist ? 1 : 0;
        return aSel - bSel;
      });

      const showLabels = new Set();
      T.districtSummaries.forEach(function (d) {
        if (d.seccRank <= 6 || d.seccRank >= 30 || d.udiseRank <= 6 || d.udiseRank >= 30 || d.district === selDist) {
          showLabels.add(d.district);
        }
      });

      const leftYUsed = [];
      const rightYUsed = [];

      sorted.forEach(function (d) {
        const y1 = yRank(d.seccRank);
        const y2 = yRank(d.udiseRank);
        const isSel = d.district === selDist;
        const regColor = U.REGION_COLORS[d.region] || '#5B4BE0';

        const line = U.svgEl('line', {
          x1: xLeft,
          y1: y1,
          x2: xRight,
          y2: y2,
          stroke: isSel ? '#5B4BE0' : regColor,
          'stroke-width': isSel ? '3' : '1.4',
          'stroke-opacity': hasSelection ? (isSel ? '1' : '0.28') : '0.68'
        });
        U.bindTooltip(line, function () {
          return {
            title: d.districtTitle + ' (' + d.region + ')',
            rows: [
              ['SECC 2011 risk rank', '#' + d.seccRank + ' (' + d.seccRiskRate.toFixed(1) + '%)'],
              ['UDISE avg loss rank', '#' + d.udiseRank + ' (' + d.avgLoss6.toFixed(2) + '%)'],
              ['Rank change', (d.seccRank - d.udiseRank > 0 ? '+' : '') + (d.seccRank - d.udiseRank)]
            ]
          };
        });
        svg.appendChild(line);

        [
          { x: xLeft, y: y1 },
          { x: xRight, y: y2 }
        ].forEach(function (pt) {
          const dot = U.svgEl('circle', {
            cx: pt.x,
            cy: pt.y,
            r: isSel ? '4.2' : '2.7',
            fill: isSel ? '#5B4BE0' : regColor,
            'fill-opacity': hasSelection ? (isSel ? '1' : '0.45') : '0.9'
          });
          svg.appendChild(dot);
        });

        const allowLeft = isSel || (showLabels.has(d.district) && leftYUsed.every(function (yy) { return Math.abs(yy - y1) >= 12; }));
        if (allowLeft) {
          leftYUsed.push(y1);
          svg.appendChild(U.svgEl('text', {
            x: xLeft - 8,
            y: y1 + 3.5,
            fill: isSel ? '#5B4BE0' : 'var(--muted)',
            'font-size': isSel ? '10.5' : '9',
            'font-weight': isSel ? '700' : '500',
            'text-anchor': 'end'
          }, '#' + d.seccRank + ' ' + d.districtTitle));
        }

        const allowRight = isSel || (showLabels.has(d.district) && rightYUsed.every(function (yy) { return Math.abs(yy - y2) >= 12; }));
        if (allowRight) {
          rightYUsed.push(y2);
          svg.appendChild(U.svgEl('text', {
            x: xRight + 8,
            y: y2 + 3.5,
            fill: isSel ? '#5B4BE0' : 'var(--muted)',
            'font-size': isSel ? '10.5' : '9',
            'font-weight': isSel ? '700' : '500',
            'text-anchor': 'start'
          }, '#' + d.udiseRank + ' ' + d.districtTitle));
        }
      });

      slopeStage.appendChild(svg);

      // Build dual table inside tableWrap
      tableWrap.innerHTML = '';
      const tierBlock = U.htmlEl('div', '');
      tierBlock.appendChild(U.htmlEl('h4', 'table-subhead', 'Yearly children lost between classes (%) by SECC tier (pooled)'));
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
        { key: 'high', label: 'High vulnerability %', align: 'right', render: function (r) { return r.high === null ? '—' : r.high.toFixed(2) + '%' + (r.isBreak ? ' (break)' : ''); } },
        { key: 'med', label: 'Medium %', align: 'right', render: function (r) { return r.med === null ? '—' : r.med.toFixed(2) + '%' + (r.isBreak ? ' (break)' : ''); } },
        { key: 'low', label: 'Low %', align: 'right', render: function (r) { return r.low === null ? '—' : r.low.toFixed(2) + '%' + (r.isBreak ? ' (break)' : ''); } },
        { key: 'gap', label: 'High – Low gap (pp)', align: 'right', render: function (r) { return r.gap === null ? '—' : (r.gap >= 0 ? '+' : '') + r.gap.toFixed(2); } }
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
        { key: 'avgLoss6', label: 'UDISE avg lost %', align: 'right', render: function (r) { return r.avgLoss6 !== null ? r.avgLoss6.toFixed(2) + '%' : '—'; } },
        { key: 'udiseRank', label: 'UDISE rank', align: 'right', render: function (r) { return '#' + r.udiseRank; } }
      ], T.districtSummaries.slice().sort(function (a, b) { return a.seccRank - b.seccRank; }));
      rankBlock.appendChild(rankDiv);
      tableWrap.appendChild(rankBlock);
    }

    if (selectEl) selectEl.addEventListener('change', drawSlopeAndHeadline);
    drawSlopeAndHeadline();
  }

  /* ========================================================================
     SECTION 14 — Enrolment vs children lost between classes
     ======================================================================== */
  function renderSection14(store) {
    const T = store.trends;
    if (!T || !T.hasUdiseDistrict) {
      U.renderSectionError('trend14-stage', 'UDISE enrolment dataset unavailable', store.errors.udiseDistrict || 'UDISE_District_Year_v2.csv failed to load.');
      return;
    }

    const selectEl = document.getElementById('trend14-district-select');
    const headlineEl = document.getElementById('trend14-headline');
    const legendEl = document.getElementById('trend14-legend');
    const stageEl = document.getElementById('trend14-stage');
    const notesEl = document.getElementById('trend14-chart-notes');
    const captionEl = document.getElementById('trend14-caption');
    const tableWrap = document.getElementById('trend14-table-wrap');

    populateDistrictSelect(selectEl, store);
    const years = T.allYears; // 2018-19 .. 2025-26

    function draw() {
      const distKey = selectEl ? selectEl.value : 'MAHARASHTRA';
      const distTitle = getDistrictTitle(store, distKey);
      const srcMap = distKey === 'MAHARASHTRA' ? T.udiseState : (T.udiseByDist[distKey] || {});
      const baseEnrol = srcMap['2018-19'] ? srcMap['2018-19'].enrolment : 0;

      const idxVals = years.map(function (yr) {
        const r = srcMap[yr];
        return r && baseEnrol > 0 ? (r.enrolment / baseEnrol) * 100 : null;
      });
      const lossVals = years.map(function (yr) {
        const r = srcMap[yr];
        return r && !r.dataBreak ? r.overall : null;
      });

      const lastIdx = idxVals[idxVals.length - 1];
      const lastLoss = lossVals[years.indexOf('2024-25')];
      if (lastIdx !== null && lastLoss !== null) {
        const delta = lastIdx - 100;
        const dir = delta <= 0 ? 'dropped ' + Math.abs(delta).toFixed(1) + '%' : 'grew ' + delta.toFixed(1) + '%';
        headlineEl.textContent =
          (distKey === 'MAHARASHTRA' ? 'Rural enrolment across Maharashtra ' : distTitle + ' rural enrolment ') +
          dir + ' from 2018-19 to 2025-26, while children lost stood at ' + lastLoss.toFixed(1) + '% in 2024-25.';
      } else {
        headlineEl.textContent = 'Rural school enrolment vs children lost between classes.';
      }

      legendEl.innerHTML = '';
      legendEl.appendChild(U.htmlEl('span', '', '<span class="swatch" style="background:#5B4BE0"></span>Rural enrolment index (2018-19 = 100, left axis)'));
      legendEl.appendChild(U.htmlEl('span', '', '<span class="swatch" style="background:#D64545"></span>Children lost between classes % (right axis)'));

      stageEl.innerHTML = '';
      const svg = U.svgEl('svg', { role: 'img', 'aria-label': 'Rural enrolment index vs children lost between classes' });
      drawDualAxisChart(
        svg,
        years,
        {
          label: distTitle + ' enrolment index',
          axisLabel: 'Enrolment index (2018-19 = 100)',
          color: '#5B4BE0',
          values: idxVals,
          forceZero: false,
          minSpan: 12,
          axisFormat: function (v) { return v.toFixed(0); },
          tooltipRows: function (pt) {
            const r = srcMap[pt.year];
            return [
              ['Enrolment index', pt.value.toFixed(1) + ' (2018-19 = 100)'],
              ['Rural enrolment (Classes 1–10)', r ? U.formatIndianNumber(r.enrolment) : '—']
            ];
          }
        },
        {
          label: distTitle + ' children lost %',
          axisLabel: 'Children lost between classes (%)',
          color: '#D64545',
          values: lossVals,
          breakYear: '2021-22',
          forceZero: false,
          minSpan: 3,
          tooltipRows: function (pt) {
            const r = srcMap[pt.year];
            return [
              ['Children lost between classes', pt.value.toFixed(2) + '%'],
              ['Panel enrolment', r ? U.formatIndianNumber(r.panelEnrolment) : '—']
            ];
          }
        },
        {}
      );
      stageEl.appendChild(svg);

      const hasNonPos = lossVals.some(function (v) { return v !== null && v <= 0; });
      renderChartNotes(notesEl, hasNonPos, [
        '2022-23 enrolment also reflects SDMS duplicate cleanup'
      ]);

      captionEl.textContent = 'FIG. 14 — ' + distTitle + ': Rural enrolment index (2018-19 = 100) vs children lost between classes (%)';

      const rows = years.map(function (yr, i) {
        const r = srcMap[yr];
        const isBrk = yr === '2021-22';
        return {
          yearLabel: yr === '2018-19' ? '2018-19*' : (isBrk ? '2021-22 (break)' : yr),
          enrolment: r ? r.enrolment : null,
          index: idxVals[i],
          loss: r ? r.overall : null,
          isBreak: isBrk
        };
      });

      U.renderTable(tableWrap, [
        { key: 'yearLabel', label: 'Year' },
        { key: 'enrolment', label: 'Rural enrolment (1–10)', align: 'right', render: function (r) { return r.enrolment !== null ? U.formatIndianNumber(r.enrolment) : '—'; } },
        { key: 'index', label: 'Index (2018-19 = 100)', align: 'right', render: function (r) { return r.index !== null ? r.index.toFixed(1) : '—'; } },
        { key: 'loss', label: 'Children lost between classes (%)', align: 'right', render: function (r) { return r.loss !== null ? r.loss.toFixed(2) + '%' + (r.isBreak ? ' (break)' : '') : '—'; } }
      ], rows);
    }

    if (selectEl) selectEl.addEventListener('change', draw);
    draw();
  }

  /* ========================================================================
     SECTION 15 — MGNREGA work vs children lost between classes
     ======================================================================== */
  function renderSection15(store) {
    const T = store.trends;
    if (!T || !T.hasMgnregaYear || !T.hasUdiseDistrict) {
      U.renderSectionError('trend15-line-stage', 'MGNREGA yearly dataset unavailable', store.errors.mgnregaYear || 'MGNREGA_District_Year.csv failed to load.');
      return;
    }

    const selectEl = document.getElementById('trend15-district-select');
    const headlineEl = document.getElementById('trend15-headline');
    const legendEl = document.getElementById('trend15-legend');
    const lineStage = document.getElementById('trend15-line-stage');
    const notesEl = document.getElementById('trend15-chart-notes');
    const scatterStage = document.getElementById('trend15-scatter-stage');
    const captionA = document.getElementById('trend15a-caption');
    const captionB = document.getElementById('trend15b-caption');
    const tableWrap = document.getElementById('trend15-table-wrap');

    populateDistrictSelect(selectEl, store);
    const years = T.mgnregaYears;

    const scatterPts = T.districtSummaries.map(function (d) {
      return {
        district: d.district,
        districtTitle: d.districtTitle,
        region: d.region,
        x: d.avgMgnregaWork4,
        y: d.avgLoss4
      };
    });
    const validScatter = scatterPts.filter(function (d) { return d.x !== null && d.y !== null; });
    const rho = U.spearmanRho(
      validScatter.map(function (d) { return d.x; }),
      validScatter.map(function (d) { return d.y; })
    );

    captionB.textContent = 'FIG. 15B — 34 districts: average % of households (2011 count) given work vs children lost % (2018–23, excl. 2021-22 break; Spearman ρ = ' + (rho >= 0 ? '+' : '') + rho.toFixed(3) + ')';

    function draw() {
      const distKey = selectEl ? selectEl.value : 'MAHARASHTRA';
      const distTitle = getDistrictTitle(store, distKey);
      const uMap = distKey === 'MAHARASHTRA' ? T.udiseState : (T.udiseByDist[distKey] || {});
      const mMap = distKey === 'MAHARASHTRA' ? T.mgnregaState : (T.mgnregaByDist[distKey] || {});

      const workVals = years.map(function (yr) {
        return mMap[yr] ? mMap[yr].pctWork : null;
      });
      const lossVals = years.map(function (yr) {
        const r = uMap[yr];
        return r && !r.dataBreak ? r.overall : null;
      });

      const firstW = workVals[0];
      const lastW = workVals[workVals.length - 1];
      if (firstW !== null && lastW !== null) {
        const dir = lastW >= firstW ? 'rose' : 'fell';
        headlineEl.textContent =
          (distKey === 'MAHARASHTRA' ? 'Across rural Maharashtra, households given MGNREGA work ' : 'In ' + distTitle + ', households given MGNREGA work ') +
          dir + ' from ' + firstW.toFixed(1) + '% in 2018-19 to ' + lastW.toFixed(1) + '% in 2024-25.';
      }

      legendEl.innerHTML = '';
      legendEl.appendChild(U.htmlEl('span', '', '<span class="swatch" style="background:#0891B2"></span>% of households (2011 count) given work (left axis)'));
      legendEl.appendChild(U.htmlEl('span', '', '<span class="swatch" style="background:#D64545"></span>Children lost between classes % (right axis)'));

      lineStage.innerHTML = '';
      const lineSvg = U.svgEl('svg', { role: 'img', 'aria-label': 'MGNREGA work share vs children lost between classes' });
      drawDualAxisChart(
        lineSvg,
        years,
        {
          label: distTitle + ' MGNREGA work %',
          axisLabel: '% of households (2011 count) given work',
          color: '#0891B2',
          values: workVals,
          forceZero: true,
          minSpan: 6,
          tooltipRows: function (pt) {
            const r = mMap[pt.year];
            return [
              ['% HH given work', pt.value.toFixed(2) + '%'],
              ['Households given work', r ? U.formatIndianNumber(r.workHh) : '—'],
              ['Workdays / SECC HH', r && r.pdPerHh !== null ? r.pdPerHh.toFixed(1) : '—']
            ];
          }
        },
        {
          label: distTitle + ' children lost %',
          axisLabel: 'Children lost between classes (%)',
          color: '#D64545',
          values: lossVals,
          breakYear: '2021-22',
          forceZero: false,
          minSpan: 3,
          tooltipRows: function (pt) {
            const r = uMap[pt.year];
            return [
              ['Children lost between classes', pt.value.toFixed(2) + '%'],
              ['Panel enrolment', r ? U.formatIndianNumber(r.panelEnrolment) : '—']
            ];
          }
        },
        {}
      );
      lineStage.appendChild(lineSvg);

      const hasNonPos = lossVals.some(function (v) { return v !== null && v <= 0; }) ||
        validScatter.some(function (d) { return d.y <= 0; });
      renderChartNotes(notesEl, hasNonPos, []);

      captionA.textContent = 'FIG. 15A — ' + distTitle + ': % of households (2011 count) given work vs children lost between classes (%), 2018-19 to 2024-25';

      // Scatter plot
      scatterStage.innerHTML = '';
      const scSvg = U.svgEl('svg', { role: 'img', 'aria-label': '34 districts MGNREGA work vs children lost scatter' });
      drawDistrictScatter(scSvg, validScatter, {
        xLabel: '% of households (2011 count) given work — avg 2018–23 (excl. 2021-22)',
        xShortLabel: 'Avg % HH given work (excl. 2021-22)',
        yLabel: 'Avg children lost (%)',
        selectedDistrict: distKey
      });
      scatterStage.appendChild(scSvg);

      // Tables
      tableWrap.innerHTML = '';
      const yrDivWrap = U.htmlEl('div', '');
      yrDivWrap.appendChild(U.htmlEl('h4', 'table-subhead', distTitle + ': Yearly MGNREGA work vs children lost (2018-19 to 2024-25)'));
      const yrDiv = U.htmlEl('div', '');
      const yrRows = years.map(function (yr) {
        const m = mMap[yr];
        const u = uMap[yr];
        const isBrk = yr === '2021-22';
        return {
          yearLabel: yr === '2018-19' ? '2018-19*' : (isBrk ? '2021-22 (break)' : yr),
          workHh: m ? m.workHh : null,
          pctWork: m ? m.pctWork : null,
          pdPerHh: m ? m.pdPerHh : null,
          loss: u ? u.overall : null,
          isBreak: isBrk
        };
      });
      U.renderTable(yrDiv, [
        { key: 'yearLabel', label: 'Year' },
        { key: 'workHh', label: 'Households given work', align: 'right', render: function (r) { return r.workHh !== null ? U.formatIndianNumber(r.workHh) : '—'; } },
        { key: 'pctWork', label: '% of HH (2011 count) given work', align: 'right', render: function (r) { return r.pctWork !== null ? r.pctWork.toFixed(2) + '%' : '—'; } },
        { key: 'pdPerHh', label: 'Persondays / HH', align: 'right', render: function (r) { return r.pdPerHh !== null ? r.pdPerHh.toFixed(1) : '—'; } },
        { key: 'loss', label: 'Children lost between classes (%)', align: 'right', render: function (r) { return r.loss !== null ? r.loss.toFixed(2) + '%' + (r.isBreak ? ' (break)' : '') : '—'; } }
      ], yrRows);
      yrDivWrap.appendChild(yrDiv);
      tableWrap.appendChild(yrDivWrap);

      const distWrap = U.htmlEl('div', '');
      distWrap.style.marginTop = '18px';
      distWrap.appendChild(U.htmlEl('h4', 'table-subhead', '34 districts: 2018–23 averages (excluding 2021-22 break)'));
      const distDiv = U.htmlEl('div', '');
      U.renderTable(distDiv, [
        { key: 'districtTitle', label: 'District' },
        { key: 'region', label: 'Region' },
        { key: 'x', label: 'Avg % HH given work', align: 'right', render: function (r) { return r.x.toFixed(2) + '%'; } },
        { key: 'y', label: 'Avg children lost (%)', align: 'right', render: function (r) { return r.y.toFixed(2) + '%'; } }
      ], validScatter.slice().sort(function (a, b) { return b.x - a.x; }));
      distWrap.appendChild(distDiv);
      tableWrap.appendChild(distWrap);
    }

    if (selectEl) selectEl.addEventListener('change', draw);
    draw();
  }

  /* ========================================================================
     SECTION 16 — Crops vs children lost between classes
     ======================================================================== */
  function renderSection16(store) {
    const T = store.trends;
    if (!T || !T.hasCropsYear || !T.hasUdiseDistrict) {
      U.renderSectionError('trend16-line-stage', 'Crops yearly dataset unavailable', store.errors.cropsYear || 'Crops_District_Year.csv failed to load.');
      return;
    }

    const selectEl = document.getElementById('trend16-district-select');
    const cropSelect = document.getElementById('trend16-crop-select');
    const headlineEl = document.getElementById('trend16-headline');
    const legendEl = document.getElementById('trend16-legend');
    const lineStage = document.getElementById('trend16-line-stage');
    const notesEl = document.getElementById('trend16-chart-notes');
    const scatterStage = document.getElementById('trend16-scatter-stage');
    const captionA = document.getElementById('trend16a-caption');
    const captionB = document.getElementById('trend16b-caption');
    const tableWrap = document.getElementById('trend16-table-wrap');

    populateDistrictSelect(selectEl, store);
    const years = T.cropsYears; // 2018-19 .. 2022-23

    function draw() {
      const distKey = selectEl ? selectEl.value : 'MAHARASHTRA';
      const distTitle = getDistrictTitle(store, distKey);
      const cropKey = cropSelect ? cropSelect.value : 'pct_cotton';
      const cropMeta = CROP_META.find(function (c) { return c.key === cropKey; }) || CROP_META[0];

      const uMap = distKey === 'MAHARASHTRA' ? T.udiseState : (T.udiseByDist[distKey] || {});
      const cMap = distKey === 'MAHARASHTRA' ? T.cropsState : (T.cropsByDist[distKey] || {});

      const cropVals = years.map(function (yr) {
        return cMap[yr] ? cMap[yr][cropMeta.key] : null;
      });
      const lossVals = years.map(function (yr) {
        const r = uMap[yr];
        return r && !r.dataBreak ? r.overall : null;
      });

      const scatterPts = T.districtSummaries.map(function (d) {
        return {
          district: d.district,
          districtTitle: d.districtTitle,
          region: d.region,
          x: d.avgCrops4 ? d.avgCrops4[cropMeta.key] : null,
          y: d.avgLoss4
        };
      }).filter(function (d) { return d.x !== null && d.y !== null; });

      const rho = U.spearmanRho(
        scatterPts.map(function (d) { return d.x; }),
        scatterPts.map(function (d) { return d.y; })
      );

      // Plain-language headline without ρ
      const firstC = cropVals[0];
      const lastC = cropVals[cropVals.length - 1];
      if (firstC !== null && lastC !== null) {
        const diff = lastC - firstC;
        const moveTxt = Math.abs(diff) < 0.3
          ? 'held steady near ' + lastC.toFixed(1) + '%'
          : (diff > 0 ? 'rose from ' + firstC.toFixed(1) + '% to ' + lastC.toFixed(1) + '%' : 'fell from ' + firstC.toFixed(1) + '% to ' + lastC.toFixed(1) + '%');
        headlineEl.textContent =
          cropMeta.label + ' share of ' + distTitle + ' farmland ' + moveTxt + ' between 2018-19 and 2022-23.';
      }

      legendEl.innerHTML = '';
      legendEl.appendChild(U.htmlEl('span', '', '<span class="swatch" style="background:' + cropMeta.color + '"></span>% area ' + cropMeta.label + ' (left axis)'));
      legendEl.appendChild(U.htmlEl('span', '', '<span class="swatch" style="background:#D64545"></span>Children lost between classes % (right axis)'));

      lineStage.innerHTML = '';
      const lineSvg = U.svgEl('svg', { role: 'img', 'aria-label': cropMeta.label + ' area share vs children lost between classes' });
      drawDualAxisChart(
        lineSvg,
        years,
        {
          label: distTitle + ' ' + cropMeta.label + ' %',
          axisLabel: '% crop area (' + cropMeta.label + ')',
          color: cropMeta.color,
          values: cropVals,
          forceZero: true,
          minSpan: 5,
          tooltipRows: function (pt) {
            const r = cMap[pt.year];
            return [
              ['% area ' + cropMeta.label, pt.value.toFixed(2) + '%'],
              ['Total cropped area (ha)', r ? U.formatIndianNumber(Math.round(r.totalArea)) : '—']
            ];
          }
        },
        {
          label: distTitle + ' children lost %',
          axisLabel: 'Children lost between classes (%)',
          color: '#D64545',
          values: lossVals,
          breakYear: '2021-22',
          forceZero: false,
          minSpan: 3,
          tooltipRows: function (pt) {
            const r = uMap[pt.year];
            return [
              ['Children lost between classes', pt.value.toFixed(2) + '%'],
              ['Panel enrolment', r ? U.formatIndianNumber(r.panelEnrolment) : '—']
            ];
          }
        },
        {}
      );
      lineStage.appendChild(lineSvg);

      const hasNonPos = lossVals.some(function (v) { return v !== null && v <= 0; }) ||
        scatterPts.some(function (d) { return d.y <= 0; });
      renderChartNotes(notesEl, hasNonPos, []);

      captionA.textContent = 'FIG. 16A — ' + distTitle + ': % area ' + cropMeta.label + ' vs children lost between classes (%), 2018-19 to 2022-23';
      captionB.textContent = 'FIG. 16B — 34 districts: average % area ' + cropMeta.label + ' vs children lost % (2018–23, excl. 2021-22 break; Spearman ρ = ' + (rho >= 0 ? '+' : '') + rho.toFixed(3) + ')';

      scatterStage.innerHTML = '';
      const scSvg = U.svgEl('svg', { role: 'img', 'aria-label': '34 districts crop share vs children lost scatter' });
      drawDistrictScatter(scSvg, scatterPts, {
        xLabel: '% crop area ' + cropMeta.label + ' — avg 2018–23 (excl. 2021-22)',
        xShortLabel: 'Avg % area ' + cropMeta.label + ' (excl. 2021-22)',
        yLabel: 'Avg children lost (%)',
        selectedDistrict: distKey
      });
      scatterStage.appendChild(scSvg);

      tableWrap.innerHTML = '';
      const yrDivWrap = U.htmlEl('div', '');
      yrDivWrap.appendChild(U.htmlEl('h4', 'table-subhead', distTitle + ': Yearly crop mix vs children lost (2018-19 to 2022-23)'));
      const yrDiv = U.htmlEl('div', '');
      const yrRows = years.map(function (yr) {
        const c = cMap[yr];
        const u = uMap[yr];
        const isBrk = yr === '2021-22';
        return {
          yearLabel: yr === '2018-19' ? '2018-19*' : (isBrk ? '2021-22 (break)' : yr),
          totalArea: c ? c.totalArea : null,
          cropPct: c ? c[cropMeta.key] : null,
          loss: u ? u.overall : null,
          isBreak: isBrk
        };
      });
      U.renderTable(yrDiv, [
        { key: 'yearLabel', label: 'Year' },
        { key: 'totalArea', label: 'Total crop area (ha)', align: 'right', render: function (r) { return r.totalArea !== null ? U.formatIndianNumber(Math.round(r.totalArea)) : '—'; } },
        { key: 'cropPct', label: '% area ' + cropMeta.label, align: 'right', render: function (r) { return r.cropPct !== null ? r.cropPct.toFixed(2) + '%' : '—'; } },
        { key: 'loss', label: 'Children lost between classes (%)', align: 'right', render: function (r) { return r.loss !== null ? r.loss.toFixed(2) + '%' + (r.isBreak ? ' (break)' : '') : '—'; } }
      ], yrRows);
      yrDivWrap.appendChild(yrDiv);
      tableWrap.appendChild(yrDivWrap);

      const distWrap = U.htmlEl('div', '');
      distWrap.style.marginTop = '18px';
      distWrap.appendChild(U.htmlEl('h4', 'table-subhead', '34 districts: 2018–23 averages (excluding 2021-22 break)'));
      const distDiv = U.htmlEl('div', '');
      U.renderTable(distDiv, [
        { key: 'districtTitle', label: 'District' },
        { key: 'region', label: 'Region' },
        { key: 'x', label: 'Avg % area ' + cropMeta.label, align: 'right', render: function (r) { return r.x.toFixed(2) + '%'; } },
        { key: 'y', label: 'Avg children lost (%)', align: 'right', render: function (r) { return r.y.toFixed(2) + '%'; } }
      ], scatterPts.slice().sort(function (a, b) { return b.x - a.x; }));
      distWrap.appendChild(distDiv);
      tableWrap.appendChild(distWrap);
    }

    if (selectEl) selectEl.addEventListener('change', draw);
    if (cropSelect) cropSelect.addEventListener('change', draw);
    draw();
  }

  function renderTrendsSections(store) {
    renderSection12(store);
    renderSection13(store);
    renderSection14(store);
    renderSection15(store);
    renderSection16(store);
  }

  global.FolioTrends = {
    render: renderTrendsSections
  };
})(window);
