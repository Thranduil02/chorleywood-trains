#!/usr/bin/env node
// Builds the Chiltern timetables for every station and writes chiltern.json (run by the GitHub Action).
// Walks TfL's journey planner exactly as the app does, but slowly and from a server, then the app just downloads the result.
// Env: TFL_KEY (optional but recommended), OUT (default chiltern.json), PREV (optional path to the previous file), DAYS (default 4),
//      TFL_BASE (testing only), GAP_MS (testing only)
'use strict';
const fs = require('fs');
const C = require('../core.js');
const ID = C.ID;

const BASE = process.env.TFL_BASE || 'https://api.tfl.gov.uk';
const KEY = process.env.TFL_KEY || '';
const GAP = process.env.GAP_MS != null ? +process.env.GAP_MS : (KEY ? 400 : 1500);
const DAYS = +(process.env.DAYS || 4);
const OUT = process.env.OUT || 'chiltern.json';
const STN = { CLW: ID.CLW_RAIL, CFO: ID.CFO_RAIL, RIC: ID.RKW_RAIL, AMR: ID.AMR_RAIL };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJ(from, to, ymd, hhmm) {
  const q = new URLSearchParams({ mode: 'national-rail', date: ymd, time: hhmm, timeIs: 'Departing' });
  if (KEY) q.set('app_key', KEY);
  const url = `${BASE}/Journey/JourneyResults/${from}/to/${to}?${q}`;
  const waits = [0, 5000, 15000, 30000, 60000, 60000];
  for (let n = 0; ; n++) {
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 30000);
      const r = await fetch(url, { signal: ctl.signal }).finally(() => clearTimeout(t));
      if (r.status === 404) return { journeys: [] }; // "no journey found"
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      await sleep(GAP);
      return j;
    } catch (e) {
      if (n >= waits.length - 1) throw e;
      console.log(`  retry ${n + 1} (${e.message || e})`);
      await sleep(waits[n + 1]);
    }
  }
}

(async () => {
  let prev = null;
  try { if (process.env.PREV && fs.existsSync(process.env.PREV)) prev = JSON.parse(fs.readFileSync(process.env.PREV, 'utf8')); } catch (e) { /* ignore */ }
  const today = C.londonNow(Date.now());
  const dates = []; for (let i = 0; i < DAYS; i++) dates.push(C.dateAdd(today.date, i));
  const out = { v: 1, generatedAt: Date.now(), generatedLondon: today.date + ' ' + C.fmt(today.minutes), stations: {}, errors: [] };
  let ok = 0, bad = 0;
  for (const k of Object.keys(STN)) {
    out.stations[k] = { toLondon: {}, toChorley: {} };
    const dirs = [['toLondon', STN[k], ID.MYB_RAIL], ['toChorley', ID.MYB_RAIL, STN[k]]];
    for (const [dk, from, to] of dirs) {
      for (const date of dates) {
        try {
          const trains = await C.buildDay((ymd, hm) => getJ(from, to, ymd, hm), date);
          out.stations[k][dk][date] = { hash: C.hash(JSON.stringify(trains)), trains };
          ok++; console.log(`${k} ${dk} ${date}: ${trains.length} trains`);
        } catch (e) {
          bad++; out.errors.push(`${k} ${dk} ${date}: ${e.message || e}`);
          console.log(`${k} ${dk} ${date} FAILED: ${e.message || e}`);
          const old = prev && prev.stations && prev.stations[k] && prev.stations[k][dk] && prev.stations[k][dk][date];
          if (old) { out.stations[k][dk][date] = old; console.log('  kept previous copy'); }
        }
      }
    }
  }
  if (!ok) { console.error('nothing built'); process.exit(1); }
  fs.writeFileSync(OUT, JSON.stringify(out));
  console.log(`done: ${ok} days built, ${bad} failed, ${(fs.statSync(OUT).size / 1024).toFixed(1)} KB`);
})().catch((e) => { console.error(e); process.exit(1); });
