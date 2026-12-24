// Detekce naklonění telefonu nahoru / dolů (nahoru = uhodnuto, dolů = další slovo).
//
// VSTUP: složka gravitace kolmá na displej (osa z) v jednotkách g. Svisle držený telefon
// má z = 0, displej ke stropu z = +1, displej k podlaze z = -1. Detektor ji převede na
// ÚHEL ve STUPNÍCH: úhel = asin(z) = o kolik stupňů nad vodorovnou rovinou míří kolmice
// k displeji (+90° nahoru ke stropu, 0° vodorovně, -90° dolů k podlaze).
// Měří se jen tenhle náklon nahoru/dolů, takže nevadí, jestli je telefon na výšku nebo na
// šířku, ani že se hráč otočí ke komukoli z publika (to náklon nahoru/dolů nemění).
// Všechny prahy jsou ve stupních (°) a jsou to ROZDÍLY proti středu (rozdíl dvou úhlů,
// tedy v rozsahu -180° až +180°).
//
// CO SE NASTAVUJE (hlavně dvě čísla):
//   upDeg    o kolik stupňů se musí telefon naklonit NAHORU od středu (uhodnuto)
//   downDeg  o kolik stupňů se musí telefon naklonit DOLŮ od středu (další slovo)
//   Větší číslo = je nutné telefonem otočit víc, pohyb se hlásí později.
//
// STŘED = poloha telefonu "proti publiku" (u publika na zemi míří dolů, u stojícího vodorovně).
//   Na začátku kola se nastaví (režim 'calibrate'), během hry se STÁLE posouvá k poloze telefonu:
//     střed += (poloha telefonu - střed) * k * dt
//   kde k = centerFollowPerSec (rychlost přibližování za 1 s) a dt = doba od minulého měření
//   v sekundách. Je to vážený průměr střed/poloha, výsledek nezávisí na rychlosti měření.
//   - Když hráč telefon přesune a drží ho, střed se k němu přiblíží (po 3 s zbývá ~10 %).
//   - Nepotřebuje žádný práh "klidu": chvění ruky ho jen mírně rozhoupe.
//   - Cena: střed sleduje i samotné gesto. Při gestu o 60° ujede o ~14°, takže gesto musí být
//     o zhruba čtvrtinu větší, než kolik činí práh. Po gestu se střed vrací zpět ~3 s.
//
// REŽIMY (třetí parametr funkce update):
//   'idle'      jen sleduje polohu; střed se nemění, nic se nehlásí
//   'calibrate' nastavuje střed na PRŮMĚR polohy za dobu, co v tomhle režimu běží. Ve hře se
//               zapíná jen během POSLEDNÍ sekundy odpočtu (dřív hráč telefon ještě umisťuje).
//   'active'    střed se průběžně posouvá (viz výše) a hlásí se pohyb nahoru/dolů
//
// PRINCIP HLÁŠENÍ POHYBU (režim 'active'):
//  1. VYHLAZENÍ: signál se vyhlazuje, takže chvění ruky a krátké špičky ze zrychlení
//     (např. při prudkém zastavení) nepřekročí práh.
//  2. SPUŠTĚNÍ: pohyb se ohlásí, když vyhlazená odchylka překročí práh a vydrží tam
//     chvilku (confirmMs).
//  3. ZAMČENÍ: po ohlášení se detekce zamkne. Odjistí se, až se telefon vrátí aspoň na část
//     prahu (rearmFraction) a chvíli tam zůstane (rearmDwellMs). Chvění kolem prahu proto
//     nic nehlásí opakovaně: po ohlášení by se telefon musel vrátit zpátky o polovinu prahu.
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

      // ---- Střed během hry ----
      // Střed se v každém kroku posune k aktuální poloze telefonu: střed += (poloha - střed) * k * dt,
      // kde k = centerFollowPerSec (za 1 s) a dt = doba od minulého měření v sekundách. Je to vážený
      // průměr střed/poloha, takže výsledek nezávisí na rychlosti měření senzoru. Přesně se počítá
      // 1 - exp(-k * dt), což je pro malé dt totéž co k * dt, ale nikdy nepřestřelí.
      // k = 0,75 znamená, že po 3 s zbývá ~10 % původní vzdálenosti (po 1 s ~47 %).
      // Větší k = střed telefon dožene rychleji, ale víc se ho "drží" i při gestu.
      centerFollowPerSec: 0.75,
      // Při gestu střed ujede za telefonem (naměřeno: po gestu a návratu je střed o 7 až 18° výš/níž,
      // podle rychlosti gesta; typicky ~15°). Po dokončeném gestu se proto střed posune o tolik zpět.
      gestureCompDeg: 15,

      // Střed leží vždy v rozsahu -centerLimitDeg .. +centerLimitDeg. Telefon držený mimo tento rozsah
      // (např. -60° u publika těsně u země) střed jen "dotáhne" na kraj rozsahu.
      centerLimitDeg: 40,

      // ---- Hranice pohybu u krajní polohy ----
      // Telefon se nedá naklonit za 90° (displej přesně ke stropu / k podlaze) a kvůli vyhlazení je
      // potřeba ještě rezerva. Když je střed nakloněný (např. -40° u publika na zemi), hranice
      // "dolů" by padla na -85° a nešla by zachytit. Proto se vzdálenost hranice zkracuje tak, aby
      // hranice nepřesáhla limitDeg. (Díky centerLimitDeg není vzdálenost nikdy menší než
      // limitDeg - centerLimitDeg = 30°, takže není potřeba žádné minimum.)
      limitDeg: 70,          // °: hranice pohybu nejdál na tomhle úhlu od svislice
    }, options);

    let smooth = null;       // vyhlazené z v g
    let lastT = 0;
    let baseline = null;     // střed ve stupních
    let armed = true;
    let dwellMs = 0;
    let pendingDir = null;
    let pendingSince = 0;
    let lastDir = 0;         // směr posledního ohlášeného pohybu (+1 nahoru, -1 dolů)
    let baselineAtEvent = 0; // střed v okamžiku posledního ohlášeného pohybu
    let compPending = false; // po pohybu: čeká se na návrat telefonu k původní poloze (kompenzace středu)
    let compDwellMs = 0;

    // nastavování středu (režim 'calibrate')
    let calibrating = false;
    let calSum = 0;          // součet poloh za dobu nastavování
    let calCount = 0;        // kolik poloh

    // Střed omezený na -centerLimitDeg .. +centerLimitDeg
    const clampCenter = (v) => Math.max(-o.centerLimitDeg, Math.min(o.centerLimitDeg, v));

    // Vzdálenost hranice od středu: upDeg / downDeg, ale zkrácená, aby hranice nepřesáhla limitDeg
    const upTravel = () => Math.min(o.upDeg, o.limitDeg - baseline);
    const downTravel = () => Math.min(o.downDeg, o.limitDeg + baseline);

    // Začátek kola: odjistit. Střed zůstává (nastavil se před kolem).
    function reset() {
      armed = true;
      dwellMs = 0;
      pendingDir = null;
    }

    // now = čas v ms, z = naměřená hodnota (g), mode = 'idle' | 'calibrate' | 'active'.
    // Vrací:
    //   dir         'up' | 'down' | null: právě ohlášený pohyb
    //   angle       vyhlazený sklon telefonu od svislé polohy ve stupních (kladný = nahoru)
    //   center      střed ve stupních
    //   delta       angle - center (kladná = nahoru)
    //   upAt/downAt úhly, při kterých se hlásí pohyb nahoru / dolů (center + upDeg / center - downDeg)
    //   zone        'up' | 'down' | null: kde je telefon právě teď (jen pro zobrazení)
    //   armed       false: čeká se na návrat
    //   calibrating true: právě se nastavuje střed
    function update(now, z, mode) {
      const dt = smooth === null ? 0 : Math.max(0, now - lastT);
      lastT = now;
      smooth = smooth === null ? z : smooth + (z - smooth) * (1 - Math.exp(-dt / o.smoothMs));
      const a = toAngle(smooth);
      if (baseline === null) baseline = clampCenter(a);

      const snapshot = (zone) => ({
        dir: null,
        angle: a,
        center: baseline,
        delta: a - baseline,
        upAt: baseline + upTravel(),
        downAt: baseline - downTravel(),
        zone: zone || null,
        armed,
        calibrating,
      });

      if (mode !== 'calibrate') calibrating = false;

      if (mode === 'idle') {
        armed = true;
        dwellMs = 0;
        pendingDir = null;
        return snapshot();
      }

      if (mode === 'calibrate') {
        if (!calibrating) {
          calibrating = true;
          calSum = 0;
          calCount = 0;
        }
        calSum += a;
        calCount += 1;
        baseline = clampCenter(calSum / calCount); // průměr polohy za dobu nastavování
        armed = true;
        dwellMs = 0;
        pendingDir = null;
        return snapshot();
      }

      // ---- režim 'active' ----

      // Střed se stále posouvá k poloze telefonu (vážený průměr, viz centerFollowPerSec).
      baseline = clampCenter(baseline + (a - baseline) * (1 - Math.exp(-o.centerFollowPerSec * dt / 1000)));

      // Kompenzace po gestu: při gestu střed ujel za telefonem ve směru gesta. Až se telefon vrátí
      // k původní klidové poloze (ke středu z okamžiku gesta), posuneme střed o gestureCompDeg zpět.
      // Když se telefon nevrátil (střed ho jen dohnal, třeba po delším podržení), nekompenzuje se.
      if (compPending) {
        const band = (lastDir > 0 ? upTravel() : downTravel()) * o.rearmFraction;
        if (Math.abs(a - baselineAtEvent) < band) {
          compDwellMs += dt;
          if (compDwellMs >= o.rearmDwellMs) {
            baseline = clampCenter(baseline - lastDir * o.gestureCompDeg);
            compPending = false;
            compDwellMs = 0;
          }
        } else {
          compDwellMs = 0;
        }
      }

      const up = upTravel();
      const down = downTravel();
      const delta = a - baseline;
      const zone = delta >= up ? 'up' : delta <= -down ? 'down' : null;

      if (!armed) {
        // odjistit až po návratu aspoň na část prahu (na obou stranách) a chvíli tam
        const inRearmBand = delta < up * o.rearmFraction && delta > -down * o.rearmFraction;
        if (inRearmBand) {
          dwellMs += dt;
          if (dwellMs >= o.rearmDwellMs) {
            armed = true;
            dwellMs = 0;
          }
        } else {
          dwellMs = 0;
        }
        return snapshot(zone);
      }

      const result = snapshot(zone);
      if (zone) {
        if (pendingDir !== zone) {
          pendingDir = zone;
          pendingSince = now;
        } else if (now - pendingSince >= o.confirmMs) {
          armed = false;
          dwellMs = 0;
          pendingDir = null;
          result.dir = zone;
          lastDir = zone === 'up' ? 1 : -1;
          baselineAtEvent = baseline;
          compPending = true;
          compDwellMs = 0;
          result.armed = false;
        }
      } else {
        pendingDir = null;
      }
      return result;
    }

    return { update, reset, options: o };
  }

  root.createTiltDetector = createTiltDetector;
  if (typeof module !== 'undefined' && module.exports) module.exports = { createTiltDetector };
})(typeof window !== 'undefined' ? window : globalThis);
