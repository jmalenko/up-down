// Detekce naklonění telefonu nahoru / dolů (nahoru = uhodnuto, dolů = další slovo).
//
// Vstup: složka gravitace kolmá na displej (z, v jednotkách g; 0 = telefon svisle,
// +1 = displej ke stropu, -1 = displej k podlaze). Ta je stejná na výšku i na šířku.
//
// Princip:
//  1. STŘED: měří se odchylka od středu (polohy telefonu u čela). Mimo hru se střed rychle
//     učí (hlavně během odpočtu 3-2-1), ve hře se jen velmi pomalu přizpůsobuje.
//  2. VYHLAZENÍ: signál se vyhlazuje, takže chvění ruky a krátké špičky ze zrychlení
//     (např. při prudkém zastavení telefonu) nepřekročí práh.
//  3. SPUŠTĚNÍ: pohyb se ohlásí, když vyhlazená odchylka překročí práh a vydrží tam
//     chvilku (confirmMs). Práh pro "dolů" je větší než pro "nahoru".
//  4. ZAMČENÍ: po ohlášení se detekce zamkne. Odjistí se, až se telefon vrátí do UZKÉHO
//     středu (centerBand) a chvíli tam zůstane (rearmDwellMs). Prahy pro spuštění jsou
//     mnohem dál než tohle pásmo, takže chvění kolem prahu ani doběh po návratu
//     (přestřelení na druhou stranu) nic neohlásí.
//  5. ZÁCHRANA: kdyby se telefon po pohybu ustálil jinde než ve středu, střed se přesune:
//     blízko středu rychle (recenterNear*), kdekoli po delší době (recenterMs).
(function (root) {
  'use strict';

  function createTiltDetector(options) {
    const o = Object.assign({
      smoothMs: 60,          // časová konstanta vyhlazení signálu
      upThreshold: 0.45,     // odchylka pro "nahoru" (≈ 27°)
      downThreshold: 0.65,   // odchylka pro "dolů" (≈ 40°) - výraznější pohyb
      confirmMs: 40,         // jak dlouho musí odchylka za prahem vydržet
      centerBand: 0.12,      // uzký střed pro odjištění (≈ 7°)
      rearmDwellMs: 150,     // jak dlouho musí telefon zůstat v uzkém středu
      calibrateMs: 100,      // střed se mimo hru učí touhle časovou konstantou
      adaptMs: 3000,         // ve hře se střed v uzkém středu přizpůsobuje takhle pomalu
      restRange: 0.06,       // rozptyl, který se ještě považuje za klid telefonu
      recenterNearBand: 0.3, // "blízko středu" pro rychlé přesunutí středu
      recenterNearMs: 500,   // klid blízko středu takhle dlouho = nový střed
      recenterMs: 2500,      // klid kdekoli takhle dlouho = nový střed
    }, options);

    let smooth = null;
    let lastT = 0;
    let baseline = null;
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

    // now = čas v ms, z = naměřená hodnota, active = false jen učí střed a nic nehlásí.
    // Vrací { dir: 'up' | 'down' | null, delta, zone, armed }
    //   delta = vyhlazená odchylka od středu
    //   zone  = 'up' | 'down' | null: kde je telefon právě teď (jen pro zobrazení v testu)
    function update(now, z, active) {
      const dt = smooth === null ? 0 : Math.max(0, now - lastT);
      lastT = now;
      smooth = smooth === null ? z : smooth + (z - smooth) * (1 - Math.exp(-dt / o.smoothMs));
      if (baseline === null) {
        baseline = smooth;
        restRef = smooth;
        restSince = now;
      }

      if (!active) {
        baseline += (smooth - baseline) * (1 - Math.exp(-dt / o.calibrateMs));
        armed = true;
        dwellMs = 0;
        pendingDir = null;
        restRef = smooth;
        restSince = now;
        return { dir: null, delta: smooth - baseline, zone: null, armed };
      }

      let delta = smooth - baseline;
      const result = { dir: null, delta, zone: null, armed };

      // klid telefonu (pro záchranu, když se ustálí mimo střed)
      if (Math.abs(smooth - restRef) > o.restRange) {
        restRef = smooth;
        restSince = now;
      }
      const restMs = now - restSince;
      if ((Math.abs(delta) < o.recenterNearBand && restMs >= o.recenterNearMs) || restMs >= o.recenterMs) {
        baseline = smooth;
        delta = 0;
        armed = true;
        dwellMs = 0;
        pendingDir = null;
      }

      result.delta = delta;
      result.zone = delta >= o.upThreshold ? 'up' : delta <= -o.downThreshold ? 'down' : null;

      if (!armed) {
        // odjistit až po návratu do uzkého středu a chvilce klidu
        if (Math.abs(delta) < o.centerBand) {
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
      if (Math.abs(delta) < o.centerBand) {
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
