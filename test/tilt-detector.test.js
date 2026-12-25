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
function simulate(profile, { startDeg = 0, noiseG = 0.02, options } = {}) {
  const rng = makeRng(7);
  const detector = createTiltDetector(options);
  const noise = () => rng() * 2 * noiseG;
  const sample = (deg) => Math.sin(deg * RAD) + noise();

  let t = 0;
  for (let i = 0; i < 60; i++) {
    t += STEP_MS;
    detector.update(t, sample(startDeg), 'calibrate'); // poslední sekunda odpočtu: nastavuje střed
  }
  detector.reset();

  const t0 = t;
  const events = [];
  let center = startDeg;
  let minCenter = Infinity;
  let maxCenter = -Infinity;
  const feed = (deg) => {
    t += STEP_MS;
    const r = detector.update(t, sample(deg), 'active');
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

test('střed se nastaví v režimu calibrate: telefon držený nakloněný o 25° funguje stejně', () => {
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

test('střed sleduje i gesto, ale jen zčásti: při gestu o 60° ujede nejvýš o 30 % (18°)', () => {
  // Cena za to, že se střed pohybuje vždy: gesto musí být o něco větší než práh. Když by střed
  // ujížděl víc, gesta o rozumné velikosti by se přestala zachytávat.
  const r = simulate([rest(1000), { ms: 250, to: 60 }, { ms: 150, to: 60 }, { ms: 250, to: 0 }]);
  assert.ok(r.maxCenter > 3, `střed se při gestu skoro nepohnul (${r.maxCenter.toFixed(1)}°), ale měl by sledovat telefon`);
  assert.ok(r.maxCenter < 18, `střed ujel při gestu až na ${r.maxCenter.toFixed(1)}° (víc než 30 % z 60°)`);
});

test('střed se přibližuje k telefonu rychlostí k: po 3 s v nové poloze zbývá ~10 % vzdálenosti', () => {
  const k = createTiltDetector().options.centerFollowPerSec;
  // posun o 20° trvá 300 ms (v průměru polovinu z toho už je v nové poloze), pak 3 s držení
  const expected = 20 * (1 - Math.exp(-k * 3.15));
  const r = simulate([rest(1000), { ms: 300, to: 20 }, rest(3000, 20)]);
  assert.ok(Math.abs(r.center - expected) < 1.5, `střed ${r.center.toFixed(1)}°, čekáno ~${expected.toFixed(1)}°`);
  assert.ok(20 - r.center < 4, `po 3 s zbývá ${(20 - r.center).toFixed(1)}° z 20°`);
});

test('rychlost měření senzoru výsledek neovlivní: 20, 30 a 60 Hz dají skoro stejný střed', () => {
  const centerAfter = (hz) => {
    const d = createTiltDetector();
    const step = 1000 / hz;
    let t = 0;
    for (let i = 0; i < hz; i++) { t += step; d.update(t, 0, 'calibrate'); }
    d.reset();
    let last;
    for (let i = 0; i < 2 * hz; i++) { t += step; last = d.update(t, Math.sin(20 * RAD), 'active'); } // 2 s na 20°
    return last.center;
  };
  const [c20, c30, c60] = [centerAfter(20), centerAfter(30), centerAfter(60)];
  assert.ok(Math.abs(c20 - c60) < 0.5 && Math.abs(c30 - c60) < 0.5, `20 Hz ${c20.toFixed(2)}°, 30 Hz ${c30.toFixed(2)}°, 60 Hz ${c60.toFixed(2)}°`);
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

test('krátká špička v klidu (70 ms, 40°, např. ze zrychlení při škubnutí) se nehlásí', () => {
  // Bez vyhlazení by surová hodnota (40°) byla nad prahem (25°) dost dlouho na potvrzení (40 ms).
  // Špičky kratší než ~55 ms neprojdou ani bez vyhlazení (potvrzení); proto 70 ms.
  const r = simulate([rest(1000), { spike: [70, 40] }, rest(1000)]);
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

test('pohyb hned po startu kola se hlásí (žádná ochranná prodleva)', () => {
  const r = simulate([{ ms: 250, to: 60 }, { ms: 150, to: 60 }, { ms: 250, to: 0 }, rest(800)]);
  assert.deepEqual(r.dirs, ['up']);
});

// ---------------------------------------------------------------- střed se ve hře stále posouvá

test('publikum na zemi (střed -45°): gesto dolů a nahoru se zachytí', () => {
  // hranice "dolů" by bez zkrácení padla na -90°, kam se telefon nedá dostat
  // (střed sleduje gesto, proto nahoru o 50° místo 40°: viz test o posunu středu při gestu)
  const down = simulate([rest(1000, -45), ...tilt(-85, -45), rest(1000, -45)], { startDeg: -45 });
  const up = simulate([rest(1000, -45), ...tilt(5, -45), rest(1000, -45)], { startDeg: -45 });
  assert.deepEqual(down.dirs, ['down']);
  assert.deepEqual(up.dirs, ['up']);
});

test('hranice se zkracují, aby nepadly za limitDeg', () => {
  const o = createTiltDetector().options;
  const boundsAt = (centerDeg) => {
    const d = createTiltDetector();
    const clock = { t: 0 };
    return drive(d, clock, 'calibrate', 1000, () => centerDeg).last;
  };
  const standing = boundsAt(0);                  // stojící publikum: plné vzdálenosti
  assert.ok(Math.abs(standing.upAt - o.upDeg) < 1 && Math.abs(standing.downAt + o.downDeg) < 1);
  const floor = boundsAt(-40);                   // publikum na zemi (kraj povoleného středu): "dolů" na limit
  assert.ok(Math.abs(floor.downAt + o.limitDeg) < 1, `downAt ${floor.downAt}`);
  const up = boundsAt(40);                       // opačný kraj: "nahoru" 25° nad středem = 65° (limit 70° ještě nepřekročen)
  assert.ok(Math.abs(up.upAt - Math.min(40 + o.upDeg, o.limitDeg)) < 1, `upAt ${up.upAt}`);
  // vzdálenost hranice nikdy nepadne pod limitDeg - centerLimitDeg
  assert.ok(floor.center - floor.downAt >= o.limitDeg - o.centerLimitDeg - 1);
});

test('střed nikdy nepřesáhne ±40°: ani při kalibraci, ani při sledování telefonu', () => {
  const o = createTiltDetector().options;
  const centerAfterCalibrate = (deg) => {
    const d = createTiltDetector();
    return drive(d, { t: 0 }, 'calibrate', 1000, () => deg).last.center;
  };
  assert.ok(Math.abs(centerAfterCalibrate(65) - o.centerLimitDeg) < 0.5);
  assert.ok(Math.abs(centerAfterCalibrate(-65) + o.centerLimitDeg) < 0.5);
  // sledování: telefon odpočívá na -60° 10 s
  const r = simulate([rest(1000), { ms: 300, to: -60 }, rest(10000, -60)]);
  assert.ok(r.minCenter >= -o.centerLimitDeg - 0.01, `střed ${r.minCenter.toFixed(1)}°`);
});

test('po 3 s v nové poloze je střed (skoro) na nové poloze', () => {
  // hráč přenese držení o 20°, telefonem se přitom pořád trochu chvěje (šum)
  const r = simulate([rest(1000), { ms: 300, to: 20 }, rest(3500, 20)]);
  assert.ok(Math.abs(r.center - 20) < 2, `střed ${r.center.toFixed(1)}°, čekáno ~20°`);
});

test('střed se posouvá i při velkém přenesení držení (35°), ne jen v blízkém okolí', () => {
  // posun o 35° (pod prahem, takže nevznikne žádný pohyb) střed dožene a pak se dál posouvá
  const r = simulate([rest(1000), { ms: 5000, to: 35 }, rest(4000, 35)]);
  assert.ok(Math.abs(r.center - 35) < 3, `střed ${r.center.toFixed(1)}°, čekáno ~35°`);
});

test('po gestu a návratu je střed zpátky u klidové polohy (kompenzace posunu středu)', () => {
  // Při gestu střed ujede za telefonem (~8° i po návratu). Po návratu k původní poloze se posune zpět
  // o gestureCompDeg, takže 1 s po gestu je u 0° (bez kompenzace by byl o ~8° vedle).
  for (const dir of [1, -1]) {
    const r = simulate([rest(1000), { ms: 400, to: dir * 60 }, { ms: 100, to: dir * 60 }, { ms: 400, to: 0 }, rest(1000)]);
    assert.ok(Math.abs(r.center) < 4, `směr ${dir}: střed ${r.center.toFixed(1)}° po gestu, čekáno ~0°`);
  }
});

// Pomocník: pustí detektor v režimu 'active' po rampě na `peak` stupňů a zastaví se při prvním hlášení pohybu.
// Vrací výsledek ve chvíli hlášení a výsledek o jeden krok později.
function runToEvent(peak) {
  const d = createTiltDetector();
  const clock = { t: 0 };
  drive(d, clock, 'calibrate', 1000, () => 0);
  d.reset();
  let r = null;
  for (let i = 0; i < 60 && !(r && r.dir); i++) {
    clock.t += STEP_MS;
    r = d.update(clock.t, Math.sin(Math.max(-90, Math.min(90, (peak > 0 ? 1 : -1) * Math.min(Math.abs(peak), i * 4))) * RAD), 'active');
  }
  clock.t += STEP_MS;
  const next = d.update(clock.t, Math.sin(peak * RAD), 'active');
  return { d, clock, atEvent: r, next };
}

test('kompenzace: střed se při ohlášení pohybu hned posune o 15° proti směru gesta', () => {
  const up = runToEvent(60);
  assert.equal(up.atEvent.dir, 'up');
  assert.ok(up.atEvent.center - up.next.center > 10, `nahoru: střed ${up.atEvent.center.toFixed(1)}° -> ${up.next.center.toFixed(1)}°`);
  const down = runToEvent(-60);
  assert.equal(down.atEvent.dir, 'down');
  assert.ok(down.next.center - down.atEvent.center > 10, `dolů: střed ${down.atEvent.center.toFixed(1)}° -> ${down.next.center.toFixed(1)}°`);
});

test('ani po delším podržení nakloněného telefonu se nic nehlásí navíc', () => {
  const r = simulate([rest(1000), { ms: 400, to: 50 }, rest(4000, 50)]);
  assert.deepEqual(r.dirs, ['up']);
});

// ---------------------------------------------------------------- čára návratu (rearmAt)

test('rearmAt: po pohybu nahoru je nad středem, po pohybu dolů pod ním, ve vzdálenosti práh * rearmFraction', () => {
  const o = createTiltDetector().options;
  const up = runToEvent(60);
  assert.ok(up.next.rearmAt !== null && up.next.rearmAt > up.next.center, `nahoru: rearmAt ${up.next.rearmAt}, střed ${up.next.center}`);
  assert.ok(Math.abs((up.next.rearmAt - up.next.center) - o.upDeg * o.rearmFraction) < 1);
  const down = runToEvent(-60);
  assert.ok(down.next.rearmAt !== null && down.next.rearmAt < down.next.center, `dolů: rearmAt ${down.next.rearmAt}, střed ${down.next.center}`);
  assert.ok(Math.abs((down.next.center - down.next.rearmAt) - o.downDeg * o.rearmFraction) < 1);
});

test('rearmAt: před pohybem je null, po pohybu má hodnotu a po návratu telefonu (odjištění) zase null', () => {
  const d = createTiltDetector();
  const clock = { t: 0 };
  drive(d, clock, 'calibrate', 1000, () => 0);
  d.reset();
  const before = drive(d, clock, 'active', 300, () => 0).last;
  assert.equal(before.rearmAt, null);
  const during = drive(d, clock, 'active', 600, (t) => Math.min(60, t * 0.2)).last; // nájezd nahoru
  assert.ok(during.rearmAt !== null, 'po pohybu má být čára návratu');
  const after = drive(d, clock, 'active', 1500, () => 0).last; // telefon zpátky
  assert.equal(after.armed, true);
  assert.equal(after.rearmAt, null);
});

test('pomalý posun držení (30° za 30 s) střed následuje a nic neohlásí', () => {
  const r = simulate([rest(1000), { ms: 30000, to: 30 }, rest(500, 30)]);
  assert.deepEqual(r.dirs, []);
  assert.ok(r.center > 24, `střed ${r.center.toFixed(1)}°, čekáno ~30°`);
});

test('po přenesení držení o 20° a 4 s v něm normální gesto nahoru funguje od nové polohy', () => {
  const r = simulate([rest(1000), { ms: 300, to: 20 }, rest(4000, 20), ...tilt(20 + 50, 20), rest(800, 20)]);
  assert.deepEqual(r.dirs, ['up']);
});

test('chvění ruky (±2° při 8 Hz) střed neposouvá ani nic nehlásí', () => {
  const profile = [rest(1000)];
  for (let i = 0; i < 160; i++) profile.push({ ms: 62, to: i % 2 ? 2 : -2 });
  const r = simulate(profile);
  assert.deepEqual(r.dirs, []);
  assert.ok(Math.abs(r.center) < 1, `střed ${r.center.toFixed(2)}°`);
});

test('telefon podržený v poloze gesta 2 s a pak vrácený neohlásí opačný pohyb (střed se ještě nehýbal)', () => {
  const r = simulate([rest(1000), ...tilt(60, 60), rest(2000, 60), { ms: 250, to: 0 }, rest(1000)]);
  assert.deepEqual(r.dirs, ['up']);
});

test('telefon dlouho podržený nahoře (8 s) a pak vrácený neohlásí opačný pohyb (střed se zastaví na +40°)', () => {
  const r = simulate([rest(1000), ...tilt(60, 60), rest(8000, 60), { ms: 250, to: 0 }, rest(1000)]);
  assert.deepEqual(r.dirs, ['up']);
});

test('telefon dlouho podržený dole (8 s) a pak vrácený neohlásí opačný pohyb', () => {
  // střed se zastaví na -40°, telefon je na -70° (mimo pásmo odjištění), takže zůstane zamčeno,
  // dokud se střed po návratu k telefonu nedotáhne zpátky
  const r = simulate([rest(1000), ...tilt(-70, -70), rest(8000, -70), { ms: 250, to: 0 }, rest(3000)]);
  assert.deepEqual(r.dirs, ['down']);
});

// ---------------------------------------------------------------- opakovaná gesta lidské rychlosti

// n gest za sebou: nájezd rampMs, vrchol 100 ms, návrat rampMs, pak odstup pauseMs.
// Realisticky hráč potvrdí další slovo nejdřív za ~2 s, rychlá gesta za sebou (0,3 s) jsou zátěžový test.
function repeated(peak, n, rampMs, pauseMs) {
  const profile = [rest(1000)];
  for (let i = 0; i < n; i++) {
    profile.push({ ms: rampMs, to: peak }, { ms: 100, to: peak }, { ms: rampMs, to: 0 }, rest(pauseMs));
  }
  profile.push(rest(800));
  return simulate(profile);
}

test('4× nahoru s odstupem 2 s (gesto 0,9 s, amplituda 40°): zachytí se všechna', () => {
  assert.deepEqual(repeated(40, 4, 400, 2000).dirs, ['up', 'up', 'up', 'up']);
});

test('4× nahoru s odstupem 2 s, pomalejší gesto (1,5 s, amplituda 40°): zachytí se všechna', () => {
  assert.deepEqual(repeated(40, 4, 700, 2000).dirs, ['up', 'up', 'up', 'up']);
});

test('4× dolů s odstupem 2 s (gesto 0,9 s, amplituda -50°): zachytí se všechna', () => {
  assert.deepEqual(repeated(-50, 4, 400, 2000).dirs, ['down', 'down', 'down', 'down']);
});

test('zátěž: 4× nahoru s odstupem jen 0,3 s (amplituda 40°) se zachytí všechna', () => {
  // bez kompenzace posunu středu by to chtělo 50° (naměřeno)
  assert.deepEqual(repeated(40, 4, 400, 300).dirs, ['up', 'up', 'up', 'up']);
});

test('zátěž: 4× dolů s odstupem jen 0,3 s (amplituda -50°) se zachytí všechna', () => {
  // bez kompenzace by se nezachytilo ani při 85°
  assert.deepEqual(repeated(-50, 4, 400, 300).dirs, ['down', 'down', 'down', 'down']);
});

test('nezdařený pokus (28°, pod prahem) a po 1 s opakování o 45°: opakování se zachytí', () => {
  // hráč udělá gesto, nezabere, zopakuje ho; nezdařený pokus nesmí nic nahlásit
  const r = simulate([
    rest(1000), { ms: 400, to: 28 }, { ms: 100, to: 28 }, { ms: 400, to: 0 }, rest(1000),
    { ms: 400, to: 45 }, { ms: 100, to: 45 }, { ms: 400, to: 0 }, rest(800),
  ]);
  assert.deepEqual(r.dirs, ['up']);
});

// ---------------------------------------------------------------- režimy a nastavení středu

// Pomocník: pustí detektor v zadaném režimu po dobu `ms` na úhlu daném funkcí času (ms od začátku
// tohoto úseku) a vrátí poslední výsledek a počet ohlášených pohybů.
function drive(d, clock, mode, ms, degAt) {
  let last = null;
  let reported = 0;
  const rng = makeRng(3);
  for (let i = 0; i < ms / STEP_MS; i++) {
    clock.t += STEP_MS;
    last = d.update(clock.t, Math.sin(degAt(i * STEP_MS) * RAD) + rng() * 0.02, mode);
    if (last.dir) reported++;
  }
  return { last, reported };
}

test('režim idle nic nehlásí a střed nemění', () => {
  const d = createTiltDetector();
  const clock = { t: 0 };
  drive(d, clock, 'calibrate', 1200, () => 10); // střed ~10°
  const before = drive(d, clock, 'idle', 10, () => 10).last.center;
  const r = drive(d, clock, 'idle', 3000, (t) => 10 + 70 * Math.sin(t / 300)); // mává telefonem
  assert.equal(r.reported, 0);
  assert.ok(Math.abs(r.last.center - before) < 0.01, `střed se změnil z ${before} na ${r.last.center}`);
});

test('střed v režimu calibrate je průměr polohy za dobu nastavování', () => {
  const d = createTiltDetector();
  const clock = { t: 0 };
  drive(d, clock, 'calibrate', 500, () => 10);
  const r = drive(d, clock, 'calibrate', 500, () => 30).last; // polovinu doby na 10°, polovinu na 30°
  assert.ok(Math.abs(r.center - 20) < 2, `střed ${r.center.toFixed(1)}°, čekáno ~20°`);
});

test('střed v režimu calibrate je odolný proti chvění ruky (±3° při 8 Hz)', () => {
  const d = createTiltDetector();
  const clock = { t: 0 };
  const r = drive(d, clock, 'calibrate', 1000, (t) => -30 + 3 * Math.sin(t / 20)).last;
  assert.ok(Math.abs(r.center + 30) < 1.5, `střed ${r.center.toFixed(1)}°, čekáno ~-30°`);
});

test('střed z poslední sekundy: mávání v režimu idle ho nezkazí', () => {
  // takhle to dělá hra: během první části odpočtu idle, jen poslední sekundu calibrate
  const d = createTiltDetector();
  const clock = { t: 0 };
  drive(d, clock, 'idle', 2000, (t) => 50 * Math.sin(t / 150)); // mává
  const r = drive(d, clock, 'calibrate', 1000, () => 15).last;
  assert.ok(Math.abs(r.center - 15) < 2, `střed ${r.center.toFixed(1)}°, čekáno ~15°`);
  assert.equal(r.calibrating, true);
});

test('po nastavení středu se pohyb hlásí vůči tomuto středu', () => {
  const d = createTiltDetector();
  const clock = { t: 0 };
  drive(d, clock, 'calibrate', 1000, () => 15);
  d.reset();
  const up = drive(d, clock, 'active', 800, (t) => (t < 300 ? 15 + (60 * t) / 300 : 75)); // 60° nad středem
  assert.equal(up.reported, 1);
});

test('výsledek obsahuje úhly pro vizualizaci: angle, center, upAt, downAt', () => {
  const d = createTiltDetector({ upDeg: 30, downDeg: 40 });
  const clock = { t: 0 };
  drive(d, clock, 'calibrate', 1000, () => 10);
  const r = drive(d, clock, 'active', 200, () => 12).last;
  assert.ok(Math.abs(r.angle - 12) < 1, `angle ${r.angle}`);
  assert.ok(Math.abs(r.center - 10) < 1, `center ${r.center}`);
  assert.ok(Math.abs(r.upAt - (r.center + 30)) < 1e-9);
  assert.ok(Math.abs(r.downAt - (r.center - 40)) < 1e-9);
  assert.ok(Math.abs(r.delta - (r.angle - r.center)) < 1e-9);
});
