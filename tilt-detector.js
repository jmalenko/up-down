// Detekce naklonění telefonu nahoru / dolů (nahoru = uhodnuto, dolů = další slovo).
//
// VSTUP: složka gravitace kolmá na displej (osa z) v jednotkách g. Svisle držený telefon
// má z = 0, displej ke stropu z = +1, displej k podlaze z = -1. Osa z je stejná na výšku
// i na šířku. Detektor ji hned převede na ÚHEL naklonění ve STUPNÍCH: úhel = asin(z).
// Všechny prahy níže jsou proto ve stupních (°) a jsou to ROZDÍLY proti středu.
//
// CO SE NASTAVUJE (hlavně dvě čísla):
//   upDeg    o kolik stupňů se musí telefon naklonit NAHORU od středu (uhodnuto)
//   downDeg  o kolik stupňů se musí telefon naklonit DOLŮ od středu (další slovo)
//   Větší číslo = je nutné telefonem otočit víc, pohyb se hlásí později.
//   Střed = poloha, kterou telefon měl během odpočtu 3-2-1 (tedy u čela). Rozumný rozsah
//   je zhruba 20° až 70°; kolem 90° (displej přesně ke stropu/podlaze) už to nejde
//   dosáhnout, a když je střed sám nakloněný, zbývá pro jeden směr míň stupňů.
//
// PRINCIP:
//  1. STŘED: měří se odchylka od středu. Mimo hru se střed rychle učí (hlavně během
//     odpočtu), ve hře se jen velmi pomalu přizpůsobuje.
//  2. VYHLAZENÍ: signál se vyhlazuje, takže chvění ruky a krátké špičky ze zrychlení
//     (např. při prudkém zastavení) nepřekročí práh.
//  3. SPUŠTĚNÍ: pohyb se ohlásí, když vyhlazená odchylka překročí práh a vydrží tam
//     chvilku (confirmMs).
//  4. ZAMČENÍ: po ohlášení se detekce zamkne. Odjistí se, až se telefon vrátí do UZKÉHO
//     středu (centerDeg), chvíli tam zůstane (rearmDwellMs) a je v klidu.
//  5. ROZHOUPÁNÍ: když se telefon opakovaně rychle kýve sem a tam (třesení), neodjistí se
//     a nespustí se. Třesení často začíná slabě (zámek se odjistí) a pak zesílí; bez
//     tohohle by ho pak vzal jako další naklonění.
//  6. ZÁCHRANA: kdyby se telefon po pohybu ustálil jinde než ve středu, střed se přesune.
(function (root) {
  'use strict';

  const DEG = 180 / Math.PI;
  const toAngle = (z) => Math.asin(Math.max(-1, Math.min(1, z))) * DEG; // g -> stupně

  function createTiltDetector(options) {
    const o = Object.assign({
      // ---- Citlivost pohybu (stupně od středu) ----
      upDeg: 35,             // ° nahoru od středu = uhodnuto
      downDeg: 45,           // ° dolů od středu = další slovo (výraznější pohyb než nahoru)

      // ---- Čas ----
      smoothMs: 60,          // ms: časová konstanta vyhlazení (větší = klidnější, ale pomalejší)
      confirmMs: 40,         // ms: jak dlouho musí odchylka za prahem vydržet

      // ---- Odjištění po pohybu ----
      centerDeg: 7,          // °: uzký střed; sem se musí telefon vrátit (±7° od středu)
      rearmDwellMs: 150,     // ms: jak dlouho tam musí zůstat

      // ---- Rozhoupání (třesení) ----
      swingDeg: 7,           // °: rozkmit sem a tam, který se počítá jako kývnutí
      swingCount: 3,         // kolik kývnutí v okně znamená "třese se"
      swingWindowMs: 700,    // ms: okno, ve kterém se kývnutí počítají

      // ---- Učení a přesun středu ----
      calibrateMs: 100,      // ms: střed se mimo hru učí touhle časovou konstantou
      adaptMs: 3000,         // ms: ve hře se střed v uzkém středu přizpůsobuje takhle pomalu
      restDeg: 3.5,          // °: rozptyl, který se ještě považuje za klid telefonu
      recenterNearDeg: 17,   // °: "blízko středu" pro rychlé přesunutí středu
      recenterNearMs: 500,   // ms: klid blízko středu takhle dlouho = nový střed
      recenterMs: 2500,      // ms: klid kdekoli takhle dlouho = nový střed
    }, options);

    let smooth = null;       // vyhlazené z v g
    let lastT = 0;
    let baseline = null;     // střed ve stupních
    let armed = true;
    let dwellMs = 0;
    let pendingDir = null;
    let pendingSince = 0;
    let restRef = 0;
    let restSince = 0;
    let ignoreUntil = 0;

    // sledování kývání: trend = +1 roste, -1 klesá, 0 zatím neznámý
    let trend = 0;
    let ext = 0;
    let swings = [];         // časy kývnutí

    function trackSwings(now, a) {
      if (trend === 0) {
        if (a - ext >= o.swingDeg) { trend = 1; ext = a; }
        else if (ext - a >= o.swingDeg) { trend = -1; ext = a; }
        return;
      }
      if (trend === 1) {
        if (a > ext) ext = a;
        else if (ext - a >= o.swingDeg) { swings.push(now); trend = -1; ext = a; }
      } else {
        if (a < ext) ext = a;
        else if (a - ext >= o.swingDeg) { swings.push(now); trend = 1; ext = a; }
      }
    }

    // Začátek kola: odjistit; po dobu graceMs nic nehlásit. Střed zůstává (naučil se v odpočtu).
    function reset(now, graceMs) {
      armed = true;
      dwellMs = 0;
      pendingDir = null;
      swings = [];
      trend = 0;
      ignoreUntil = now + (graceMs || 0);
    }

    // now = čas v ms, z = naměřená hodnota (g), active = false jen učí střed a nic nehlásí.
    // Vrací { dir: 'up' | 'down' | null, delta, zone, armed, shaking }
    //   delta   = vyhlazená odchylka od středu ve stupních (kladná = nahoru)
    //   zone    = 'up' | 'down' | null: kde je telefon právě teď (jen pro zobrazení v testu)
    //   armed   = false: čeká se na návrat do středu
    //   shaking = true: telefon se třese
    function update(now, z, active) {
      const dt = smooth === null ? 0 : Math.max(0, now - lastT);
      lastT = now;
      smooth = smooth === null ? z : smooth + (z - smooth) * (1 - Math.exp(-dt / o.smoothMs));
      const a = toAngle(smooth);
      if (baseline === null) {
        baseline = a;
        restRef = a;
        restSince = now;
        ext = a;
      }

      if (!active) {
        baseline += (a - baseline) * (1 - Math.exp(-dt / o.calibrateMs));
        armed = true;
        dwellMs = 0;
        pendingDir = null;
        restRef = a;
        restSince = now;
        trend = 0;
        ext = a;
        swings = [];
        return { dir: null, delta: a - baseline, zone: null, armed, shaking: false };
      }

      trackSwings(now, a);
      swings = swings.filter((t) => now - t <= o.swingWindowMs);
      const shaking = swings.length >= o.swingCount;

      let delta = a - baseline;
      const result = { dir: null, delta, zone: null, armed, shaking };

      // klid telefonu (pro záchranu, když se ustálí mimo střed)
      if (Math.abs(a - restRef) > o.restDeg) {
        restRef = a;
        restSince = now;
      }
      const restMs = now - restSince;
      if ((Math.abs(delta) < o.recenterNearDeg && restMs >= o.recenterNearMs) || restMs >= o.recenterMs) {
        baseline = a;
        delta = 0;
        armed = true;
        dwellMs = 0;
        pendingDir = null;
      }

      result.delta = delta;
      result.zone = delta >= o.upDeg ? 'up' : delta <= -o.downDeg ? 'down' : null;

      if (!armed) {
        // odjistit až po návratu do uzkého středu, chvilce klidu a bez třesení
        if (Math.abs(delta) < o.centerDeg && !shaking) {
          dwellMs += dt;
          if (dwellMs >= o.rearmDwellMs) {
            armed = true;
            dwellMs = 0;
          }
        } else {
          dwellMs = 0;
        }
        result.armed = armed;
        return result;
      }

      // odjištěno: v uzkém středu se střed velmi pomalu přizpůsobuje
      if (Math.abs(delta) < o.centerDeg) {
        baseline += delta * (1 - Math.exp(-dt / o.adaptMs));
      }
      if (now < ignoreUntil) return result;

      if (result.zone && !shaking) {
        if (pendingDir !== result.zone) {
          pendingDir = result.zone;
          pendingSince = now;
        } else if (now - pendingSince >= o.confirmMs) {
          armed = false;
          dwellMs = 0;
          pendingDir = null;
          result.dir = result.zone;
          result.armed = false;
        }
      } else {
        pendingDir = null;
      }
      return result;
    }

    return { update, reset };
  }

  root.createTiltDetector = createTiltDetector;
  if (typeof module !== 'undefined' && module.exports) module.exports = { createTiltDetector };
})(typeof window !== 'undefined' ? window : globalThis);
