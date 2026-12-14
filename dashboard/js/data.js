(function (global) {
  'use strict';

  const U = global.FolioUtils;

  const DATA_FILES = [
    { key: 'ranking', file: 'data/SECC_GP_Ranking.csv', required: true },
    { key: 'districtSummary', file: 'data/SECC_District_Summary.csv', required: true },
    { key: 'calcGp', file: 'data/SECC_Calc_GP.csv', required: false },
    { key: 'inputGp', file: 'data/SECC_Input_GP.csv', required: false },
    { key: 'inputVillage', file: 'data/SECC_Input_Village.csv', required: false },
    { key: 'mgnrega', file: 'data/MGNREGA_by_GP_Maharashtra.csv', required: false },
    { key: 'crops', file: 'data/Crops_by_District_Maharashtra.csv', required: false },
    { key: 'method', file: 'data/SECC_Method.csv', required: false },
    { key: 'weights', file: 'data/SECC_Weights.csv', required: false },
    { key: 'udiseDistrict', file: 'data/UDISE_District_Year_v2.csv', required: false },
    { key: 'udiseTier', file: 'data/UDISE_Tier_Year_v2.csv', required: false },
    { key: 'udiseClass10', file: 'data/UDISE_Tier_Class10_Estimate.csv', required: false },
    { key: 'udiseDistrictClass10', file: 'data/UDISE_District_Class10_Estimate.csv', required: false },
    { key: 'udiseDistrictClass10All', file: 'data/UDISE_District_Class10_All.csv', required: false },
    { key: 'climate', file: 'data/Climate_District_Year.csv', required: false },
    { key: 'rainfedLand', file: 'data/SECC_District_Rainfed_Land.csv', required: false },
    { key: 'mgnregaYear', file: 'data/MGNREGA_District_Year.csv', required: false },
    { key: 'cropsYear', file: 'data/Crops_District_Year.csv', required: false }
  ];

  async function fetchWithProgress(spec, onBytes) {
    const resp = await fetch(spec.file, { cache: 'no-cache' });
    if (!resp.ok) {
      throw new Error('HTTP ' + resp.status + ' while fetching ' + spec.file);
    }
    const contentLength = Number(resp.headers.get('Content-Length')) || 0;
    if (!resp.body || !resp.body.getReader) {
      const txt = await resp.text();
      onBytes(spec.key, txt.length, txt.length || contentLength);
      return txt;
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let chunks = [];
    let received = 0;
    while (true) {
      const result = await reader.read();
      if (result.done) break;
      received += result.value.byteLength;
      chunks.push(decoder.decode(result.value, { stream: true }));
      onBytes(spec.key, received, Math.max(contentLength, received));
    }
    chunks.push(decoder.decode());
    onBytes(spec.key, received, Math.max(contentLength, received));
    return chunks.join('');
  }

  async function loadAllData(onProgress) {
    const progressState = {};
    let filesCompleted = 0;
    DATA_FILES.forEach(function (f) {
      progressState[f.key] = { received: 0, total: 100000 };
    });

    function reportProgress(currentLabel) {
      let recSum = 0;
      let totSum = 0;
      Object.keys(progressState).forEach(function (k) {
        recSum += progressState[k].received;
        totSum += progressState[k].total;
      });
      const pct = totSum > 0 ? Math.min(99, Math.round((recSum / totSum) * 100)) : 0;
      if (onProgress) {
        onProgress({
          completed: filesCompleted,
          totalFiles: DATA_FILES.length,
          pct: filesCompleted === DATA_FILES.length ? 100 : pct,
          label: currentLabel
        });
      }
    }

    const rawTexts = {};
    const errors = {};

    await Promise.all(
      DATA_FILES.map(async function (spec) {
        try {
          const text = await fetchWithProgress(spec, function (k, rec, tot) {
            progressState[k].received = rec;
            progressState[k].total = tot;
            reportProgress('Loading ' + spec.file + '…');
          });
          rawTexts[spec.key] = text;
        } catch (err) {
          errors[spec.key] = err && err.message ? err.message : String(err);
        } finally {
          filesCompleted += 1;
          reportProgress('Loaded ' + filesCompleted + ' / ' + DATA_FILES.length + ' files…');
        }
      })
    );

    const parsed = {};
    Object.keys(rawTexts).forEach(function (k) {
      parsed[k] = U.parseCSV(rawTexts[k]);
    });

    const store = buildStore(parsed, errors);
    store.audit = runControlAudit(store);
    return store;
  }

  function buildStore(parsed, errors) {
    const store = {
      errors: errors,
      fileProtocolError:
        window.location.protocol === 'file:' && Object.keys(errors).length === DATA_FILES.length,
      rankedGPs: null,
      headlineKPIs: null,
      regionAggs: null,
      stateTierMedians: null,
      riskBandsAll: null,
      deciles: null,
      distributions: null,
      districtAggs: null,
      districtRegression: null,
      calcAvailable: false,
      rawCountsAvailable: false,
      mgnrega: null,
      crops: null,
      trends: null,
      methodRows: parsed.method ? parsed.method.rows : null,
      weightRows: parsed.weights ? parsed.weights.rows : null
    };

    // 1. Parse SECC_GP_Ranking.csv (Primary source of truth for all headline numbers)
    if (parsed.ranking && parsed.ranking.rows && parsed.ranking.rows.length > 0) {
      const gps = parsed.ranking.rows.map(function (r) {
        const district = r['District'].trim().toUpperCase();
        const block = r['Block'].trim().toUpperCase();
        const gp = r['GP'].trim().toUpperCase();
        const gpCode = U.normCode(r['GP code']);
        return {
          stateRank: Number(r['State rank']),
          district: district,
          districtTitle: U.toTitleCase(district),
          region: U.getRegion(district),
          block: block,
          blockTitle: U.toTitleCase(block),
          gp: gp,
          gpTitle: U.toTitleCase(gp),
          gpCode: gpCode,
          key: U.compositeKey(gpCode, district, block, gp),
          likelyDropout: Number(r['Likely dropout %']),
          socialRank: Number(r['Social rank']),
          hardshipScore: Number(r['Hardship score']),
          hardshipRank: Number(r['Hardship rank']),
          priorityScore: Number(r['Priority score']),
          priorityLevel: r['Priority level'].trim(),
          rankInDistrict: Number(r['Rank in district']),
          children6_15: Number(r['Children 6-15']),
          childrenAtRisk: Number(r['Children at risk'])
        };
      });
      store.rankedGPs = gps;

      // Headline KPIs strictly from SECC_GP_Ranking.csv
      const distSet = new Set();
      const blockSet = new Set();
      let childrenTotal = 0;
      let childrenAtRisk = 0;
      let topGPs = 0;
      let midGPs = 0;
      let lowGPs = 0;
      let topRiskChildren = 0;

      const byRegion = {};
      U.REGION_ORDER.forEach(function (reg) {
        byRegion[reg] = {
          region: reg,
          gps: 0,
          top: 0,
          mid: 0,
          low: 0,
          children6_15: 0,
          childrenAtRisk: 0,
          topRiskChildren: 0,
          otherRiskChildren: 0,
          bands: { low: 0, moderate: 0, high: 0 },
          tierArrays: {
            'Top priority': { social: [], hardship: [], dropout: [] },
            'Middle': { social: [], hardship: [], dropout: [] },
            'Low priority': { social: [], hardship: [], dropout: [] }
          }
        };
      });

      const stateTierArrays = {
        'Top priority': { social: [], hardship: [], dropout: [] },
        'Middle': { social: [], hardship: [], dropout: [] },
        'Low priority': { social: [], hardship: [], dropout: [] }
      };

      const riskBandsAll = { low: 0, moderate: 0, high: 0, total: gps.length };
      const byDistrictGP = {};
      const byBlock = {};
      const chSorted = [];
      const dropVals = [];
      const hardVals = [];
      const prioVals = [];

      gps.forEach(function (g) {
        distSet.add(g.district);
        blockSet.add(g.district + '|' + g.block);
        childrenTotal += g.children6_15;
        childrenAtRisk += g.childrenAtRisk;
        chSorted.push(g.children6_15);
        dropVals.push(g.likelyDropout);
        hardVals.push(g.hardshipScore);
        prioVals.push(g.priorityScore);

        if (g.priorityLevel === 'Top priority') {
          topGPs++;
          topRiskChildren += g.childrenAtRisk;
        } else if (g.priorityLevel === 'Middle') {
          midGPs++;
        } else if (g.priorityLevel === 'Low priority') {
          lowGPs++;
        }

        if (g.likelyDropout < 35) riskBandsAll.low++;
        else if (g.likelyDropout <= 50) riskBandsAll.moderate++;
        else riskBandsAll.high++;

        const regObj = byRegion[g.region];
        if (regObj) {
          regObj.gps++;
          if (g.priorityLevel === 'Top priority') {
            regObj.top++;
            regObj.topRiskChildren += g.childrenAtRisk;
          } else {
            if (g.priorityLevel === 'Middle') regObj.mid++;
            else regObj.low++;
            regObj.otherRiskChildren += g.childrenAtRisk;
          }
          regObj.children6_15 += g.children6_15;
          regObj.childrenAtRisk += g.childrenAtRisk;
          if (g.likelyDropout < 35) regObj.bands.low++;
          else if (g.likelyDropout <= 50) regObj.bands.moderate++;
          else regObj.bands.high++;

          if (regObj.tierArrays[g.priorityLevel]) {
            regObj.tierArrays[g.priorityLevel].social.push(g.socialRank);
            regObj.tierArrays[g.priorityLevel].hardship.push(g.hardshipRank);
            regObj.tierArrays[g.priorityLevel].dropout.push(g.likelyDropout);
          }
        }

        if (stateTierArrays[g.priorityLevel]) {
          stateTierArrays[g.priorityLevel].social.push(g.socialRank);
          stateTierArrays[g.priorityLevel].hardship.push(g.hardshipRank);
          stateTierArrays[g.priorityLevel].dropout.push(g.likelyDropout);
        }

        if (!byDistrictGP[g.district]) {
          byDistrictGP[g.district] = {
            district: g.district,
            districtTitle: g.districtTitle,
            region: g.region,
            gps: 0,
            top: 0,
            mid: 0,
            low: 0,
            children6_15: 0,
            childrenAtRisk: 0,
            topRiskChildren: 0,
            sumDropout: 0,
            sumHardship: 0,
            sumSocialRank: 0,
            sumPop: 0,
            sumStPop: 0,
            bands: { low: 0, moderate: 0, high: 0 }
          };
        }
        const dObj = byDistrictGP[g.district];
        dObj.gps++;
        if (g.priorityLevel === 'Top priority') {
          dObj.top++;
          dObj.topRiskChildren += g.childrenAtRisk;
        } else if (g.priorityLevel === 'Middle') {
          dObj.mid++;
        } else {
          dObj.low++;
        }
        if (g.likelyDropout < 35) dObj.bands.low++;
        else if (g.likelyDropout <= 50) dObj.bands.moderate++;
        else dObj.bands.high++;
        dObj.children6_15 += g.children6_15;
        dObj.childrenAtRisk += g.childrenAtRisk;
        dObj.sumDropout += g.likelyDropout;
        dObj.sumHardship += g.hardshipScore;
        dObj.sumSocialRank += g.socialRank;

        const blkKey = g.district + '|' + g.block;
        if (!byBlock[blkKey]) {
          byBlock[blkKey] = {
            district: g.district,
            districtTitle: g.districtTitle,
            region: g.region,
            block: g.block,
            blockTitle: g.blockTitle,
            gps: 0,
            topGPs: 0,
            children6_15: 0,
            childrenAtRisk: 0,
            topRiskChildren: 0
          };
        }
        const bObj = byBlock[blkKey];
        bObj.gps++;
        bObj.children6_15 += g.children6_15;
        bObj.childrenAtRisk += g.childrenAtRisk;
        if (g.priorityLevel === 'Top priority') {
          bObj.topGPs++;
          bObj.topRiskChildren += g.childrenAtRisk;
        }
      });

      // Child scale quartile thresholds
      chSorted.sort(function (a, b) { return a - b; });
      const q1Val = chSorted[Math.floor(chSorted.length * 0.25)];
      const q2Val = chSorted[Math.floor(chSorted.length * 0.50)];
      const q3Val = chSorted[Math.floor(chSorted.length * 0.75)];
      const scaleBins = [
        { label: 'Small (<' + q1Val + ' children)', shortLabel: 'Small <' + q1Val, count: 0, color: '#B9A8F0' },
        { label: 'Medium-low (' + q1Val + '–' + (q2Val - 1) + ')', shortLabel: 'Med-low ' + q1Val + '–' + (q2Val - 1), count: 0, color: '#8E7CEB' },
        { label: 'Medium-high (' + q2Val + '–' + (q3Val - 1) + ')', shortLabel: 'Med-high ' + q2Val + '–' + (q3Val - 1), count: 0, color: '#6A57E8' },
        { label: 'Large (≥' + q3Val + ' children)', shortLabel: 'Large ≥' + q3Val, count: 0, color: '#E5553A' }
      ];
      chSorted.forEach(function (c) {
        if (c < q1Val) scaleBins[0].count++;
        else if (c < q2Val) scaleBins[1].count++;
        else if (c < q3Val) scaleBins[2].count++;
        else scaleBins[3].count++;
      });

      const sumHardshipAll = hardVals.reduce(function (acc, v) { return acc + v; }, 0);

      store.headlineKPIs = {
        gpCount: gps.length,
        districtCount: distSet.size,
        blockCount: blockSet.size,
        childrenTotal: childrenTotal,
        childrenAtRisk: childrenAtRisk,
        riskRate: (childrenAtRisk / childrenTotal) * 100,
        avgHardship: sumHardshipAll / gps.length,
        topGPs: topGPs,
        midGPs: midGPs,
        lowGPs: lowGPs,
        topRiskChildren: topRiskChildren,
        otherRiskChildren: childrenAtRisk - topRiskChildren,
        scaleBins: scaleBins
      };

      store.regionAggs = U.REGION_ORDER.map(function (reg) {
        const o = byRegion[reg];
        o.pctTop = (o.top / o.gps) * 100;
        o.pctMid = (o.mid / o.gps) * 100;
        o.pctLow = (o.low / o.gps) * 100;
        o.riskRate = (o.childrenAtRisk / o.children6_15) * 100;
        o.shareOfStateRisk = (o.childrenAtRisk / childrenAtRisk) * 100;
        o.shareTopRiskOfState = (o.topRiskChildren / childrenAtRisk) * 100;
        o.shareOtherRiskOfState = (o.otherRiskChildren / childrenAtRisk) * 100;
        o.medians = {};
        U.TIER_ORDER.forEach(function (t) {
          o.medians[t] = {
            social: U.median(o.tierArrays[t].social),
            hardship: U.median(o.tierArrays[t].hardship),
            dropout: U.median(o.tierArrays[t].dropout)
          };
        });
        delete o.tierArrays;
        return o;
      });

      store.stateTierMedians = {};
      U.TIER_ORDER.forEach(function (t) {
        store.stateTierMedians[t] = {
          social: U.median(stateTierArrays[t].social),
          hardship: U.median(stateTierArrays[t].hardship),
          dropout: U.median(stateTierArrays[t].dropout)
        };
      });

      store.riskBandsAll = riskBandsAll;

      // 2. Deciles by Priority score (ascending = D1 lowest -> D10 highest priority)
      const sortedForDeciles = gps.slice().sort(function (a, b) {
        if (a.priorityScore !== b.priorityScore) return a.priorityScore - b.priorityScore;
        return b.stateRank - a.stateRank;
      });
      const nGps = sortedForDeciles.length;
      const deciles = [];
      for (let d = 0; d < 10; d++) {
        const i0 = Math.floor((d * nGps) / 10);
        const i1 = Math.floor(((d + 1) * nGps) / 10);
        const slice = sortedForDeciles.slice(i0, i1);
        let sumDrop = 0, sumPrio = 0, sumHard = 0, sumRiskCh = 0;
        let bandLow = 0, bandMod = 0, bandHigh = 0;
        for (let k = 0; k < slice.length; k++) {
          sumDrop += slice[k].likelyDropout;
          sumPrio += slice[k].priorityScore;
          sumHard += slice[k].hardshipScore;
          sumRiskCh += slice[k].childrenAtRisk;
          if (slice[k].likelyDropout < 35) bandLow++;
          else if (slice[k].likelyDropout <= 50) bandMod++;
          else bandHigh++;
        }
        deciles.push({
          decile: d + 1,
          label: 'D' + (d + 1),
          count: slice.length,
          minPrio: slice[0].priorityScore,
          maxPrio: slice[slice.length - 1].priorityScore,
          avgPrio: sumPrio / slice.length,
          avgHardship: sumHard / slice.length,
          avgDropout: sumDrop / slice.length,
          childrenAtRisk: sumRiskCh,
          low: bandLow,
          moderate: bandMod,
          high: bandHigh
        });
      }
      store.deciles = deciles;

      // 3. Distributions (min, Q1, median, Q3, max)
      const distStats = function (label, arr, unit) {
        const s = arr.slice().sort(function (a, b) { return a - b; });
        return {
          label: label,
          unit: unit,
          min: s[0],
          q1: U.quantileSorted(s, 0.25),
          median: U.quantileSorted(s, 0.5),
          q3: U.quantileSorted(s, 0.75),
          max: s[s.length - 1]
        };
      };
      store.distributions = [
        distStats('Likely dropout %', dropVals, '%'),
        distStats('Hardship score', hardVals, 'pts'),
        distStats('Priority score', prioVals, 'pts')
      ];

      // 4. Join SECC_Calc_GP.csv for ST share & extra columns (exclude unranked rows!)
      if (parsed.calcGp && parsed.calcGp.rows) {
        const calcMap = new Map();
        parsed.calcGp.rows.forEach(function (r) {
          if (String(r['ranked'] || '').trim().toUpperCase() !== 'TRUE') return;
          const k = U.compositeKey(r['gp_code'], r['district'], r['block'], r['gp']);
          calcMap.set(k, {
            pop: Number(r['pop']),
            stShare: Number(r['st_share']),
            scShare: Number(r['sc_share']),
            guessA: Number(r['guess_A']),
            guessB: Number(r['guess_B']),
            stoppedPct: Number(r['stopped_pct']),
            wentToSchool: Number(r['went_to_school']),
            stoppedBefore10: Number(r['stopped_before_10'])
          });
        });

        gps.forEach(function (g) {
          const c = calcMap.get(g.key);
          if (c && byDistrictGP[g.district]) {
            byDistrictGP[g.district].sumPop += c.pop;
            byDistrictGP[g.district].sumStPop += c.pop * c.stShare;
            g.pop = c.pop;
            g.stShare = c.stShare;
            g.scShare = c.scShare;
            g.guessA = c.guessA;
            g.guessB = c.guessB;
            g.stoppedPct = c.stoppedPct;
            g.wentToSchool = c.wentToSchool;
            g.stoppedBefore10 = c.stoppedBefore10;
          }
        });
        store.calcAvailable = calcMap.size > 0;
      }

      // 4a. Join SECC_Input_GP.csv and SECC_Input_Village.csv raw counts (grouped by gp_code + district + block)
      const gpKey3 = function (code, dist, blk) {
        return U.normCode(code) + '|' + String(dist || '').trim().toUpperCase() + '|' + String(blk || '').trim().toUpperCase();
      };

      if (parsed.inputGp && parsed.inputGp.rows && parsed.inputVillage && parsed.inputVillage.rows) {
        const inGpMap = new Map();
        parsed.inputGp.rows.forEach(function (r) {
          const k3 = gpKey3(r['gp_code'], r['site_district'], r['site_block']);
          inGpMap.set(k3, {
            popTotal: Number(r['pop_total']) || 0,
            popSt: Number(r['pop_st']) || 0
          });
        });

        const villageSumMap = new Map();
        parsed.inputVillage.rows.forEach(function (r) {
          const k3 = gpKey3(r['gp_code'], r['site_district'], r['site_block']);
          let acc = villageSumMap.get(k3);
          if (!acc) {
            acc = {
              totalHh: 0,
              nolitHh: 0,
              landlessHh: 0,
              inc5Hh: 0,
              kuchaHh: 0,
              femaleHh: 0,
              rainfedArea: 0,
              totalFarmArea: 0,
              outlierLandVillages: 0
            };
            villageSumMap.set(k3, acc);
          }
          acc.totalHh += Number(r['total_hh']) || 0;
          acc.nolitHh += Number(r['depr_d6_no_literate_adult_25plus']) || 0;
          acc.landlessHh += Number(r['depr_d7_landless_manual_casual_labour']) || 0;
          acc.inc5Hh += Number(r['income_below_5000']) || 0;
          acc.kuchaHh += Number(r['depr_d1_one_kucha_room']) || 0;
          acc.femaleHh += Number(r['depr_d3_female_headed_no_adult_male']) || 0;

          const unirr = Number(r['land_unirrigated_ha']) || 0;
          const irr = Number(r['land_irrigated_ha']) || 0;
          // Exclude >1M ha typo outliers (2 Junnar villages with millions of irrigated ha) so farmland totals remain physically meaningful
          if (irr >= 1e6 || unirr >= 1e6) {
            acc.outlierLandVillages++;
          } else {
            acc.rainfedArea += unirr;
            acc.totalFarmArea += unirr + irr;
          }
        });

        let matchedRaw = 0;
        gps.forEach(function (g) {
          const k3 = gpKey3(g.gpCode, g.district, g.block);
          const ig = inGpMap.get(k3);
          const vs = villageSumMap.get(k3);
          if (ig) {
            g.popTotal = ig.popTotal;
            g.popSt = ig.popSt;
          }
          if (vs) {
            g.raw = vs;
          }
          if (ig && vs) matchedRaw++;
        });
        store.rawCountsAvailable = matchedRaw > 0 && store.calcAvailable;
      }

      // 4b. Join window.GP_DATA (data/data.js) for map coordinates (lon/lat), villages, population, guess_a/b
      const gpDataMap = new Map();
      if (Array.isArray(global.GP_DATA)) {
        global.GP_DATA.forEach(function (r) {
          if (r.reliable !== 'Yes') return;
          const k = U.compositeKey(r.gp_code, r.district, r.block, r.gp);
          gpDataMap.set(k, r);
        });
      }
      gps.forEach(function (g) {
        const m = gpDataMap.get(g.key);
        if (m) {
          g.lon = m.lon;
          g.lat = m.lat;
          g.villages = m.villages;
          if (!g.pop) g.pop = m.population;
          if (g.guessA === undefined) g.guessA = m.guess_a;
          if (g.guessB === undefined) g.guessB = m.guess_b;
        }
      });

      // Precompute district 80th/20th percentile Priority score cutoffs & lead GP
      const distStatsMap = {};
      gps.forEach(function (g) {
        if (!distStatsMap[g.district]) {
          distStatsMap[g.district] = {
            topMinScore: Infinity,
            lowMaxScore: -Infinity,
            leadGP: null
          };
        }
        const ds = distStatsMap[g.district];
        if (!ds.leadGP || g.rankInDistrict < ds.leadGP.rankInDistrict) {
          ds.leadGP = g;
        }
        if (g.priorityLevel === 'Top priority' && g.priorityScore < ds.topMinScore) {
          ds.topMinScore = g.priorityScore;
        }
        if (g.priorityLevel === 'Low priority' && g.priorityScore > ds.lowMaxScore) {
          ds.lowMaxScore = g.priorityScore;
        }
      });

      store.blockAggs = Object.keys(byBlock).map(function (k) {
        return byBlock[k];
      });

      // 5. Merge SECC_District_Summary.csv validation reference
      let distSummaryMismatches = 0;
      const distSummaryMap = new Map();
      if (parsed.districtSummary && parsed.districtSummary.rows) {
        parsed.districtSummary.rows.forEach(function (r) {
          const d = r['District'].trim().toUpperCase();
          distSummaryMap.set(d, {
            gps: Number(r['GPs ranked']),
            children6_15: Number(r['Children 6-15']),
            childrenAtRisk: Number(r['Children at risk']),
            avgDropout: Number(r['Avg likely dropout %']),
            topGPs: Number(r['Top priority GPs']),
            topRiskChildren: Number(r['Children at risk in Top priority GPs'])
          });
        });
      }

      const districtAggs = Object.keys(byDistrictGP).sort().map(function (d) {
        const o = byDistrictGP[d];
        const ref = distSummaryMap.get(d);
        if (ref) {
          if (
            ref.gps !== o.gps ||
            ref.children6_15 !== o.children6_15 ||
            ref.childrenAtRisk !== o.childrenAtRisk ||
            ref.topGPs !== o.top ||
            ref.topRiskChildren !== o.topRiskChildren
          ) {
            distSummaryMismatches++;
          }
        }
        return {
          district: d,
          districtTitle: o.districtTitle,
          region: o.region,
          gps: o.gps,
          top: o.top,
          mid: o.mid,
          low: o.low,
          pctTop: (o.top / o.gps) * 100,
          pctMid: (o.mid / o.gps) * 100,
          pctLow: (o.low / o.gps) * 100,
          children6_15: o.children6_15,
          childrenAtRisk: o.childrenAtRisk,
          topRiskChildren: o.topRiskChildren,
          riskRate: (o.childrenAtRisk / o.children6_15) * 100,
          avgDropout: ref ? ref.avgDropout : o.sumDropout / o.gps,
          avgHardship: o.sumHardship / o.gps,
          avgSocialRank: o.sumSocialRank / o.gps,
          stSharePct: o.sumPop > 0 ? (o.sumStPop / o.sumPop) * 100 : null,
          topCutoffScore: distStatsMap[d] ? distStatsMap[d].topMinScore : null,
          lowCutoffScore: distStatsMap[d] ? distStatsMap[d].lowMaxScore : null,
          leadGP: distStatsMap[d] ? distStatsMap[d].leadGP : null,
          bands: {
            low: o.bands.low,
            moderate: o.bands.moderate,
            high: o.bands.high
          },
          lowBandPct: (o.bands.low / o.gps) * 100,
          modBandPct: (o.bands.moderate / o.gps) * 100,
          highBandPct: (o.bands.high / o.gps) * 100
        };
      });

      store.districtMap = {};
      districtAggs.forEach(function (d) {
        store.districtMap[d.district] = d;
      });

      store.districtAggs = districtAggs;
      store.distSummaryMismatches = distSummaryMismatches;

      // District regression (x = avgHardship, y = riskRate)
      const regX = districtAggs.map(function (d) { return d.avgHardship; });
      const regY = districtAggs.map(function (d) { return d.riskRate; });
      store.districtRegression = U.linearRegression(regX, regY);
    }

    // 6. Parse MGNREGA_by_GP_Maharashtra.csv
    if (parsed.mgnrega && parsed.mgnrega.rows && parsed.mgnrega.rows.length > 0) {
      const mRows = [];
      const matchedRows = [];
      const byTier = {
        'Top priority': { workHh: 0, totalHh: 0, persondays: 0, hh100: 0, count: 0 },
        'Middle': { workHh: 0, totalHh: 0, persondays: 0, hh100: 0, count: 0 },
        'Low priority': { workHh: 0, totalHh: 0, persondays: 0, hh100: 0, count: 0 }
      };
      const byDist = {};
      let totalWorkHh = 0;
      let totalHh = 0;
      let totalPersondays = 0;

      parsed.mgnrega.rows.forEach(function (r) {
        const match = (r['match'] || '').trim();
        const isMatched = match !== '';
        const district = r['District'].trim().toUpperCase();
        const tier = r['Priority level'].trim();
        const row = {
          district: district,
          districtTitle: U.toTitleCase(district),
          region: U.getRegion(district),
          blockTitle: U.toTitleCase(r['Block']),
          gpTitle: U.toTitleCase(r['GP']),
          gpCode: U.normCode(r['GP code']),
          priorityLevel: tier,
          hardshipScore: Number(r['Hardship score']),
          likelyDropout: Number(r['Likely dropout %']),
          matched: isMatched,
          matchType: match,
          totalHh: r['total_hh'] !== '' ? Number(r['total_hh']) : null,
          workHh: r['work_hh'] !== '' ? Number(r['work_hh']) : null,
          persondays: r['persondays'] !== '' ? Number(r['persondays']) : null,
          hh100days: r['hh_100days'] !== '' ? Number(r['hh_100days']) : null,
          pctWork: r['pct_hh_got_work'] !== '' ? Number(r['pct_hh_got_work']) : null,
          persondaysPerHh: r['persondays_per_hh'] !== '' ? Number(r['persondays_per_hh']) : null
        };
        mRows.push(row);

        // Household shares use only GPs with pct_hh_got_work available.
        if (row.pctWork !== null) {
          totalWorkHh += row.workHh;
          totalHh += row.totalHh;
          totalPersondays += row.persondays;
          if (byTier[tier]) {
            byTier[tier].count++;
            byTier[tier].workHh += row.workHh;
            byTier[tier].totalHh += row.totalHh;
            byTier[tier].persondays += row.persondays;
            byTier[tier].hh100 += row.hh100days;
          }
        }

        if (isMatched && row.pctWork !== null) {
          matchedRows.push(row);
          if (!byDist[district]) {
            byDist[district] = {
              district: district,
              districtTitle: row.districtTitle,
              region: row.region,
              matchedGPs: 0,
              topGPs: 0,
              workHh: 0,
              totalHh: 0,
              persondays: 0,
              hh100: 0
            };
          }
          byDist[district].matchedGPs++;
          if (tier === 'Top priority') byDist[district].topGPs++;
          byDist[district].workHh += row.workHh;
          byDist[district].totalHh += row.totalHh;
          byDist[district].persondays += row.persondays;
          byDist[district].hh100 += row.hh100days;
        }
      });

      const tierShares = U.TIER_ORDER.map(function (t) {
        return {
          tier: t,
          count: byTier[t].count,
          totalPctWork: byTier[t].totalHh > 0 ? 100 * byTier[t].workHh / byTier[t].totalHh : 0,
          pooledPersondaysPerHh: byTier[t].workHh > 0 ? byTier[t].persondays / byTier[t].workHh : 0,
          full100Per1000: byTier[t].totalHh > 0 ? 1000 * byTier[t].hh100 / byTier[t].totalHh : 0
        };
      });

      const totalPctWork = totalHh > 0 ? 100 * totalWorkHh / totalHh : 0;
      const stateRiskRate = store.headlineKPIs ? store.headlineKPIs.riskRate : 42.7;

      const districtTable = Object.keys(byDist).sort().map(function (d) {
        const o = byDist[d];
        const distInfo = store.districtMap ? store.districtMap[d] : null;
        const workPct = o.totalHh > 0 ? 100 * o.workHh / o.totalHh : 0;
        const riskRate = distInfo ? distInfo.riskRate : 0;
        const isGap = riskRate > stateRiskRate && workPct < totalPctWork;
        return {
          district: d,
          districtTitle: o.districtTitle,
          region: o.region,
          matchedGPs: o.matchedGPs,
          totalGPs: distInfo ? distInfo.gps : o.matchedGPs,
          topGPs: o.topGPs,
          children6_15: distInfo ? distInfo.children6_15 : 0,
          childrenAtRisk: distInfo ? distInfo.childrenAtRisk : 0,
          riskRate: riskRate,
          workPct: workPct,
          full100Per1000: o.totalHh > 0 ? 1000 * o.hh100 / o.totalHh : 0,
          pooledPersondaysPerHh: o.workHh > 0 ? o.persondays / o.workHh : 0,
          isGap: isGap,
          gapLabel: isGap ? 'Needs more work' : '—'
        };
      });

      store.mgnrega = {
        totalRows: mRows.length,
        matchedCount: matchedRows.length,
        totalPctWork: totalPctWork,
        pooledPersondaysPerHh: totalWorkHh > 0 ? totalPersondays / totalWorkHh : 0,
        over100Count: matchedRows.filter(function (r) { return r.pctWork > 100; }).length,
        matchedRows: matchedRows,
        tierShares: tierShares,
        districtTable: districtTable
      };
    }

    // 7. Parse Crops_by_District_Maharashtra.csv
    if (parsed.crops && parsed.crops.rows && parsed.crops.rows.length > 0) {
      store.crops = parsed.crops.rows.map(function (r) {
        const d = r['District'].trim().toUpperCase();
        return {
          district: d,
          districtTitle: U.toTitleCase(d),
          region: U.getRegion(d),
          gps: Number(r['GPs ranked']),
          children6_15: Number(r['Children 6-15']),
          childrenAtRisk: Number(r['Children at risk']),
          riskRate: Number(r['Risk rate %']),
          totalCropAreaHa: Number(r['Total crop area (ha, avg 2020-23)']),
          cash: Number(r['% area Cash (cotton/sugarcane)']),
          cereals: Number(r['% area Cereals']),
          pulses: Number(r['% area Pulses']),
          oilseeds: Number(r['% area Oilseeds']),
          fiber: Number(r['% area Fiber Crops']),
          drugs: Number(r['% area Drugs And Narcotics'])
        };
      });
    }

    // 8. Yearly Trends (Sections 12–16): UDISE v2, MGNREGA yearly, Crops yearly
    (function buildTrends() {
      const ALL_YEARS = ['2018-19', '2019-20', '2020-21', '2021-22', '2022-23', '2023-24', '2024-25', '2025-26'];
      const LOSS_YEARS = ['2018-19', '2019-20', '2020-21', '2021-22', '2022-23', '2023-24', '2024-25'];
      const MGNREGA_YEARS = ['2018-19', '2019-20', '2020-21', '2021-22', '2022-23', '2023-24', '2024-25'];
      const CROPS_YEARS = ['2018-19', '2019-20', '2020-21', '2021-22', '2022-23'];
      const CORR_YEARS = ['2018-19', '2019-20', '2020-21', '2022-23']; // excl. 2021-22 break

      function numOrNull(v) {
        if (v === undefined || v === null) return null;
        const s = String(v).trim();
        if (!s) return null;
        const n = Number(s);
        return Number.isFinite(n) ? n : null;
      }

      function canonDistKey(name) {
        return String(name || '').trim().toUpperCase();
      }

      const udiseByDist = {};
      const udiseStateByYear = {};
      ALL_YEARS.forEach(function (yr) {
        udiseStateByYear[yr] = {
          year: yr,
          enrolment: 0,
          panelSchools: 0,
          panelEnrolment: 0,
          sumWPrimary: 0,
          wPrimary: 0,
          sumWUpper: 0,
          wUpper: 0,
          sumWSecondary: 0,
          wSecondary: 0,
          sumWOverall: 0,
          wOverall: 0,
          dataBreak: yr === '2021-22',
          method: ''
        };
      });

      let hasUdiseDist = false;
      if (parsed.udiseDistrict && parsed.udiseDistrict.rows) {
        hasUdiseDist = true;
        parsed.udiseDistrict.rows.forEach(function (r) {
          const distKey = canonDistKey(r['district']);
          const yr = String(r['year'] || '').trim();
          if (!distKey || !yr) return;
          const enrol = Number(r['enrolment']) || 0;
          const panelSchools = Number(r['panel_schools']) || 0;
          const panelEnrol = Number(r['panel_enrolment']) || 0;
          const p = numOrNull(r['children_lost_pct_primary']);
          const u = numOrNull(r['children_lost_pct_upper']);
          const s = numOrNull(r['children_lost_pct_secondary']);
          const o = numOrNull(r['children_lost_pct_overall']);
          const dataBreak = Number(r['data_break']) === 1 || yr === '2021-22';
          const method = String(r['method'] || '').trim();

          if (!udiseByDist[distKey]) udiseByDist[distKey] = {};
          udiseByDist[distKey][yr] = {
            district: distKey,
            districtTitle: U.toTitleCase(r['district']),
            year: yr,
            enrolment: enrol,
            panelSchools: panelSchools,
            panelEnrolment: panelEnrol,
            primary: p,
            upper: u,
            secondary: s,
            overall: o,
            dataBreak: dataBreak,
            method: method
          };

          const st = udiseStateByYear[yr];
          if (st) {
            st.enrolment += enrol;
            st.panelSchools += panelSchools;
            st.panelEnrolment += panelEnrol;
            if (dataBreak) st.dataBreak = true;
            if (!st.method && method) st.method = method;
            if (panelEnrol > 0) {
              if (p !== null) { st.sumWPrimary += p * panelEnrol; st.wPrimary += panelEnrol; }
              if (u !== null) { st.sumWUpper += u * panelEnrol; st.wUpper += panelEnrol; }
              if (s !== null) { st.sumWSecondary += s * panelEnrol; st.wSecondary += panelEnrol; }
              if (o !== null) { st.sumWOverall += o * panelEnrol; st.wOverall += panelEnrol; }
            }
          }
        });
      }

      const udiseState = {};
      ALL_YEARS.forEach(function (yr) {
        const st = udiseStateByYear[yr];
        udiseState[yr] = {
          year: yr,
          enrolment: st.enrolment,
          panelSchools: st.panelSchools,
          panelEnrolment: st.panelEnrolment,
          primary: st.wPrimary > 0 ? st.sumWPrimary / st.wPrimary : null,
          upper: st.wUpper > 0 ? st.sumWUpper / st.wUpper : null,
          secondary: st.wSecondary > 0 ? st.sumWSecondary / st.wSecondary : null,
          overall: st.wOverall > 0 ? st.sumWOverall / st.wOverall : null,
          dataBreak: st.dataBreak,
          method: st.method
        };
      });

      // UDISE tiers
      const udiseTiers = { High: {}, Medium: {}, Low: {} };
      let hasUdiseTier = false;
      if (parsed.udiseTier && parsed.udiseTier.rows) {
        hasUdiseTier = true;
        parsed.udiseTier.rows.forEach(function (r) {
          const tier = String(r['tier'] || '').trim();
          const yr = String(r['year'] || '').trim();
          if (!udiseTiers[tier] || !yr) return;
          udiseTiers[tier][yr] = {
            tier: tier,
            year: yr,
            enrolment: Number(r['enrolment']) || 0,
            panelSchools: Number(r['panel_schools']) || 0,
            panelEnrolment: Number(r['panel_enrolment']) || 0,
            overall: numOrNull(r['children_lost_pct_overall']),
            dataBreak: Number(r['data_break']) === 1 || yr === '2021-22',
            method: String(r['method'] || '').trim()
          };
        });
      }

      // MGNREGA yearly
      const mgnregaByDist = {};
      const mgnregaState = {};
      MGNREGA_YEARS.forEach(function (yr) {
        mgnregaState[yr] = { year: yr, seccTotalHh: 0, workHh: 0, persondays: 0, pctWork: null, pdPerHh: null };
      });
      let hasMgnregaYear = false;
      if (parsed.mgnregaYear && parsed.mgnregaYear.rows) {
        hasMgnregaYear = true;
        parsed.mgnregaYear.rows.forEach(function (r) {
          const distKey = canonDistKey(r['district']);
          const yr = String(r['year'] || '').trim();
          if (!distKey || !yr) return;
          const seccHh = Number(r['secc_total_hh']) || 0;
          const workHh = Number(r['work_hh']) || 0;
          const persondays = Number(r['persondays']) || 0;
          const pctWork = numOrNull(r['pct_hh_got_work']);
          const pdPerHh = numOrNull(r['persondays_per_hh']);
          if (!mgnregaByDist[distKey]) mgnregaByDist[distKey] = {};
          mgnregaByDist[distKey][yr] = {
            district: distKey,
            year: yr,
            seccTotalHh: seccHh,
            workHh: workHh,
            persondays: persondays,
            pctWork: pctWork,
            pdPerHh: pdPerHh
          };
          const st = mgnregaState[yr];
          if (st) {
            st.seccTotalHh += seccHh;
            st.workHh += workHh;
            st.persondays += persondays;
          }
        });
        MGNREGA_YEARS.forEach(function (yr) {
          const st = mgnregaState[yr];
          if (st.seccTotalHh > 0) {
            st.pctWork = (st.workHh / st.seccTotalHh) * 100;
            st.pdPerHh = st.persondays / st.seccTotalHh;
          }
        });
      }

      // Crops yearly
      const cropsByDist = {};
      const cropsState = {};
      CROPS_YEARS.forEach(function (yr) {
        cropsState[yr] = {
          year: yr,
          totalArea: 0,
          sumCotton: 0,
          sumSugarcane: 0,
          sumCereals: 0,
          sumPulses: 0,
          sumOilseeds: 0,
          pct_cotton: null,
          pct_sugarcane: null,
          pct_cereals: null,
          pct_pulses: null,
          pct_oilseeds: null
        };
      });
      let hasCropsYear = false;
      if (parsed.cropsYear && parsed.cropsYear.rows) {
        hasCropsYear = true;
        parsed.cropsYear.rows.forEach(function (r) {
          const distKey = canonDistKey(r['district']);
          const yr = String(r['year'] || '').trim();
          if (!distKey || !yr) return;
          const totalArea = Number(r['total_area_ha']) || 0;
          const pctCotton = numOrNull(r['pct_cotton']);
          const pctSugar = numOrNull(r['pct_sugarcane']);
          const pctCereals = numOrNull(r['pct_cereals']);
          const pctPulses = numOrNull(r['pct_pulses']);
          const pctOil = numOrNull(r['pct_oilseeds']);
          if (!cropsByDist[distKey]) cropsByDist[distKey] = {};
          cropsByDist[distKey][yr] = {
            district: distKey,
            year: yr,
            totalArea: totalArea,
            pct_cotton: pctCotton,
            pct_sugarcane: pctSugar,
            pct_cereals: pctCereals,
            pct_pulses: pctPulses,
            pct_oilseeds: pctOil
          };
          const st = cropsState[yr];
          if (st && totalArea > 0) {
            st.totalArea += totalArea;
            if (pctCotton !== null) st.sumCotton += pctCotton * totalArea;
            if (pctSugar !== null) st.sumSugarcane += pctSugar * totalArea;
            if (pctCereals !== null) st.sumCereals += pctCereals * totalArea;
            if (pctPulses !== null) st.sumPulses += pctPulses * totalArea;
            if (pctOil !== null) st.sumOilseeds += pctOil * totalArea;
          }
        });
        CROPS_YEARS.forEach(function (yr) {
          const st = cropsState[yr];
          if (st.totalArea > 0) {
            st.pct_cotton = st.sumCotton / st.totalArea;
            st.pct_sugarcane = st.sumSugarcane / st.totalArea;
            st.pct_cereals = st.sumCereals / st.totalArea;
            st.pct_pulses = st.sumPulses / st.totalArea;
            st.pct_oilseeds = st.sumOilseeds / st.totalArea;
          }
        });
      }

      // District comparison & correlation summaries (never using 2021-22 break year)
      const districtSummaries = (store.districtAggs || []).map(function (d) {
        const uMap = udiseByDist[d.district] || {};
        const mMap = mgnregaByDist[d.district] || {};
        const cMap = cropsByDist[d.district] || {};

        let sumW6 = 0, w6 = 0;
        LOSS_YEARS.forEach(function (yr) {
          if (yr === '2021-22') return;
          const row = uMap[yr];
          if (row && !row.dataBreak && row.overall !== null && row.panelEnrolment > 0) {
            sumW6 += row.overall * row.panelEnrolment;
            w6 += row.panelEnrolment;
          }
        });

        let sumW4 = 0, w4 = 0;
        let sumWorkHh4 = 0, sumSeccHh4 = 0;
        let sumArea4 = 0;
        const sumCrop4 = { pct_cotton: 0, pct_sugarcane: 0, pct_cereals: 0, pct_pulses: 0, pct_oilseeds: 0 };

        CORR_YEARS.forEach(function (yr) {
          const uRow = uMap[yr];
          if (uRow && !uRow.dataBreak && uRow.overall !== null && uRow.panelEnrolment > 0) {
            sumW4 += uRow.overall * uRow.panelEnrolment;
            w4 += uRow.panelEnrolment;
          }
          const mRow = mMap[yr];
          if (mRow && mRow.seccTotalHh > 0) {
            sumWorkHh4 += mRow.workHh;
            sumSeccHh4 += mRow.seccTotalHh;
          }
          const cRow = cMap[yr];
          if (cRow && cRow.totalArea > 0) {
            sumArea4 += cRow.totalArea;
            Object.keys(sumCrop4).forEach(function (ck) {
              if (cRow[ck] !== null) sumCrop4[ck] += cRow[ck] * cRow.totalArea;
            });
          }
        });

        const avgCrops4 = {};
        Object.keys(sumCrop4).forEach(function (ck) {
          avgCrops4[ck] = sumArea4 > 0 ? sumCrop4[ck] / sumArea4 : null;
        });

        return {
          district: d.district,
          districtTitle: d.districtTitle,
          region: d.region,
          children6_15: d.children6_15,
          seccRiskRate: d.riskRate,
          avgLoss6: w6 > 0 ? sumW6 / w6 : null,
          avgLoss4: w4 > 0 ? sumW4 / w4 : null,
          avgMgnregaWork4: sumSeccHh4 > 0 ? (sumWorkHh4 / sumSeccHh4) * 100 : null,
          avgCrops4: avgCrops4
        };
      });

      // Add SECC rank (1 = highest riskRate) and UDISE rank (1 = highest 6-year non-break avgLoss6)
      const bySecc = districtSummaries.slice().sort(function (a, b) { return b.seccRiskRate - a.seccRiskRate; });
      bySecc.forEach(function (item, idx) { item.seccRank = idx + 1; });

      const byUdise = districtSummaries
        .filter(function (d) { return d.avgLoss6 !== null; })
        .sort(function (a, b) { return b.avgLoss6 - a.avgLoss6; });
      byUdise.forEach(function (item, idx) { item.udiseRank = idx + 1; });

      store.trends = {
        allYears: ALL_YEARS,
        lossYears: LOSS_YEARS,
        mgnregaYears: MGNREGA_YEARS,
        cropsYears: CROPS_YEARS,
        corrYears: CORR_YEARS,
        hasUdiseDistrict: hasUdiseDist,
        hasUdiseTier: hasUdiseTier,
        hasMgnregaYear: hasMgnregaYear,
        hasCropsYear: hasCropsYear,
        udiseState: udiseState,
        udiseByDist: udiseByDist,
        udiseTiers: udiseTiers,
        class10Estimates: parsed.udiseClass10 ? parsed.udiseClass10.rows.map(function (r) {
          return { year: r.year.trim(), High: numOrNull(r.High), Medium: numOrNull(r.Medium), Low: numOrNull(r.Low), All: numOrNull(r.All) };
        }) : null,
        districtClass10Estimates: parsed.udiseDistrictClass10 ? parsed.udiseDistrictClass10.rows.map(function (r) {
          const values = {};
          LOSS_YEARS.filter(function (year) { return year !== '2021-22'; }).forEach(function (year) {
            values[year] = r[year] === 'None*' ? 'None*' : numOrNull(r[year]);
          });
          return {
            district: canonDistKey(r.district), districtTitle: U.toTitleCase(r.district),
            values: values, average: numOrNull(r.average), rank: numOrNull(r.rank)
          };
        }) : null,
        districtClass10All: parsed.udiseDistrictClass10All ? parsed.udiseDistrictClass10All.rows.map(function (r) {
          return { district: canonDistKey(r.district), year: r.year.trim(), missing: numOrNull(r.children_missing_class10_pct) };
        }) : null,
        climate: parsed.climate ? parsed.climate.rows.map(function (r) {
          return {
            district: canonDistKey(r.district),
            year: r.year.trim(),
            rainfall: numOrNull(r.rainfall_mm),
            rainVsNormal: numOrNull(r.rainfall_departure_pct),
            hotDays: numOrNull(r.days_above_40c),
            tmax: numOrNull(r.tmax_mean_c),
            tmaxNearest: Number(r.tmax_nearest_cell) === 1,
            tminNearest: Number(r.tmin_nearest_cell) === 1
          };
        }) : null,
        rainfedLand: parsed.rainfedLand ? parsed.rainfedLand.rows.map(function (r) {
          return { district: canonDistKey(r.district), rainfedPct: numOrNull(r.rainfed_pct) };
        }) : null,
        mgnregaState: mgnregaState,
        mgnregaByDist: mgnregaByDist,
        cropsState: cropsState,
        cropsByDist: cropsByDist,
        districtSummaries: districtSummaries
      };
    })();

    return store;
  }

  function runControlAudit(store) {
    const kpi = store.headlineKPIs;
    const checks = [];

    if (kpi) {
      checks.push({
        label: 'GPs ranked (SECC_GP_Ranking.csv)',
        expected: '27,665',
        actual: U.formatIndianNumber(kpi.gpCount),
        pass: kpi.gpCount === 27665
      });
      checks.push({
        label: 'Districts',
        expected: '34',
        actual: String(kpi.districtCount),
        pass: kpi.districtCount === 34
      });
      checks.push({
        label: 'Blocks (district-block pairs)',
        expected: '351',
        actual: String(kpi.blockCount),
        pass: kpi.blockCount === 351
      });
      checks.push({
        label: 'Children 6–15',
        expected: '1,16,02,940',
        actual: U.formatIndianNumber(kpi.childrenTotal),
        pass: kpi.childrenTotal === 11602940
      });
      checks.push({
        label: 'Children at risk',
        expected: '49,52,477 (42.7%)',
        actual: U.formatIndianNumber(kpi.childrenAtRisk) + ' (' + kpi.riskRate.toFixed(1) + '%)',
        pass: kpi.childrenAtRisk === 4952477
      });
      checks.push({
        label: 'Vulnerability levels (High / Medium / Low)',
        expected: '5,517 / 16,631 / 5,517',
        actual:
          U.formatIndianNumber(kpi.topGPs) + ' / ' +
          U.formatIndianNumber(kpi.midGPs) + ' / ' +
          U.formatIndianNumber(kpi.lowGPs),
        pass: kpi.topGPs === 5517 && kpi.midGPs === 16631 && kpi.lowGPs === 5517
      });
      checks.push({
        label: 'District Summary validation mismatches',
        expected: '0',
        actual: String(store.distSummaryMismatches),
        pass: store.distSummaryMismatches === 0
      });
      const regBandSum = (store.regionAggs || []).reduce(function (acc, r) {
        return acc + r.bands.low + r.bands.moderate + r.bands.high;
      }, 0);
      const distBandSum = (store.districtAggs || []).reduce(function (acc, d) {
        return acc + d.bands.low + d.bands.moderate + d.bands.high;
      }, 0);
      checks.push({
        label: 'Risk bands sum (regions & districts)',
        expected: '27,665 / 27,665',
        actual: U.formatIndianNumber(regBandSum) + ' / ' + U.formatIndianNumber(distBandSum),
        pass: regBandSum === 27665 && distBandSum === 27665
      });
    } else {
      checks.push({
        label: 'SECC_GP_Ranking.csv loaded',
        expected: '27,665 rows',
        actual: store.errors.ranking || 'Failed',
        pass: false
      });
    }

    if (store.mgnrega) {
      checks.push({
        label: 'MGNREGA matched GPs',
        expected: '27,466 of 27,665',
        actual:
          U.formatIndianNumber(store.mgnrega.matchedCount) + ' of ' +
          U.formatIndianNumber(store.mgnrega.totalRows),
        pass: store.mgnrega.matchedCount === 27466 && store.mgnrega.totalRows === 27665
      });
    } else {
      checks.push({
        label: 'MGNREGA matched GPs',
        expected: '27,466 of 27,665',
        actual: store.errors.mgnrega || 'Not loaded',
        pass: false
      });
    }

    // Console Verification Output
    console.group('Maharashtra Dropout Dashboard — Control Totals Verification');
    checks.forEach(function (c) {
      const status = c.pass ? 'PASS' : 'FAIL';
      const fn = c.pass ? console.log : console.error;
      fn('[' + status + '] ' + c.label + ': actual=' + c.actual + ' | expected=' + c.expected);
    });
    console.groupEnd();

    return checks;
  }

  global.FolioData = {
    loadAllData: loadAllData
  };
})(window);
