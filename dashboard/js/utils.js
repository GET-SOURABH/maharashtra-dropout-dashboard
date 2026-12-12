(function (global) {
  'use strict';

  const REGION_MAP = {
    THANE: 'Konkan',
    PALGHAR: 'Konkan',
    RAIGAD: 'Konkan',
    RATNAGIRI: 'Konkan',
    SINDHUDURG: 'Konkan',

    NASHIK: 'North Maharashtra',
    DHULE: 'North Maharashtra',
    NANDURBAR: 'North Maharashtra',
    JALGAON: 'North Maharashtra',
    AHMEDNAGAR: 'North Maharashtra',

    PUNE: 'Western Maharashtra',
    SATARA: 'Western Maharashtra',
    SANGLI: 'Western Maharashtra',
    SOLAPUR: 'Western Maharashtra',
    KOLHAPUR: 'Western Maharashtra',

    AURANGABAD: 'Marathwada',
    JALNA: 'Marathwada',
    BEED: 'Marathwada',
    OSMANABAD: 'Marathwada',
    LATUR: 'Marathwada',
    NANDED: 'Marathwada',
    PARBHANI: 'Marathwada',
    HINGOLI: 'Marathwada',

    NAGPUR: 'Vidarbha',
    WARDHA: 'Vidarbha',
    BHANDARA: 'Vidarbha',
    GONDIA: 'Vidarbha',
    CHANDRAPUR: 'Vidarbha',
    GADCHIROLI: 'Vidarbha',
    AMRAVATI: 'Vidarbha',
    AKOLA: 'Vidarbha',
    WASHIM: 'Vidarbha',
    BULDHANA: 'Vidarbha',
    YAVATMAL: 'Vidarbha'
  };

  const REGION_ORDER = [
    'Konkan',
    'North Maharashtra',
    'Western Maharashtra',
    'Marathwada',
    'Vidarbha'
  ];

  const REGION_SHORT = {
    'Konkan': 'Konkan',
    'North Maharashtra': 'North',
    'Western Maharashtra': 'Western',
    'Marathwada': 'Marathwada',
    'Vidarbha': 'Vidarbha'
  };

  const REGION_COLORS = {
    'Konkan': '#0891B2',
    'North Maharashtra': '#E5553A',
    'Western Maharashtra': '#5B4BE0',
    'Marathwada': '#D97706',
    'Vidarbha': '#2A7B4C'
  };

  const TIER_ORDER = ['Top priority', 'Middle', 'Low priority'];

  const TIER_LABELS = {
    'Top priority': 'High vulnerability',
    'Middle': 'Medium vulnerability',
    'Low priority': 'Low vulnerability'
  };

  const TIER_SHORT_LABELS = {
    'Top priority': 'High',
    'Middle': 'Medium',
    'Low priority': 'Low'
  };

  function tierLabel(level) {
    return TIER_LABELS[level] || String(level || '');
  }

  function tierShortLabel(level) {
    return TIER_SHORT_LABELS[level] || tierLabel(level);
  }

  const TIER_COLORS = {
    'Top priority': '#D64545',
    'Middle': '#E8B931',
    'Low priority': '#3BA272'
  };

  const CROP_SERIES = [
    { key: 'cereals', label: 'Cereals', col: '% area Cereals', color: '#D97706' },
    { key: 'pulses', label: 'Pulses', col: '% area Pulses', color: '#2A7B4C' },
    { key: 'oilseeds', label: 'Oilseeds', col: '% area Oilseeds', color: '#0891B2' },
    { key: 'cash', label: 'Cash (cotton/sugarcane)', col: '% area Cash (cotton/sugarcane)', color: '#5B4BE0' },
    { key: 'fiber', label: 'Fiber Crops', col: '% area Fiber Crops', color: '#E5553A' },
    { key: 'drugs', label: 'Drugs & Narcotics', col: '% area Drugs And Narcotics', color: '#8B5CF6' }
  ];

  function toTitleCase(str) {
    if (!str) return '';
    return String(str)
      .trim()
      .toLowerCase()
      .replace(/\b([a-z])/g, function (_, ch) {
        return ch.toUpperCase();
      });
  }

  function normCode(val) {
    if (val === null || val === undefined) return '';
    const s = String(val).trim();
    return s.endsWith('.0') ? s.slice(0, -2) : s;
  }

  function compositeKey(gpCode, district, block, gp) {
    return [
      normCode(gpCode),
      String(district || '').trim().toUpperCase(),
      String(block || '').trim().toUpperCase(),
      String(gp || '').trim().toUpperCase()
    ].join('|');
  }

  function getRegion(district) {
    return REGION_MAP[String(district || '').trim().toUpperCase()] || 'Unknown';
  }

  function formatIndianNumber(val, decimals) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
    const num = Number(val);
    const dec = typeof decimals === 'number' ? decimals : 0;
    const neg = num < 0 ? '-' : '';
    const fixed = Math.abs(num).toFixed(dec);
    const parts = fixed.split('.');
    let intPart = parts[0];
    if (intPart.length > 3) {
      const last3 = intPart.slice(-3);
      const rest = intPart.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
      intPart = rest + ',' + last3;
    }
    return neg + intPart + (parts.length > 1 ? '.' + parts[1] : '');
  }

  function formatIndianShort(num) {
    const n = Number(num);
    if (n >= 1e7) return (n / 1e7).toFixed(2) + ' crore';
    if (n >= 1e5) return (n / 1e5).toFixed(1) + ' lakh';
    return formatIndianNumber(n);
  }

  function formatPct(val, decimals) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
    return Number(val).toFixed(typeof decimals === 'number' ? decimals : 1) + '%';
  }

  /**
   * Fast RFC-4180 CSV parser returning { headers, rows }.
   */
  function parseCSV(text) {
    if (!text) return { headers: [], rows: [] };
    if (text.charCodeAt(0) === 0xFEFF) {
      text = text.slice(1);
    }

    const records = [];
    let row = [];
    let field = '';
    let inQuotes = false;
    const len = text.length;

    for (let i = 0; i < len; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (i + 1 < len && text[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r') {
        if (i + 1 < len && text[i + 1] === '\n') i++;
        row.push(field);
        records.push(row);
        row = [];
        field = '';
      } else if (ch === '\n') {
        row.push(field);
        records.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      records.push(row);
    }

    if (records.length === 0) return { headers: [], rows: [] };
    const headers = records[0].map(function (h) { return h.trim(); });
    const rows = [];
    for (let r = 1; r < records.length; r++) {
      const rec = records[r];
      if (rec.length === 1 && rec[0].trim() === '') continue;
      const obj = {};
      for (let c = 0; c < headers.length; c++) {
        obj[headers[c]] = rec[c] !== undefined ? rec[c].trim() : '';
      }
      rows.push(obj);
    }
    return { headers: headers, rows: rows };
  }

  function median(arr) {
    if (!arr || arr.length === 0) return 0;
    const sorted = arr.slice().sort(function (a, b) { return a - b; });
    return quantileSorted(sorted, 0.5);
  }

  function quantileSorted(sorted, p) {
    if (!sorted || sorted.length === 0) return 0;
    const pos = (sorted.length - 1) * p;
    const base = Math.floor(pos);
    const rest = pos - base;
    if (sorted[base + 1] !== undefined) {
      return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
    }
    return sorted[base];
  }

  function linearRegression(xs, ys) {
    const n = xs.length;
    if (n < 2) return { slope: 0, intercept: 0, r2: 0 };
    let sx = 0, sy = 0;
    for (let i = 0; i < n; i++) {
      sx += xs[i];
      sy += ys[i];
    }
    const mx = sx / n;
    const my = sy / n;
    let num = 0, den = 0, ssTot = 0;
    for (let i = 0; i < n; i++) {
      const dx = xs[i] - mx;
      const dy = ys[i] - my;
      num += dx * dy;
      den += dx * dx;
      ssTot += dy * dy;
    }
    const slope = den === 0 ? 0 : num / den;
    const intercept = my - slope * mx;
    let ssRes = 0;
    for (let i = 0; i < n; i++) {
      const err = ys[i] - (slope * xs[i] + intercept);
      ssRes += err * err;
    }
    const r2 = ssTot === 0 ? 0 : 1 - ssRes / ssTot;
    return { slope: slope, intercept: intercept, r2: r2 };
  }

  function averageRanks(values) {
    const indexed = values.map(function (v, idx) { return { v: v, idx: idx }; });
    indexed.sort(function (a, b) { return a.v - b.v; });
    const ranks = new Array(values.length);
    let i = 0;
    while (i < indexed.length) {
      let j = i;
      while (j + 1 < indexed.length && indexed[j + 1].v === indexed[i].v) {
        j++;
      }
      const avg = (i + j) / 2 + 1;
      for (let k = i; k <= j; k++) {
        ranks[indexed[k].idx] = avg;
      }
      i = j + 1;
    }
    return ranks;
  }

  function spearmanRho(xs, ys) {
    const n = xs.length;
    if (n < 2) return 0;
    const rx = averageRanks(xs);
    const ry = averageRanks(ys);
    let mx = 0, my = 0;
    for (let i = 0; i < n; i++) {
      mx += rx[i];
      my += ry[i];
    }
    mx /= n;
    my /= n;
    let num = 0, dx2 = 0, dy2 = 0;
    for (let i = 0; i < n; i++) {
      const a = rx[i] - mx;
      const b = ry[i] - my;
      num += a * b;
      dx2 += a * a;
      dy2 += b * b;
    }
    const den = Math.sqrt(dx2 * dy2);
    return den === 0 ? 0 : num / den;
  }

  /**
   * Largest-remainder (Hamilton) apportionment so grid unit blocks sum cleanly.
   */
  function hamiltonApportion(items, valueKey, totalUnits) {
    const totalVal = items.reduce(function (acc, d) { return acc + d[valueKey]; }, 0);
    if (totalVal <= 0) return items.map(function () { return 0; });
    const raw = items.map(function (d, idx) {
      const exact = (d[valueKey] / totalVal) * totalUnits;
      const floor = Math.floor(exact);
      return { idx: idx, floor: floor, rem: exact - floor };
    });
    let used = raw.reduce(function (acc, d) { return acc + d.floor; }, 0);
    const sorted = raw.slice().sort(function (a, b) { return b.rem - a.rem; });
    let k = 0;
    while (used < totalUnits && k < sorted.length) {
      raw[sorted[k].idx].floor += 1;
      used++;
      k++;
    }
    return raw.map(function (d) { return d.floor; });
  }

  function svgEl(tag, attrs, text) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (attrs[k] !== undefined && attrs[k] !== null) {
          el.setAttribute(k, String(attrs[k]));
        }
      });
    }
    if (text !== undefined && text !== null) {
      el.textContent = String(text);
    }
    return el;
  }

  function htmlEl(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }

  // Global Tooltip helpers
  function showTooltip(evt, title, rows) {
    const tip = document.getElementById('tooltip');
    if (!tip) return;
    tip.innerHTML = '';
    if (title) {
      const strong = document.createElement('strong');
      strong.textContent = title;
      tip.appendChild(strong);
    }
    if (rows && rows.length) {
      rows.forEach(function (pair) {
        const line = document.createElement('div');
        line.className = 'tooltip-row';
        const k = document.createElement('span');
        k.textContent = pair[0];
        const v = document.createElement('span');
        v.className = 'mono';
        v.textContent = pair[1];
        line.appendChild(k);
        line.appendChild(v);
        tip.appendChild(line);
      });
    }
    tip.hidden = false;
    moveTooltip(evt);
  }

  function moveTooltip(evt) {
    const tip = document.getElementById('tooltip');
    if (!tip || tip.hidden) return;
    const pad = 14;
    const rect = tip.getBoundingClientRect();
    let x = evt.clientX + pad;
    let y = evt.clientY + pad;
    if (x + rect.width > window.innerWidth - 10) {
      x = Math.max(10, evt.clientX - rect.width - pad);
    }
    if (y + rect.height > window.innerHeight - 10) {
      y = Math.max(10, evt.clientY - rect.height - pad);
    }
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  }

  function hideTooltip() {
    const tip = document.getElementById('tooltip');
    if (tip) tip.hidden = true;
  }

  function bindTooltip(el, getContent) {
    el.addEventListener('mouseenter', function (e) {
      const res = getContent(e);
      if (res) showTooltip(e, res.title, res.rows);
    });
    el.addEventListener('mousemove', moveTooltip);
    el.addEventListener('mouseleave', hideTooltip);
  }

  /**
   * Render a reusable, sortable HTML data table into container.
   */
  function renderTable(container, columns, rows, options) {
    const opts = options || {};
    let sortCol = opts.defaultSort || null;
    let sortDir = opts.defaultDir || 'desc';

    function draw() {
      container.innerHTML = '';
      const table = htmlEl('table', 'folio-table' + (opts.tableClass ? ' ' + opts.tableClass : ''));
      const thead = document.createElement('thead');
      const trHead = document.createElement('tr');

      columns.forEach(function (col) {
        const th = htmlEl('th', (col.numeric ? 'num-col' : '') + (col.sortable !== false ? ' is-sortable' : ''));
        th.textContent = col.label;
        if (col.sortable !== false) {
          const ind = htmlEl('span', 'sort-ind', sortCol === col.key ? (sortDir === 'asc' ? '▲' : '▼') : '↕');
          th.appendChild(ind);
          th.addEventListener('click', function () {
            if (sortCol === col.key) {
              sortDir = sortDir === 'asc' ? 'desc' : 'asc';
            } else {
              sortCol = col.key;
              sortDir = col.numeric ? 'desc' : 'asc';
            }
            if (typeof opts.onSort === 'function') {
              opts.onSort(sortCol, sortDir);
            }
            draw();
          });
        }
        trHead.appendChild(th);
      });
      thead.appendChild(trHead);
      table.appendChild(thead);

      const displayRows = rows.slice();
      if (sortCol) {
        const colDef = columns.find(function (c) { return c.key === sortCol; });
        displayRows.sort(function (a, b) {
          const va = colDef && colDef.sortValue ? colDef.sortValue(a) : a[sortCol];
          const vb = colDef && colDef.sortValue ? colDef.sortValue(b) : b[sortCol];
          if (typeof va === 'number' && typeof vb === 'number') {
            return sortDir === 'asc' ? va - vb : vb - va;
          }
          return sortDir === 'asc'
            ? String(va).localeCompare(String(vb))
            : String(vb).localeCompare(String(va));
        });
      }

      const tbody = document.createElement('tbody');
      if (displayRows.length === 0) {
        const tr = document.createElement('tr');
        const td = htmlEl('td', 'mono', 'No matching rows');
        td.colSpan = columns.length;
        tr.appendChild(td);
        tbody.appendChild(tr);
      } else {
        displayRows.forEach(function (row) {
          const tr = document.createElement('tr');
          if (opts.onRowClick) {
            tr.classList.add('clickable-row');
            tr.tabIndex = 0;
            tr.title = opts.rowTitle || 'Click to open GP detail panel';
            tr.addEventListener('click', function () {
              opts.onRowClick(row);
            });
            tr.addEventListener('keydown', function (e) {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                opts.onRowClick(row);
              }
            });
          }
          columns.forEach(function (col) {
            const td = document.createElement('td');
            if (col.numeric) td.classList.add('num-col');
            if (col.cellClass) td.classList.add(col.cellClass);
            if (col.render) {
              const rendered = col.render(row, td);
              if (rendered instanceof Node) {
                td.appendChild(rendered);
              } else if (rendered !== undefined && rendered !== null) {
                td.textContent = String(rendered);
              }
            } else {
              const raw = row[col.key];
              td.textContent = col.format ? col.format(raw, row) : (raw !== undefined && raw !== null ? String(raw) : '—');
            }
            tr.appendChild(td);
          });
          tbody.appendChild(tr);
        });
      }

      table.appendChild(tbody);

      if (opts.footerRow) {
        const tfoot = document.createElement('tfoot');
        const trFoot = document.createElement('tr');
        columns.forEach(function (col) {
          const td = document.createElement('td');
          if (col.numeric) td.classList.add('num-col');
          if (col.cellClass) td.classList.add(col.cellClass);
          if (col.render) {
            const rendered = col.render(opts.footerRow, td);
            if (rendered instanceof Node) {
              td.appendChild(rendered);
            } else if (rendered !== undefined && rendered !== null) {
              td.textContent = String(rendered);
            }
          } else {
            const raw = opts.footerRow[col.key];
            td.textContent = col.format ? col.format(raw, opts.footerRow) : (raw !== undefined && raw !== null ? String(raw) : '—');
          }
          trFoot.appendChild(td);
        });
        tfoot.appendChild(trFoot);
        table.appendChild(tfoot);
      }

      container.appendChild(table);
    }

    draw();
    return { redraw: draw };
  }

  function downloadCSV(filename, headers, rowArrays) {
    const escapeCell = function (val) {
      const s = val === null || val === undefined ? '' : String(val);
      if (/[",\n\r]/.test(s)) {
        return '"' + s.replace(/"/g, '""') + '"';
      }
      return s;
    };
    const lines = [headers.map(escapeCell).join(',')];
    rowArrays.forEach(function (r) {
      lines.push(r.map(escapeCell).join(','));
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function renderSectionError(targetId, heading, message) {
    const el = typeof targetId === 'string' ? document.getElementById(targetId) : targetId;
    if (!el) return;
    el.innerHTML = '';
    const box = htmlEl('div', 'sec-error');
    const title = htmlEl('strong', '', heading || 'Dataset unavailable');
    const body = htmlEl('span', '', message || 'Required CSV file failed to load.');
    box.appendChild(title);
    box.appendChild(body);
    el.appendChild(box);
  }

  function initToggleGroup(containerId, onChange) {
    const group = document.getElementById(containerId);
    if (!group) return;
    group.addEventListener('click', function (e) {
      const btn = e.target.closest('.toggle-btn');
      if (!btn || !group.contains(btn)) return;
      group.querySelectorAll('.toggle-btn').forEach(function (b) {
        b.classList.remove('is-active');
      });
      btn.classList.add('is-active');
      onChange(btn);
    });
  }

  function initTableToggles() {
    document.querySelectorAll('.table-toggle-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const target = document.getElementById(btn.getAttribute('data-target'));
        if (!target) return;
        const isHidden = target.hidden;
        target.hidden = !isHidden;
        const isSec10 = btn.getAttribute('data-target') === 'sec10-table-wrap';
        if (isSec10) {
          btn.textContent = isHidden ? 'Hide regional totals ↑' : 'Show regional totals ↓';
        } else {
          btn.textContent = isHidden ? 'Hide data table ↑' : 'Show data table ↓';
        }
      });
    });
  }

  global.FolioUtils = {
    REGION_MAP: REGION_MAP,
    REGION_ORDER: REGION_ORDER,
    REGION_SHORT: REGION_SHORT,
    REGION_COLORS: REGION_COLORS,
    TIER_ORDER: TIER_ORDER,
    TIER_LABELS: TIER_LABELS,
    TIER_SHORT_LABELS: TIER_SHORT_LABELS,
    tierLabel: tierLabel,
    tierShortLabel: tierShortLabel,
    TIER_COLORS: TIER_COLORS,
    CROP_SERIES: CROP_SERIES,
    toTitleCase: toTitleCase,
    normCode: normCode,
    compositeKey: compositeKey,
    getRegion: getRegion,
    formatIndianNumber: formatIndianNumber,
    formatIndianShort: formatIndianShort,
    formatPct: formatPct,
    parseCSV: parseCSV,
    median: median,
    quantileSorted: quantileSorted,
    linearRegression: linearRegression,
    spearmanRho: spearmanRho,
    hamiltonApportion: hamiltonApportion,
    svgEl: svgEl,
    htmlEl: htmlEl,
    showTooltip: showTooltip,
    moveTooltip: moveTooltip,
    hideTooltip: hideTooltip,
    bindTooltip: bindTooltip,
    renderTable: renderTable,
    downloadCSV: downloadCSV,
    renderSectionError: renderSectionError,
    initToggleGroup: initToggleGroup,
    initTableToggles: initTableToggles
  };
})(window);

