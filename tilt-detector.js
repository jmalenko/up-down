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
//  4. ZAMČENÍ: po ohlášení se detekce zamkne. Odjistí se, až se telefon vrátí aspoň na část
//     prahu (rearmFraction) a chvíli tam zůstane (rearmDwellMs). Střed se přitom NEPŘESOUVÁ,
//     takže další pohyb nemusí být o nic větší než ten první. Chvění kolem prahu proto
//     nic nehlásí opakovaně: po ohlášení by se telefon musel vrátit zpátky o polovinu prahu.
//  5. ZÁCHRANA: kdyby byl telefon dlouho (recenterMs) v úplném klidu, jeho poloha se stane
//     novým středem.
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
      // Po pohybu se detekce odjistí, až se telefon vrátí aspoň na tuhle ČÁST prahu:
      // nahoru na upDeg * rearmFraction, dolů na downDeg * rearmFraction (0,5 = na polovinu).
      // Menší číslo = musí se vrátit blíž ke středu (přísnější proti chvění u prahu),
      // větší číslo = odjistí se dřív (rychlejší opakování, tolerantnější k nepřesnému návratu).
      rearmFraction: 0.5,
      rearmDwellMs: 100,     // ms: jak dlouho tam musí zůstat

      // ---- Učení a přesun středu ----
      calibrateMs: 100,      // ms: střed se mimo hru učí touhle časovou konstantou
      adaptDeg: 7,           // °: jen v tomhle okolí středu se ve hře střed přizpůsobuje
      adaptMs: 3000,         // ms: ... a to takhle pomalu (při pohybu se prakticky nehne)
      restDeg: 3.5,          // °: rozptyl, který se ještě považuje za klid telefonu
      recenterMs: 2500,      // ms: klid kdekoli takhle dlouho = nový střed (jen záchrana)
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

    // Začátek kola: odjistit; po dobu graceMs nic nehlásit. Střed zůstává (naučil se v odpočtu).
    function reset(now, graceMs) {
      armed = true;
      dwellMs = 0;
      pendingDir = null;
      ignoreUntil = now + (graceMs || 0);
    }

    // now = čas v ms, z = naměřená hodnota (g), active = false jen učí střed a nic nehlásí.
    // Vrací { dir: 'up' | 'down' | null, delta, center, zone, armed }
    //   delta  = vyhlazená odchylka od středu ve stupních (kladná = nahoru)
    //   center = aktuální střed ve stupních (jen pro zobrazení v testu)
    //   zone   = 'up' | 'down' | null: kde je telefon právě teď (jen pro zobrazení v testu)
    //   armed  = false: čeká se na návrat do středu
    function update(now, z, active) {
      const dt = smooth === null ? 0 : Math.max(0, now - lastT);
      lastT = now;
      smooth = smooth === null ? z : smooth + (z - smooth) * (1 - Math.exp(-dt / o.smoothMs));
      const a = toAngle(smooth);
      if (baseline === null) {
        baseline = a;
        restRef = a;
        restSince = now;
      }

      if (!active) {
        baseline += (a - baseline) * (1 - Math.exp(-dt / o.calibrateMs));
        armed = true;
        dwellMs = 0;
        pendingDir = null;
        restRef = a;
        restSince = now;
        return { dir: null, delta: a - baseline, center: baseline, zone: null, armed };
      }

      let delta = a - baseline;
      const result = { dir: null, delta, center: baseline, zone: null, armed };

      // Záchrana: když je telefon dlouho v úplném klidu, jeho poloha se stane novým středem.
      // Při krátkém klidu po návratu se střed NEPŘESOUVÁ (jinak by se střed s každým pohybem
      // posunul o kus výš a další pohyb by musel být větší).
      if (Math.abs(a - restRef) > o.restDeg) {
        restRef = a;
        restSince = now;
      }
      const restMs = now - restSince;
      if (restMs >= o.recenterMs) {
        baseline = a;
        delta = 0;
        armed = true;
        dwellMs = 0;
        pendingDir = null;
      }

      result.delta = delta;
      result.zone = delta >= o.upDeg ? 'up' : delta <= -o.downDeg ? 'down' : null;

      if (!armed) {
        // odjistit až po návratu aspoň na část prahu (na obou stranách) a chvilce klidu
        const inRearmBand = delta < o.upDeg * o.rearmFraction && delta > -o.downDeg * o.rearmFraction;
        if (inRearmBand) {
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

      // odjištěno: v okolí středu se střed velmi pomalu přizpůsobuje
      if (Math.abs(delta) < o.adaptDeg) {
        baseline += delta * (1 - Math.exp(-dt / o.adaptMs));
      }
      if (now < ignoreUntil) return result;

      if (result.zone) {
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
