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

  function formatRhoCaption(rho) {
    return 'ρ = ' + rho.toFixed(2) + ' (' + formatRhoLinkLabel(rho) + '; 0 = none, 1 = perfect)';
  }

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

  function niceBounds(values, options) {
    const opts = options || {};
    const valid = values.filter(function (v) { return v !== null && v !== undefined && Number.isFinite(v); });
    if (!valid.length) return { min: -1, max: 5, ticks: [-1, 0, 1, 2, 3, 4, 5] };

    let lo = Math.min.apply(null, valid);
    let hi = Math.max.apply(null, valid);

    if (opts.includeZeroHeadroom) {
      // Guarantee space below 0 so the dashed zero line and its below-zero label stay visible above the x-axis
      lo = Math.min(lo, -0.45);
      hi = Math.max(hi, 0.8);
    } else if (opts.forceZero) {
      if (lo > 0) lo = 0;
      if (hi < 0) hi = 0;
    }

    const minSpan = opts.minSpan || 2;
    if (hi - lo < minSpan) {
      const mid = (hi + lo) / 2;
      lo = mid - minSpan / 2;
      hi = mid + minSpan / 2;
      if (opts.includeZeroHeadroom) lo = Math.min(lo, -0.45);
      if (opts.forceZero && lo > 0 && !opts.includeZeroHeadroom) lo = 0;
    }

    const span = hi - lo;
    const targetTicks = opts.tickCount || 4;
    const rawStep = span / targetTicks;
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const norm = rawStep / mag;
    let step = mag;
    if (norm > 5) step = 10 * mag;
    else if (norm > 2.5) step = 5 * mag;
    else if (norm > 1.5) step = 2 * mag;

    let niceMin = Math.floor((lo - span * 0.06) / step) * step;
    if (opts.includeZeroHeadroom && niceMin >= 0) niceMin = -step;
    if (opts.forceZero && !opts.includeZeroHeadroom && lo >= 0 && niceMin < 0) niceMin = 0;

    let niceMax = Math.ceil((hi + span * 0.08) / step) * step;
    if (niceMax <= niceMin) niceMax = niceMin + step;

    const ticks = [];
    for (let v = niceMin; v <= niceMax + step * 0.01; v += step) {
      ticks.push(Math.round(v * 1000) / 1000);
    }
    return { min: niceMin, max: niceMax, ticks: ticks };
  }

  /**
   * Splits values into continuous line segments:
   * - skips null/undefined/breakYear points (true gap at breakYear)
   * - also breaks path connectivity AFTER breakAfterYear without hiding its point (used for Enrolment 2021-22 -> 2022-23)
   */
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
      if (o.showCovidLabel !== false) {
        svg.appendChild(U.svgEl('text', {
          x: (x0 + x1) / 2,
          y: yTop + 12,
          fill: '#5B4BE0',
          'font-size': '9.5',
          'font-weight': '600',
          'text-anchor': 'middle'
        }, 'COVID school closures'));
      }
    }

    if (idx21 !== -1) {
      const bx = o.breakBetween && idx22 !== -1
        ? (xScale(idx21) + xScale(idx22)) / 2
        : xScale(idx21);
      svg.appendChild(U.svgEl('line', {
        x1: bx,
        y1: yTop + (o.showCovidLabel !== false ? 17 : 2),
        x2: bx,
        y2: yTop + height,
        stroke: '#D64545',
        'stroke-width': '1.2',
        'stroke-dasharray': '4,3',
        'stroke-opacity': '0.68'
      }));
      if (o.showBreakLabel !== false) {
        svg.appendChild(U.svgEl('text', {
          x: bx,
          y: yTop + (o.showCovidLabel !== false ? 27 : 12),
          fill: '#D64545',
          'font-size': '8.8',
          'font-weight': '600',
          'text-anchor': 'middle',
          class: 'mono'
        }, o.breakLabel || 'data break'));
      }
    }
  }

  function drawZeroLine(svg, padL, W, padR, yTop, plotH, yScale, zeroRange) {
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
    }, 'below 0 = more children joined than left'));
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
        fill: yr === '2021-22' ? '#D64545' : 'var(--muted)',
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
    const padL = options.padL || 56;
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
      forceZero: options.forceZero !== false,
      minSpan: options.minSpan || 3
    });

    const xScale = function (i) {
      return years.length > 1 ? padL + (i / (years.length - 1)) * plotW : padL + plotW / 2;
    };
    const yScale = function (v) {
      return padT + plotH - ((v - b.min) / (b.max - b.min)) * plotH;
    };

    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);

    drawCovidAndBreakBand(svg, years, xScale, plotW, padL, padT, plotH, {
      showCovidLabel: true,
      showBreakLabel: true,
      breakLabel: '2021-22 break'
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
                [options.yLabel || 'Value', pt.value.toFixed(2) + '%']
              ]
            };
          });
          svg.appendChild(dot);

          if (s.labelPoints) {
            const showEdge = pt.idx === 0 || pt.idx === years.length - 1 || pt.idx === seg[seg.length - 1].idx;
            if (showEdge || s.labelAll) {
              const txtY = Math.max(padT + 11, Math.min(padT + plotH - 4, cy + (s.labelDy || -9)));
              svg.appendChild(U.svgEl('text', {
                x: cx,
                y: txtY,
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

  /**
   * Renders 2 small vertically stacked charts sharing one exact year x-axis:
   * - Top: metric (enrolment index, MGNREGA work %, or crop area %)
   * - Bottom: Children lost between classes (%) with dashed zero line
   */
  function drawStackedYearCharts(svg, years, topSpec, bottomSpec) {
    const W = 640;
    const H = 392;
    const padL = 56;
    const padR = 24;
    const plotW = W - padL - padR;

    const topHeadY = 13;
    const topT = 22;
    const topH = 128;
    const topB = topT + topH;

    const botHeadY = 174;
    const botT = 184;
    const botH = 160;
    const botB = botT + botH;

    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);

    const xScale = function (i) {
      return years.length > 1 ? padL + (i / (years.length - 1)) * plotW : padL + plotW / 2;
    };

    function renderPanel(panelTop, panelH, headY, spec) {
      const panelBottom = panelTop + panelH;
      const validVals = spec.values.filter(function (v, idx) {
        if (spec.breakYear && years[idx] === spec.breakYear) return false;
        return v !== null && v !== undefined && Number.isFinite(v);
      });

      const b = niceBounds(validVals, {
        includeZeroHeadroom: Boolean(spec.showZeroNote),
        forceZero: spec.forceZero !== false,
        minSpan: spec.minSpan || 3,
        tickCount: 3
      });

      const yScale = function (v) {
        return panelTop + panelH - ((v - b.min) / (b.max - b.min)) * panelH;
      };

      // Panel title
      svg.appendChild(U.svgEl('text', {
        x: padL,
        y: headY,
        fill: spec.color,
        'font-size': '10.5',
        'font-weight': '700',
        'text-anchor': 'start'
      }, spec.panelTitle));

      // Aligned COVID & 2021-22 break shading on both stacked charts
      drawCovidAndBreakBand(svg, years, xScale, plotW, padL, panelTop, panelH, {
        showCovidLabel: true,
        showBreakLabel: true,
        breakBetween: Boolean(spec.breakAfterYear),
        breakLabel: spec.breakAfterYear ? 'de-dup break' : '2021-22 gap'
      });

      // Grid lines & ticks
      b.ticks.forEach(function (t) {
        const y = yScale(t);
        if (spec.showZeroNote && Math.abs(t) < 1e-6) return;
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
          'font-size': '9.8',
          'text-anchor': 'end',
          class: 'mono'
        }, spec.axisFormat ? spec.axisFormat(t) : t.toFixed(1) + '%'));
      });

      if (spec.showZeroNote) {
        if (b.ticks.some(function (t) { return Math.abs(t) < 1e-6; })) {
          svg.appendChild(U.svgEl('text', {
            x: padL - 8,
            y: yScale(0) + 3.5,
            fill: 'var(--ink)',
            'font-size': '9.8',
            'font-weight': '600',
            'text-anchor': 'end',
            class: 'mono'
          }, '0.0%'));
        }
        drawZeroLine(svg, padL, W, padR, panelTop, panelH, yScale, b);
      }

      if (spec.yLabel) {
        svg.appendChild(U.svgEl('text', {
          x: 13,
          y: panelTop + panelH / 2,
          fill: 'var(--muted)',
          'font-size': '9.5',
          'font-weight': '600',
          'text-anchor': 'middle',
          transform: 'rotate(-90 13 ' + (panelTop + panelH / 2) + ')'
        }, spec.yLabel));
      }

      // Panel x-axis baseline
      svg.appendChild(U.svgEl('line', {
        x1: padL,
        y1: panelBottom,
        x2: W - padR,
        y2: panelBottom,
        stroke: 'var(--ink)',
        'stroke-width': '1'
      }));

      // Series path & points
      const segs = splitSegments(years, spec.values, spec.breakYear || null, spec.breakAfterYear || null);
      segs.forEach(function (seg) {
        if (seg.length > 1) {
          const pathPts = seg.map(function (pt) {
            return { x: xScale(pt.idx), y: yScale(pt.value) };
          });
          svg.appendChild(U.svgEl('path', {
            d: buildPath(pathPts),
            fill: 'none',
            stroke: spec.color,
            'stroke-width': '2.5',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round'
          }));
        }
        seg.forEach(function (pt) {
          const cx = xScale(pt.idx);
          const cy = yScale(pt.value);
          const isGapYearOnTop = spec.breakYear && pt.year === spec.breakYear;
          const dot = U.svgEl('circle', {
            cx: cx,
            cy: cy,
            r: '4.1',
            fill: isGapYearOnTop ? 'var(--surface)' : spec.color,
            stroke: isGapYearOnTop ? spec.color : 'var(--surface)',
            'stroke-width': isGapYearOnTop ? '2' : '1.3'
          });
          U.bindTooltip(dot, function () {
            const yrTxt = pt.year === '2018-19' ? '2018-19*' : pt.year;
            return {
              title: spec.label + ' · ' + yrTxt,
              rows: spec.tooltipRows(pt)
            };
          });
          svg.appendChild(dot);
        });
      });
    }

    renderPanel(topT, topH, topHeadY, topSpec);
    renderPanel(botT, botH, botHeadY, bottomSpec);

    // Shared x-axis year ticks at the bottom of the stacked pair
    drawYearTicks(svg, years, xScale, botB, true);
  }

  function drawDistrictScatter(svg, points, options) {
    const W = 640;
    const H = 300;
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
      }, t.toFixed(1) + '%'));
    });

    if (by.ticks.some(function (t) { return Math.abs(t) < 1e-6; })) {
      svg.appendChild(U.svgEl('text', {
        x: padL - 8, y: yScale(0) + 3.5, fill: 'var(--ink)', 'font-size': '10', 'font-weight': '600', 'text-anchor': 'end', class: 'mono'
      }, '0.0%'));
    }
    drawZeroLine(svg, padL, W, padR, padT, plotH, yScale, by);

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
     SECTION 11 — Children lost between classes, 2018–25
     ======================================================================== */
  function renderSection11(store) {
    const T = store.trends;
    if (!T || !T.hasUdiseDistrict) {
      U.renderSectionError('trend11-stage', 'UDISE yearly dataset unavailable', store.errors.udiseDistrict || 'UDISE_District_Year_v2.csv failed to load.');
      return;
    }

    const selectEl = document.getElementById('trend11-district-select');
    const stageEl = document.getElementById('trend11-stage');
    const headlineEl = document.getElementById('trend11-headline');
    const notesWrap = document.getElementById('trend11-notes-wrap');
    const captionEl = document.getElementById('trend11-caption');
    const legendEl = document.getElementById('trend11-legend');
    const tableWrap = document.getElementById('trend11-table-wrap');

    populateDistrictSelect(selectEl, store);

    renderCollapsibleNotes(notesWrap, [
      { title: '2018-19*', body: 'Calculated without repeater data (no_repeaters cohort transition); later years include repeaters.' },
      { title: '2021-22 break', body: 'UDISE removed duplicate student records under SDMS deduplication, creating a one-year spike shown as a gap and excluded from averages.' },
      { title: 'COVID school closures', body: 'Shaded band covers 2020-21 and 2021-22.' },
      { title: 'Below zero', body: 'Values below the dashed 0% line mean more children joined those grades than left.' }
    ]);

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

      stageEl.innerHTML = '';
      const svg = U.svgEl('svg', { role: 'img', 'aria-label': 'Children lost between classes 2018-19 to 2024-25' });
      drawLineSeries(svg, years, seriesList, {
        yLabel: 'Children lost between classes (%)',
        mark2018: true,
        showZeroNote: true,
        minSpan: 3
      });
      stageEl.appendChild(svg);

      captionEl.textContent = 'FIG. 11 — ' + distTitle + ': ' + stMeta.label + ' children lost between classes (%), 2018-19 to 2024-25';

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

    U.initToggleGroup('trend11-stage-toggle', function (btn) {
      activeStage = btn.getAttribute('data-value') || 'overall';
      draw();
    });
    if (selectEl) selectEl.addEventListener('change', draw);
    draw();
  }

  /* ========================================================================
     SECTION 12 — Did SECC 2011 predict it? (Tiers + 34-District Slope)
     ======================================================================== */
  function renderSection12(store) {
    const T = store.trends;
    if (!T || !T.hasUdiseTier || !T.hasUdiseDistrict) {
      U.renderSectionError('trend12-lines-stage', 'UDISE tier dataset unavailable', store.errors.udiseTier || 'UDISE_Tier_Year_v2.csv failed to load.');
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

    populateDistrictSelect(selectEl, store);
    const years = T.lossYears;

    renderCollapsibleNotes(notesWrap, [
      { title: 'SECC vs UDISE measure', body: "SECC's 38.18% measures cumulative Class 1–10 dropout across years, while UDISE measures annual children lost between classes (%). Compare ranks and tier gaps, not raw numbers." },
      { title: '2018-19*', body: 'Calculated without repeater data; later years include repeaters.' },
      { title: '2021-22 break', body: 'UDISE removed duplicate records under SDMS, creating a gap excluded from averages and district ranks.' },
      { title: 'COVID & negative values', body: '2020-21 and 2021-22 are shaded for school closures; values below 0 mean net student inflow.' }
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

      const lowPart = lowAvg < 0
        ? 'Low ones gain ' + Math.abs(lowAvg).toFixed(1) + '%'
        : 'Low ones lose ' + lowAvg.toFixed(1) + '%';
      const baseHeadline =
        'High-vulnerability GPs lose ' + highAvg.toFixed(1) + '% of children a year; ' + lowPart;
      headlineEl.textContent = selObj
        ? baseHeadline + ' (' + selObj.districtTitle + ': #' + selObj.seccRank + ' SECC, #' + selObj.udiseRank + ' UDISE)'
        : baseHeadline;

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
          svg.appendChild(U.svgEl('circle', {
            cx: pt.x,
            cy: pt.y,
            r: isSel ? '4.2' : '2.7',
            fill: isSel ? '#5B4BE0' : regColor,
            'fill-opacity': hasSelection ? (isSel ? '1' : '0.45') : '0.9'
          }));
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
     SECTION 13 — Enrolment vs children lost between classes
     ======================================================================== */
  function renderSection13(store) {
    const T = store.trends;
    if (!T || !T.hasUdiseDistrict) {
      U.renderSectionError('trend13-stage', 'UDISE enrolment dataset unavailable', store.errors.udiseDistrict || 'UDISE_District_Year_v2.csv failed to load.');
      return;
    }

    const selectEl = document.getElementById('trend13-district-select');
    const headlineEl = document.getElementById('trend13-headline');
    const legendEl = document.getElementById('trend13-legend');
    const stageEl = document.getElementById('trend13-stage');
    const notesWrap = document.getElementById('trend13-notes-wrap');
    const captionEl = document.getElementById('trend13-caption');
    const tableWrap = document.getElementById('trend13-table-wrap');

    populateDistrictSelect(selectEl, store);

    renderCollapsibleNotes(notesWrap, [
      { title: 'Two-part enrolment break', body: 'UDISE removed duplicate student records under SDMS in 2022-23, so the enrolment line breaks between 2021-22 and 2022-23. Changes are reported separately before (2018-19 → 2021-22) and after (2022-23 → 2025-26) deduplication.' },
      { title: '2018-19* & 2021-22 loss gap', body: '2018-19* loss is calculated without repeater data; 2021-22 transition loss is omitted as a gap; 2025-26 has no loss yet because 2026-27 is not observed.' },
      { title: 'COVID school closures', body: 'Shaded band across 2020-21 and 2021-22 on both panels.' },
      { title: 'Below zero', body: 'Values below 0% on children lost mean more children joined than left.' }
    ]);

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

      const e18 = srcMap['2018-19'] ? srcMap['2018-19'].enrolment : 0;
      const e21 = srcMap['2021-22'] ? srcMap['2021-22'].enrolment : 0;
      const e22 = srcMap['2022-23'] ? srcMap['2022-23'].enrolment : 0;
      const e25 = srcMap['2025-26'] ? srcMap['2025-26'].enrolment : 0;
      const pctPart1 = e18 > 0 ? ((e21 / e18) - 1) * 100 : null;
      const pctPart2 = e22 > 0 ? ((e25 / e22) - 1) * 100 : null;
      const lossStart = lossVals[0];
      const lossEnd = lossVals[years.indexOf('2024-25')];

      if (pctPart1 !== null && pctPart2 !== null && lossStart !== null && lossEnd !== null) {
        function fmtMove(p) {
          if (p <= -0.1) return 'fell ' + Math.abs(p).toFixed(1) + '%';
          if (p >= 0.1) return 'rose ' + p.toFixed(1) + '%';
          return 'stayed flat at ' + (p >= 0 ? '+' : '') + p.toFixed(1) + '%';
        }
        const subj = distKey === 'MAHARASHTRA' ? 'Rural enrolment' : distTitle + ' rural enrolment';
        const bothFell = pctPart1 <= -0.1 && pctPart2 <= -0.1;
        const part2Phrase = bothFell ? Math.abs(pctPart2).toFixed(1) + '%' : fmtMove(pctPart2);
        const lossVerb = lossEnd < lossStart - 0.15 ? 'fell' : (lossEnd > lossStart + 0.15 ? 'rose' : 'stayed flat');
        headlineEl.textContent =
          subj + ' ' + fmtMove(pctPart1) + ' (2018-19 → 2021-22) and ' + part2Phrase +
          ' (2022-23 → 2025-26); children lost ' + lossVerb + ' from ' + lossStart.toFixed(1) + '% to ' + lossEnd.toFixed(1) + '%';
      }

      legendEl.innerHTML = '';
      legendEl.appendChild(U.htmlEl('span', '', '<span class="swatch" style="background:#5B4BE0"></span>Top: Rural enrolment index (2018-19 = 100)'));
      legendEl.appendChild(U.htmlEl('span', '', '<span class="swatch" style="background:#D64545"></span>Bottom: Children lost between classes (%)'));

      stageEl.innerHTML = '';
      const svg = U.svgEl('svg', { role: 'img', 'aria-label': 'Stacked charts: rural enrolment index and children lost between classes' });
      drawStackedYearCharts(
        svg,
        years,
        {
          panelTitle: 'Rural enrolment (Classes 1–10, 2018-19 = 100)',
          label: distTitle + ' enrolment index',
          yLabel: 'Index (2018-19 = 100)',
          color: '#5B4BE0',
          values: idxVals,
          breakAfterYear: '2021-22',
          forceZero: false,
          minSpan: 12,
          axisFormat: function (v) { return v.toFixed(0); },
          tooltipRows: function (pt) {
            const r = srcMap[pt.year];
            return [
              ['Enrolment index', pt.value.toFixed(1) + ' (2018-19 = 100)'],
              ['Rural enrolment (1–10)', r ? U.formatIndianNumber(r.enrolment) : '—'],
              ['Regime', pt.year <= '2021-22' ? 'Pre-deduplication' : 'Post-SDMS deduplication']
            ];
          }
        },
        {
          panelTitle: 'Children lost between classes (%)',
          label: distTitle + ' children lost %',
          yLabel: 'Children lost (%)',
          color: '#D64545',
          values: lossVals,
          breakYear: '2021-22',
          showZeroNote: true,
          minSpan: 3,
          tooltipRows: function (pt) {
            const r = srcMap[pt.year];
            return [
              ['Children lost between classes', pt.value.toFixed(2) + '%'],
              ['Panel enrolment', r ? U.formatIndianNumber(r.panelEnrolment) : '—']
            ];
          }
        }
      );
      stageEl.appendChild(svg);

      captionEl.textContent = 'FIG. 13 — ' + distTitle + ': Rural enrolment index (top) and children lost between classes % (bottom)';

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
     SECTION 14 — MGNREGA work vs children lost between classes
     ======================================================================== */
  function renderSection14(store) {
    const T = store.trends;
    if (!T || !T.hasMgnregaYear || !T.hasUdiseDistrict) {
      U.renderSectionError('trend14-line-stage', 'MGNREGA yearly dataset unavailable', store.errors.mgnregaYear || 'MGNREGA_District_Year.csv failed to load.');
      return;
    }

    const selectEl = document.getElementById('trend14-district-select');
    const headlineEl = document.getElementById('trend14-headline');
    const legendEl = document.getElementById('trend14-legend');
    const lineStage = document.getElementById('trend14-line-stage');
    const notesWrap = document.getElementById('trend14-notes-wrap');
    const scatterStage = document.getElementById('trend14-scatter-stage');
    const captionA = document.getElementById('trend14a-caption');
    const captionB = document.getElementById('trend14b-caption');
    const tableWrap = document.getElementById('trend14-table-wrap');

    populateDistrictSelect(selectEl, store);

    renderCollapsibleNotes(notesWrap, [
      { title: 'MGNREGA denominator', body: '"% of households (2011 count) given work" divides yearly households given MGNREGA work by rural households in the SECC 2011 baseline.' },
      { title: '2018-19* & 2021-22 break', body: '2018-19* loss excludes repeaters. 2021-22 is shaded for COVID closures and omitted from UDISE averages and scatter correlations due to SDMS deduplication.' },
      { title: 'COVID school closures', body: 'Shaded band covers 2020-21 and 2021-22 on both stacked panels.' },
      { title: 'Below zero', body: 'Values below 0% on children lost mean more children joined than left.' }
    ]);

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

    captionB.textContent =
      'FIG. 14B — 34 districts: % of households (2011 count) given work vs children lost % (2018–23, excl. 2021-22 break; ' +
      formatRhoCaption(rho) + ')';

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
        const dir = lastW >= firstW + 0.15 ? 'rose' : (lastW <= firstW - 0.15 ? 'fell' : 'stayed flat');
        const subj = distKey === 'MAHARASHTRA' ? 'MGNREGA work' : distTitle + ' MGNREGA work';
        const linkPhrase = Math.abs(rho) < 0.2
          ? 'but shows little link with children lost'
          : 'showing a ' + formatRhoLinkLabel(rho) + ' with children lost';
        headlineEl.textContent =
          subj + ' ' + dir + ' from ' + firstW.toFixed(1) + '% to ' + lastW.toFixed(1) + '% of households, ' + linkPhrase;
      }

      legendEl.innerHTML = '';
      legendEl.appendChild(U.htmlEl('span', '', '<span class="swatch" style="background:#0891B2"></span>Top: % of households (2011 count) given work'));
      legendEl.appendChild(U.htmlEl('span', '', '<span class="swatch" style="background:#D64545"></span>Bottom: Children lost between classes (%)'));

      lineStage.innerHTML = '';
      const lineSvg = U.svgEl('svg', { role: 'img', 'aria-label': 'Stacked charts: MGNREGA household work share and children lost between classes' });
      drawStackedYearCharts(
        lineSvg,
        years,
        {
          panelTitle: '% of households (2011 count) given work',
          label: distTitle + ' MGNREGA work %',
          yLabel: '% HH given work',
          color: '#0891B2',
          values: workVals,
          breakYear: '2021-22',
          forceZero: true,
          minSpan: 6,
          tooltipRows: function (pt) {
            const r = mMap[pt.year];
            return [
              ['% of HH (2011 count) given work', pt.value.toFixed(2) + '%'],
              ['Households given work', r ? U.formatIndianNumber(r.workHh) : '—'],
              ['Workdays / SECC HH', r && r.pdPerHh !== null ? r.pdPerHh.toFixed(1) : '—']
            ];
          }
        },
        {
          panelTitle: 'Children lost between classes (%)',
          label: distTitle + ' children lost %',
          yLabel: 'Children lost (%)',
          color: '#D64545',
          values: lossVals,
          breakYear: '2021-22',
          showZeroNote: true,
          minSpan: 3,
          tooltipRows: function (pt) {
            const r = uMap[pt.year];
            return [
              ['Children lost between classes', pt.value.toFixed(2) + '%'],
              ['Panel enrolment', r ? U.formatIndianNumber(r.panelEnrolment) : '—']
            ];
          }
        }
      );
      lineStage.appendChild(lineSvg);

      captionA.textContent = 'FIG. 14A — ' + distTitle + ': % of households (2011 count) given work (top) and children lost % (bottom), 2018–25';

      scatterStage.innerHTML = '';
      const scSvg = U.svgEl('svg', { role: 'img', 'aria-label': '34 districts MGNREGA work vs children lost scatter' });
      drawDistrictScatter(scSvg, validScatter, {
        xLabel: '% of households (2011 count) given work — avg 2018–23 (excl. 2021-22)',
        xShortLabel: 'Avg % HH given work (excl. 2021-22)',
        yLabel: 'Avg children lost (%)',
        selectedDistrict: distKey
      });
      scatterStage.appendChild(scSvg);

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
     SECTION 15 — Crops vs children lost between classes
     ======================================================================== */
  function renderSection15(store) {
    const T = store.trends;
    if (!T || !T.hasCropsYear || !T.hasUdiseDistrict) {
      U.renderSectionError('trend15-line-stage', 'Crops yearly dataset unavailable', store.errors.cropsYear || 'Crops_District_Year.csv failed to load.');
      return;
    }

    const selectEl = document.getElementById('trend15-district-select');
    const cropSelect = document.getElementById('trend15-crop-select');
    const headlineEl = document.getElementById('trend15-headline');
    const legendEl = document.getElementById('trend15-legend');
    const lineStage = document.getElementById('trend15-line-stage');
    const notesWrap = document.getElementById('trend15-notes-wrap');
    const scatterStage = document.getElementById('trend15-scatter-stage');
    const captionA = document.getElementById('trend15a-caption');
    const captionB = document.getElementById('trend15b-caption');
    const tableWrap = document.getElementById('trend15-table-wrap');

    populateDistrictSelect(selectEl, store);

    renderCollapsibleNotes(notesWrap, [
      { title: 'Correlation years', body: 'Scatter plot and ρ compare 2018-19 to 2022-23 district averages excluding the 2021-22 UDISE data break.' },
      { title: '2018-19* & 2021-22 gap', body: '2018-19* excludes repeaters; 2021-22 is omitted as a gap from UDISE transition loss and both panels exclude it from averages.' },
      { title: 'COVID school closures', body: 'Shaded band covers 2020-21 and 2021-22 on both stacked panels.' },
      { title: 'Below zero', body: 'Values below 0% on children lost mean more children joined than left.' }
    ]);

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

      const baseHeadline =
        cropMeta.label + ' districts: ' + formatRhoLinkLabel(rho) + ' with children lost (ρ = ' + rho.toFixed(2) + ')';
      const lastC = cropVals[cropVals.length - 1];
      headlineEl.textContent = distKey !== 'MAHARASHTRA' && lastC !== null
        ? baseHeadline + ' — ' + distTitle + ' ' + lastC.toFixed(1) + '%'
        : baseHeadline;

      legendEl.innerHTML = '';
      legendEl.appendChild(U.htmlEl('span', '', '<span class="swatch" style="background:' + cropMeta.color + '"></span>Top: % area ' + cropMeta.label));
      legendEl.appendChild(U.htmlEl('span', '', '<span class="swatch" style="background:#D64545"></span>Bottom: Children lost between classes (%)'));

      lineStage.innerHTML = '';
      const lineSvg = U.svgEl('svg', { role: 'img', 'aria-label': 'Stacked charts: crop area share and children lost between classes' });
      drawStackedYearCharts(
        lineSvg,
        years,
        {
          panelTitle: '% of cropped area under ' + cropMeta.label,
          label: distTitle + ' ' + cropMeta.label + ' %',
          yLabel: '% area ' + cropMeta.label,
          color: cropMeta.color,
          values: cropVals,
          breakYear: '2021-22',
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
          panelTitle: 'Children lost between classes (%)',
          label: distTitle + ' children lost %',
          yLabel: 'Children lost (%)',
          color: '#D64545',
          values: lossVals,
          breakYear: '2021-22',
          showZeroNote: true,
          minSpan: 3,
          tooltipRows: function (pt) {
            const r = uMap[pt.year];
            return [
              ['Children lost between classes', pt.value.toFixed(2) + '%'],
              ['Panel enrolment', r ? U.formatIndianNumber(r.panelEnrolment) : '—']
            ];
          }
        }
      );
      lineStage.appendChild(lineSvg);

      captionA.textContent = 'FIG. 15A — ' + distTitle + ': % area ' + cropMeta.label + ' (top) and children lost % (bottom), 2018–23';
      captionB.textContent =
        'FIG. 15B — 34 districts: average % area ' + cropMeta.label + ' vs children lost % (2018–23, excl. 2021-22 break; ' +
        formatRhoCaption(rho) + ')';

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
