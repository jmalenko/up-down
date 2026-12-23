// Testy detekce naklánění (tilt-detector.js).
//
// Spuštění z kořene projektu:   node --test
//
// Testy simulují signál ze senzoru (vyhlazené rampy + šum, 60 Hz) a kontrolují CHOVÁNÍ
// detektoru: kdy se pohyb ohlásí a kdy ne. Nepoužívají reálná data z telefonu, takže
// zelené testy neznamenají, že to bude fungovat na každém telefonu; jsou tu proto, aby se
// při ladění prahů nerozbil žádný z dříve vyřešených případů.
//
// Úhly jsou ve stupních od středu (svisle u čela = 0°), kladné = nahoru, záporné = dolů.
// Prahy v testech mají rezervu, takže drobné ladění `upDeg` / `downDeg` je nerozbije;
// výrazná změna (třeba na 60°) ano, a to je správně.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createTiltDetector } = require('../tilt-detector.js');

const STEP_MS = 1000 / 60;
const RAD = Math.PI / 180;

// opakovatelný "náhodný" šum
function makeRng(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5;
}

// profile: seznam kroků
//   { ms, to }       lineární změna úhlu na `to` stupňů za `ms` ms
//   { spike: [ms, úhel] }  surová špička (např. zrychlení při prudkém zastavení)
// Před profilem se střed 1 s učí na úhlu `startDeg` (jako odpočet 3-2-1 před kolem).
function simulate(profile, { startDeg = 0, noiseG = 0.02, options, graceMs = 400 } = {}) {
  const rng = makeRng(7);
  const detector = createTiltDetector(options);
  const noise = () => rng() * 2 * noiseG;
  const sample = (deg) => Math.sin(deg * RAD) + noise();

  let t = 0;
  for (let i = 0; i < 60; i++) {
    t += STEP_MS;
    detector.update(t, sample(startDeg), false); // mimo hru: učí střed
  }
  detector.reset(t, graceMs);

  const t0 = t;
  const events = [];
  let center = startDeg;
  let minCenter = Infinity;
  let maxCenter = -Infinity;
  const feed = (deg) => {
    t += STEP_MS;
    const r = detector.update(t, sample(deg), true);
    center = r.center;
    minCenter = Math.min(minCenter, r.center);
    maxCenter = Math.max(maxCenter, r.center);
    if (r.dir) events.push({ dir: r.dir, t: Math.round(t - t0) });
  };

  let deg = startDeg;
  for (const step of profile) {
    if (step.spike) {
      const [ms, spikeDeg] = step.spike;
      for (let i = 0; i < ms / STEP_MS; i++) feed(spikeDeg);
      continue;
    }
    const n = Math.max(1, Math.round(step.ms / STEP_MS));
    const from = deg;
    for (let i = 1; i <= n; i++) feed(from + ((step.to - from) * i) / n);
    deg = step.to;
  }
  return { dirs: events.map((e) => e.dir), events, center, minCenter, maxCenter };
}

// jedno záměrné naklonění: nájezd, chvilka na vrcholu, návrat
const tilt = (peakDeg, backDeg = 0) => [
  { ms: 250, to: peakDeg },
  { ms: 150, to: peakDeg },
  { ms: 250, to: backDeg },
];
const rest = (ms, deg = 0) => ({ ms, to: deg });

// ---------------------------------------------------------------- základní chování

test('v klidu se šumem se nic neohlásí', () => {
  const r = simulate([rest(5000)], { noiseG: 0.04 });
  assert.deepEqual(r.dirs, []);
});

test('naklonění nahoru se ohlásí právě jednou', () => {
  const r = simulate([rest(1000), ...tilt(60), rest(1500)]);
  assert.deepEqual(r.dirs, ['up']);
});

test('naklonění dolů se ohlásí právě jednou', () => {
  const r = simulate([rest(1000), ...tilt(-70), rest(1500)]);
  assert.deepEqual(r.dirs, ['down']);
});

test('střídání nahoru a dolů se ohlásí ve správném pořadí', () => {
  const r = simulate([rest(1000), ...tilt(60), rest(500), ...tilt(-70), rest(800)]);
  assert.deepEqual(r.dirs, ['up', 'down']);
});

test('střed se učí mimo hru: telefon držený nakloněný o 25° funguje stejně', () => {
  const r = simulate([rest(1000, 25), ...tilt(25 + 60, 25), rest(1500, 25)], { startDeg: 25 });
  assert.deepEqual(r.dirs, ['up']);
});

// ---------------------------------------------------------------- dolů je těžší než nahoru

test('mírné naklonění dolů (-25°) neodmítne slovo', () => {
  const r = simulate([rest(1000), ...tilt(-25), rest(1000)]);
  assert.deepEqual(r.dirs, []);
});

test('stejně velké naklonění, které stačí nahoru, dolů nestačí', () => {
  // 40° nahoru (se zdržením na vrcholu) se hlásí, 40° dolů ne
  const up = simulate([rest(1000), { ms: 300, to: 48 }, { ms: 300, to: 48 }, rest(300), rest(800)]);
  const down = simulate([rest(1000), { ms: 300, to: -40 }, { ms: 300, to: -40 }, rest(300), rest(800)]);
  assert.deepEqual(up.dirs, ['up']);
  assert.deepEqual(down.dirs, []);
});

// ---------------------------------------------------------------- návrat do polohy

test('přestřelení na druhou stranu při návratu se nepočítá jako opačný pohyb', () => {
  // surová špička ze zrychlení při prudkém zastavení telefonu ve svislé poloze
  const r = simulate([rest(1000), ...tilt(60), { spike: [90, -30] }, rest(150), rest(1500)]);
  assert.deepEqual(r.dirs, ['up']);
});

test('návrat dolů s přestřelením nahoru neohlásí "uhodnuto"', () => {
  const r = simulate([rest(1000), ...tilt(-70), { spike: [90, 30] }, rest(150), rest(1500)]);
  assert.deepEqual(r.dirs, ['down']);
});

// ---------------------------------------------------------------- opakování pohybu

for (const pauseMs of [1, 100, 300, 800]) {
  test(`opakované naklonění nahoru po návratu (pauza ${pauseMs} ms) se ohlásí podruhé`, () => {
    const r = simulate([rest(1000), ...tilt(60), rest(pauseMs), ...tilt(60), rest(1000)]);
    assert.deepEqual(r.dirs, ['up', 'up']);
  });
}

test('po návratu jen na 15° nad střed se další pohyb nahoru zachytí', () => {
  const r = simulate([rest(1000), ...tilt(60, 15), rest(700, 15), ...tilt(60, 15), rest(1000, 15)]);
  assert.deepEqual(r.dirs, ['up', 'up']);
});

test('střed se při pohybu ani po krátkém klidu nepřesouvá', () => {
  const r = simulate([rest(1000), ...tilt(60, 15), rest(700, 15), ...tilt(60, 15), rest(1000, 15)]);
  assert.ok(r.maxCenter < 3, `střed ujel až na ${r.maxCenter.toFixed(1)}°`);
  assert.ok(r.minCenter > -3, `střed ujel až na ${r.minCenter.toFixed(1)}°`);
});

test('dlouhý úplný klid (>2,5 s) je záchrana: střed se přesune na novou polohu', () => {
  // po uhodnutí telefon zůstane nakloněný o 30°; po klidu se tam střed přesune
  const r = simulate([rest(1000), ...tilt(60, 30), rest(3500, 30)]);
  assert.deepEqual(r.dirs, ['up']);
  assert.ok(Math.abs(r.center - 30) < 3, `střed je ${r.center.toFixed(1)}°, čekáno ~30°`);
});

// ---------------------------------------------------------------- chvění u hranice

for (const [centerDeg, amp, hz] of [[40, 5, 2], [40, 10, 3], [45, 10, 3], [-50, 10, 3], [-50, 15, 2]]) {
  test(`chvění kolem prahu (${centerDeg}° ±${amp}°, ${hz} Hz) nehlásí opakovaně`, () => {
    // nejdřív klid u středu, pak telefon "visí" u hranice a chvěje se
    const profile = [rest(1000)];
    const swings = 4000 / (1000 / hz / 2);
    for (let i = 0; i < swings; i++) profile.push({ ms: 1000 / hz / 2, to: centerDeg + (i % 2 ? amp : -amp) });
    const r = simulate(profile);
    assert.ok(r.dirs.length <= 1, `ohlášeno ${r.dirs.length}×: ${r.dirs.join(',')}`);
  });
}

// ---------------------------------------------------------------- citlivost a ostatní

test('krátká špička v klidu (70 ms, např. ze zrychlení při škubnutí) se nehlásí', () => {
  // Bez vyhlazení by surová hodnota byla nad prahem dost dlouho na potvrzení (40 ms).
  // Špičky kratší než ~55 ms neprojdou ani bez vyhlazení (potvrzení), delší než ~90 ms
  // už jsou záměrný pohyb; proto 70 ms.
  const r = simulate([rest(1000), { spike: [70, 70] }, rest(1000)]);
  assert.deepEqual(r.dirs, []);
});

test('pomalé ujíždění telefonu (6° za 6 s) nic neohlásí', () => {
  const r = simulate([rest(6000, 6)]);
  assert.deepEqual(r.dirs, []);
});

test('rychlý švih nahoru s vrcholem 65° se zachytí i bez zastavení na vrcholu', () => {
  const r = simulate([rest(1000), { ms: 120, to: 65 }, { ms: 120, to: 0 }, rest(1000)]);
  assert.deepEqual(r.dirs, ['up']);
});

test('slabé naklonění nahoru (25°) se nezachytí', () => {
  const r = simulate([rest(1000), ...tilt(25), rest(1000)]);
  assert.deepEqual(r.dirs, []);
});

test('pohyb, který celý proběhne během odkladu po startu kola (400 ms), se nehlásí', () => {
  // nájezd 100 ms + vrchol 50 ms + návrat 100 ms = 250 ms < 400 ms
  const r = simulate([{ ms: 100, to: 70 }, { ms: 50, to: 70 }, { ms: 100, to: 0 }, rest(1500)], { graceMs: 400 });
  assert.deepEqual(r.dirs, []);
});

test('pohyb po uplynutí odkladu po startu kola se hlásí', () => {
  const r = simulate([rest(600), ...tilt(60), rest(1000)], { graceMs: 400 });
  assert.deepEqual(r.dirs, ['up']);
});

test('mimo hru (active = false) detektor nic nehlásí, jen učí střed', () => {
  const d = createTiltDetector();
  let t = 0;
  let reported = 0;
  for (let i = 0; i < 120; i++) {
    t += STEP_MS;
    const deg = i < 60 ? 0 : 70;
    if (d.update(t, Math.sin(deg * RAD), false).dir) reported++;
  }
  assert.equal(reported, 0);
});
