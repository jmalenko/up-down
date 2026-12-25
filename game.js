(() => {
  'use strict';

  // ---------- Nastavení ----------
  const ROUND_SECONDS = 60;      // délka kola
  const COUNTDOWN_SECONDS = 3;   // odpočet před začátkem
  // Citlivost naklánění (prahy, vyhlazení, střed) se ladí v tilt-detector.js
  const TILT_TEST_SHOW_MS = 1000;  // test naklánění: jak dlouho zůstane vidět poslední zachycený pohyb
  const HOLD_TO_QUIT_MS = 1000;  // jak dlouho podržet prst na čísle se zbývajícím časem, aby se kolo ukončilo
  const VIBRATE_SHORT_MS = 60;   // krátké zavibrování při označení slova
  const VIBRATE_LONG_MS = 600;   // dlouhé zavibrování po uplynutí kola

  // ---------- Pomocné ----------
  const $ = (id) => document.getElementById(id);
  const screens = {
    title: $('screen-title'),
    tilttest: $('screen-tilttest'),
    menu: $('screen-menu'),
    countdown: $('screen-countdown'),
    game: $('screen-game'),
    results: $('screen-results'),
  };
  const el = {
    themes: $('themes'),
    countdownNumber: $('countdown-number'),
    countdownTheme: $('countdown-theme'),
    countdownHint: $('countdown-hint'),
    modeNote: $('mode-note'),
    timer: $('timer'),
    wordBox: $('word-box'),
    word: $('word'),
    btnCorrect: $('btn-correct'),
    btnSkip: $('btn-skip'),
    btnAgain: $('btn-again'),
    btnPlay: $('btn-play'),
    btnBack: $('btn-back'),
    resultScore: $('result-score'),
    resultLabel: $('result-label'),
    listCorrect: $('list-correct'),
    listSkipped: $('list-skipped'),
    btnTiltTest: $('btn-tilttest'),
    btnTiltBack: $('btn-tilttest-back'),
    ttArrow: $('tt-arrow'),
    ttStatus: $('tt-status'),
    gauge: $('tt-gauge'),
    gaugeZoneUp: $('tt-zone-up'),
    gaugeZoneDown: $('tt-zone-down'),
    gaugeVertical: $('tt-l-vertical'),
    gaugeUp: $('tt-l-up'),
    gaugeDown: $('tt-l-down'),
    gaugeCenter: $('tt-l-center'),
    gaugeNow: $('tt-l-now'),
    gaugeReturn: $('tt-l-return'),
    legUp: $('tt-leg-up'),
    legNow: $('tt-leg-now'),
    legCenter: $('tt-leg-center'),
    legVertical: $('tt-leg-vertical'),
    legDown: $('tt-leg-down'),
  };

  const state = {
    screen: 'title',
    themeName: '',
    themeWords: [],
    deck: [],
    lastWord: null,
    currentWord: null,
    correct: [],
    skipped: [],
    endTime: 0,
    countdownTimeout: null,
    timerInterval: null,
    flashTimeout: null,
  };

  function show(name) {
    for (const [key, node] of Object.entries(screens)) {
      node.classList.toggle('active', key === name);
    }
    state.screen = name;
  }

  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function plural(n, one, few, many) {
    if (n === 1) return one;
    if (n >= 2 && n <= 4) return few;
    return many;
  }

  // ---------- Zvuk (krátká pípnutí) ----------
  let audioCtx = null;
  function beep(freq = 880, duration = 0.12, volume = 0.15) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audioCtx = audioCtx || new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.frequency.value = freq;
      osc.type = 'sine';
      gain.gain.value = volume;
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (e) { /* zvuk není nutný */ }
  }

  // ---------- Displej se nestmívá ani nezhasne, dokud je hra otevřená ----------
  // Prohlížeč zámek sám uvolní, když stránku schováš (jiná záložka, zamčený telefon),
  // proto ho po návratu získáváme znovu. Některé prohlížeče ho navíc dají jen po dotyku.
  let wakeLock = null;
  let wakeLockPending = false;
  async function lockScreen() {
    if (wakeLock || wakeLockPending || !('wakeLock' in navigator)) return;
    if (document.visibilityState !== 'visible') return;
    wakeLockPending = true;
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } catch (e) { /* nevadí, zkusí se to znovu při dalším dotyku */ }
    wakeLockPending = false;
  }
  document.addEventListener('visibilitychange', lockScreen);
  for (const type of ['pointerdown', 'keydown']) {
    document.addEventListener(type, lockScreen, { passive: true });
  }
  lockScreen();

  // ---------- Celá obrazovka (jen na dotykových zařízeních) ----------
  // Prohlížeč to dovolí jen jako reakci na dotyk, proto se volá z kliknutí na tlačítka.
  // Když se z celé obrazovky vystoupí (tlačítko Zpět), příští klik ji zase zapne.
  // iPhone (Safari) celou obrazovku pro stránky nepodporuje; tam se nic nestane.
  const isTouchDevice = window.matchMedia('(pointer: coarse)').matches;
  function goFullscreen() {
    if (!isTouchDevice) return;
    const root = document.documentElement;
    if (document.fullscreenElement || document.webkitFullscreenElement) return;
    const request = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!request) return;
    try {
      const p = request.call(root, { navigationUI: 'hide' });
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* nevadí */ }
  }

  // ---------- Vibrace (jen na dotykových zařízeních) ----------
  // Funguje na Androidu; iPhone (Safari) vibrace pro stránky nepodporuje, tam se nic nestane.
  function vibrate(ms) {
    if (!isTouchDevice || !navigator.vibrate) return;
    try { navigator.vibrate(ms); } catch (e) { /* nevadí */ }
  }

  // ---------- Menu ----------
  function buildMenu() {
    // běžná témata, za nimi pantomima a úplně nakonec Mix
    const ordered = [...THEMES.filter((t) => !t.mime), ...THEMES.filter((t) => t.mime)];
    const options = ordered.map((t) => ({
      name: t.name,
      emoji: t.emoji,
      words: t.words,
      mime: !!t.mime,
      mix: false,
    }));
    options.push({
      name: 'Mix všeho',
      emoji: '🎲',
      // bez opakování slov napříč tématy a bez pantomimy (ta má jiná pravidla)
      words: [...new Set(THEMES.filter((t) => !t.mime).flatMap((t) => t.words))],
      mime: false,
      mix: true,
    });

    el.themes.innerHTML = '';
    for (const opt of options) {
      const btn = document.createElement('button');
      btn.className = 'theme-btn' + (opt.mix ? ' mix' : '') + (opt.mime ? ' mime' : '');
      btn.innerHTML =
        `<span class="emoji">${opt.emoji}</span>` +
        `<span>${opt.name}</span>`;
      btn.addEventListener('click', () => {
        goFullscreen();
        enableTilt();            // musí se volat přímo z kliknutí (iPhone se ptá na povolení)
        startCountdown(opt);
      });
      el.themes.appendChild(btn);
    }
  }

  // ---------- Odpočet ----------
  function startCountdown(theme) {
    state.themeName = theme.name;
    state.themeWords = theme.words;
    state.deck = shuffle(theme.words);
    state.lastWord = null;
    state.correct = [];
    state.skipped = [];

    el.countdownTheme.textContent = `${theme.emoji} ${theme.name}`;
    el.countdownHint.textContent = theme.mime
      ? 'Pantomima: nikdo nesmí mluvit, napovídá se jen gesty!'
      : 'Připravte se…';
    el.modeNote.textContent = theme.mime ? '🎭 Bez slov – jen pantomima!' : '';
    show('countdown');
    if (document.activeElement) document.activeElement.blur();
    tilt.calibrating = false;

    let n = COUNTDOWN_SECONDS;
    const step = () => {
      if (n === 0) {
        beep(1320, 0.35);
        startGame();
        return;
      }
      el.countdownNumber.textContent = n;
      // Střed se nastavuje jen během POSLEDNÍ sekundy odpočtu (číslo 1): dřív ještě hádající
      // telefon zvedá a mává s ním, takže by střed nebyl správně.
      tilt.calibrating = (n === 1);
      // restart animace
      el.countdownNumber.style.animation = 'none';
      void el.countdownNumber.offsetWidth;
      el.countdownNumber.style.animation = '';
      beep(660, 0.15);
      vibrate(VIBRATE_SHORT_MS);
      n--;
      state.countdownTimeout = setTimeout(step, 1000);
    };
    step();
  }

  // ---------- Hra ----------
  // Došla slova: do balíčku se vrátí ta, která se v tomto kole ještě neuhodla
  // (tedy hlavně přeskočená). Když se uhodlo úplně všechno, jde se znovu od začátku.
  function refillDeck() {
    let pool = state.themeWords.filter((w) => !state.correct.includes(w));
    if (pool.length === 0) pool = state.themeWords.slice();
    const deck = shuffle(pool);
    // Slovo, které bylo právě na řadě, se nemá objevit hned znovu (balíček se bere od konce).
    const last = deck.length - 1;
    if (deck.length > 1 && deck[last] === state.lastWord) {
      [deck[last], deck[0]] = [deck[0], deck[last]];
    }
    state.deck = deck;
  }

  function nextWord() {
    if (state.deck.length === 0) refillDeck();
    state.currentWord = state.deck.pop();
    showWord(state.currentWord);
  }

  function showWord(word) {
    el.word.textContent = word;
    let size = Math.min(window.innerWidth * 0.16, window.innerHeight * 0.26);
    el.word.style.fontSize = size + 'px';
    let guard = 40;
    while (
      guard-- > 0 &&
      size > 20 &&
      (el.word.getBoundingClientRect().width > el.wordBox.clientWidth * 0.94 ||
        el.word.getBoundingClientRect().height > el.wordBox.clientHeight)
    ) {
      size *= 0.9;
      el.word.style.fontSize = size + 'px';
    }
  }

  function startGame() {
    state.countdownTimeout = null;
    show('game');
    state.endTime = performance.now() + ROUND_SECONDS * 1000;
    tilt.calibrating = false;
    tilt.detector.reset(); // střed se nastavil v poslední sekundě odpočtu
    el.timer.classList.remove('warn');
    nextWord();
    updateTimer();
    state.timerInterval = setInterval(updateTimer, 100);
  }

  let lastShownSecond = ROUND_SECONDS;
  function updateTimer() {
    const remainingMs = Math.max(0, state.endTime - performance.now());
    const seconds = Math.ceil(remainingMs / 1000);
    el.timer.textContent = seconds;

    if (seconds <= 10) {
      el.timer.classList.add('warn');
    }
    if (seconds !== lastShownSecond) {
      lastShownSecond = seconds;
      if (seconds > 0 && seconds <= 5) beep(520, 0.08, 0.1);
    }
    if (remainingMs <= 0) endRound();
  }

  function flash(kind) {
    const node = screens.game;
    node.classList.remove('flash-ok', 'flash-skip');
    node.classList.add(kind === 'ok' ? 'flash-ok' : 'flash-skip');
    clearTimeout(state.flashTimeout);
    state.flashTimeout = setTimeout(() => node.classList.remove('flash-ok', 'flash-skip'), 220);
  }

  function mark(isCorrect) {
    if (state.screen !== 'game' || state.currentWord === null) return;
    vibrate(VIBRATE_SHORT_MS);
    if (isCorrect) {
      state.correct.push(state.currentWord);
      beep(988, 0.1);
      flash('ok');
    } else {
      state.skipped.push(state.currentWord);
      beep(330, 0.1);
      flash('skip');
    }
    state.lastWord = state.currentWord;
    state.currentWord = null;
    nextWord();
  }

  function stopTimers() {
    clearTimeout(state.countdownTimeout);
    clearInterval(state.timerInterval);
    state.countdownTimeout = null;
    state.timerInterval = null;
  }

  function endRound() {
    if (state.screen !== 'game') return;
    stopTimers();
    beep(300, 0.6, 0.2);
    vibrate(VIBRATE_LONG_MS);
    if (document.activeElement) document.activeElement.blur();
    state.currentWord = null;
    showResults();
  }

  function abortToMenu() {
    stopTimers();
    tilt.calibrating = false;
    show('menu');
  }

  // ---------- Výsledky ----------
  function fillList(ul, items) {
    ul.innerHTML = '';
    if (items.length === 0) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = '—';
      ul.appendChild(li);
      return;
    }
    for (const w of items) {
      const li = document.createElement('li');
      li.textContent = w;
      ul.appendChild(li);
    }
  }

  function showResults() {
    const n = state.correct.length;
    el.resultScore.textContent = n;
    let label;
    if (n === 0) label = 'Příště to vyjde!';
    else if (n < 4) label = 'Zahřívací kolo!';
    else if (n < 8) label = 'Pěkný výsledek!';
    else if (n < 12) label = 'Skvělé!';
    else label = 'Jste mistři hádání!';
    el.resultLabel.textContent =
      `${plural(n, 'uhodnuté slovo', 'uhodnutá slova', 'uhodnutých slov')} · ${label} (${state.themeName})`;
    fillList(el.listCorrect, state.correct);
    fillList(el.listSkipped, state.skipped);
    show('results');
  }

  // ---------- Klávesnice ----------
  document.addEventListener('keydown', (e) => {
    if (e.repeat) return;

    if (state.screen === 'game') {
      if (e.code === 'Space') {
        e.preventDefault();
        mark(true);
      } else if (e.code === 'ControlLeft') {
        e.preventDefault();
        mark(false);
      } else if (e.code === 'Escape') {
        abortToMenu();
      }
    } else if (state.screen === 'countdown') {
      if (e.code === 'Escape') abortToMenu();
    } else if (state.screen === 'results') {
      if (e.code === 'Enter') show('menu');
    } else if (state.screen === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        show('menu');
      }
    } else if (state.screen === 'menu') {
      if (e.code === 'Escape') show('title');
    } else if (state.screen === 'tilttest') {
      if (e.code === 'Escape') closeTiltTest();
    }
  });

  el.btnCorrect.addEventListener('click', () => mark(true));
  el.btnSkip.addEventListener('click', () => mark(false));
  el.btnAgain.addEventListener('click', () => show('menu'));

  // Podržení prstu na čísle se zbývajícími sekundami ukončí kolo a vrátí na volbu témat
  // (na počítači to samé dělá Esc). Číslo se při držení zvětšuje, aby bylo vidět, že se něco děje.
  let holdTimeout = null;
  const cancelHold = () => {
    clearTimeout(holdTimeout);
    holdTimeout = null;
    el.timer.classList.remove('holding');
  };
  el.timer.addEventListener('pointerdown', () => {
    if (state.screen !== 'game') return;
    cancelHold();
    el.timer.classList.add('holding');
    holdTimeout = setTimeout(() => {
      cancelHold();
      if (state.screen !== 'game') return;
      vibrate(VIBRATE_SHORT_MS);
      abortToMenu();
    }, HOLD_TO_QUIT_MS);
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
    el.timer.addEventListener(type, cancelHold);
  }
  el.timer.addEventListener('contextmenu', (e) => e.preventDefault()); // dlouhý stisk nesmí otevřít nabídku
  el.btnPlay.addEventListener('click', () => {
    goFullscreen();
    enableTilt(); // iPhone se tady zeptá na povolení pohybu (musí to být z kliknutí)
    show('menu');
  });
  el.btnTiltTest.addEventListener('click', openTiltTest);
  el.btnTiltBack.addEventListener('click', closeTiltTest);
  el.btnBack.addEventListener('click', () => show('title'));

  window.addEventListener('resize', () => {
    if (state.screen === 'game' && state.currentWord) showWord(state.currentWord);
  });

  // ---------- Naklánění mobilu ----------
  // Telefon drží hádající u čela, displej směřuje ven.
  // Nahoru (displej ke stropu) = uhodnuto, dolů (displej k podlaze) = další slovo.
  // Používáme složku gravitace kolmou na displej (osa z) - funguje na výšku i na šířku.
  // Neměříme absolutní úhel, ale ODCHYLKU od výchozí polohy (středu). Střed se na začátku nastaví
  // během POSLEDNÍ sekundy odpočtu 3-2-1 a během hry se průběžně posouvá za telefonem (vážený
  // průměr, viz centerFollowPerSec), takže nezáleží na tom, jak a kam hádající telefon drží (proti publiku
  // sedícímu na zemi nebo stojícímu). Vyhodnocení pohybu je v tilt-detector.js.
  const tilt = {
    enabled: false,
    status: 'idle',   // idle | granted | denied | unsupported | error
    sign: 1,          // iOS hlásí opačné znaménko než Android
    detector: createTiltDetector(),
    events: 0,        // kolik událostí ze senzoru už přišlo (pro test)
    calibrating: false,      // odpočet: právě je poslední sekunda, nastavuje se střed
    testFresh: false,        // test: po otevření se střed jedním vzorkem nastaví na aktuální polohu
    testTimeout: null,
    testDir: null,    // test: poslední zachycený pohyb
    testDirAt: 0,
  };

  async function enableTilt() {
    if (tilt.enabled) return 'granted';
    if (!('DeviceMotionEvent' in window)) {
      tilt.status = 'unsupported';
      return tilt.status;
    }
    try {
      if (typeof DeviceMotionEvent.requestPermission === 'function') {
        const result = await DeviceMotionEvent.requestPermission();
        if (result !== 'granted') {
          tilt.status = 'denied';
          return tilt.status;
        }
        tilt.sign = -1;
      }
      window.addEventListener('devicemotion', onMotion);
      tilt.enabled = true;
      tilt.status = 'granted';
    } catch (e) {
      tilt.status = 'error';
    }
    return tilt.status;
  }

  function onMotion(e) {
    const g = e.accelerationIncludingGravity;
    if (!g || g.z === null || g.z === undefined) return;

    tilt.events++;
    // Senzor opravdu posílá data: tlačítka ve hře se na mobilu můžou schovat (viz style.css)
    if (tilt.events === 1) document.body.classList.add('tilt-ok');
    const now = performance.now();
    const z = (g.z / 9.81) * tilt.sign;

    // Režim detektoru:
    //  - hra: hlásí pohyb
    //  - odpočet: střed se nastavuje jen v poslední sekundě, jinak se jen sleduje poloha
    //  - test: hlásí pohyb jako hra (střed se posouvá sám); první vzorek po otevření testu jen
    //    nastaví střed na aktuální polohu, ať nezačíná na staré poloze z minulého kola
    let mode = 'idle';
    if (state.screen === 'game') mode = 'active';
    else if (state.screen === 'countdown' && tilt.calibrating) mode = 'calibrate';
    else if (state.screen === 'tilttest') {
      mode = tilt.testFresh ? 'calibrate' : 'active';
      tilt.testFresh = false;
    }

    const r = tilt.detector.update(now, z, mode);

    if (state.screen === 'tilttest') {
      renderTiltTest(r, now);
    } else if (state.screen === 'game' && r.dir) {
      mark(r.dir === 'up');
    }
  }

  // ---------- Test naklánění (na titulní straně) ----------
  const fmtDeg = (x) => {
    const r = Math.round(x);
    return (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r) + '°';
  };

  // Poloha na sloupci v %: nahoře +90° (displej ke stropu), dole −90° (k podlaze).
  const gaugeY = (deg) => ((90 - Math.max(-90, Math.min(90, deg))) / 180) * 100;

  // Popisky na stejné straně se nesmí překrývat: seřadí se a rozestoupí o minGap px.
  function spreadLabels(lines, minGap) {
    const gaugeH = el.gauge.clientHeight;
    const items = lines.map(({ line, deg }) => ({
      span: line.querySelector('.lbl'),
      y: (gaugeY(deg) / 100) * gaugeH,
    }));
    items.sort((a, b) => a.y - b.y);
    let prev = -Infinity;
    for (const it of items) {
      const y = Math.max(it.y, prev + minGap);
      it.span.style.marginTop = (y - it.y) + 'px';
      prev = y;
    }
  }

  // v = { angle, center, upAt, downAt, rearmAt }  (rearmAt: úhel, ke kterému se má telefon vrátit; null = bez čáry)
  function renderGauge(v) {
    const set = (line, deg, text) => {
      line.style.top = gaugeY(deg) + '%';
      line.querySelector('.lbl').textContent = text;
    };
    set(el.gaugeVertical, 0, 'svisle 0°');
    set(el.gaugeUp, v.upAt, '⬆ ' + fmtDeg(v.upAt));
    set(el.gaugeDown, v.downAt, '⬇ ' + fmtDeg(v.downAt));
    set(el.gaugeCenter, v.center, 'střed ' + fmtDeg(v.center));
    set(el.gaugeNow, v.angle, 'teď ' + fmtDeg(v.angle));
    // Čára návratu: jen po ohlášení pohybu (dokud se telefon nevrátí), bez textu
    if (v.rearmAt === null || v.rearmAt === undefined) {
      el.gaugeReturn.style.display = 'none';
    } else {
      el.gaugeReturn.style.display = 'block';
      el.gaugeReturn.style.top = gaugeY(v.rearmAt) + '%';
    }
    el.gaugeZoneUp.style.height = gaugeY(v.upAt) + '%';
    el.gaugeZoneDown.style.height = (100 - gaugeY(v.downAt)) + '%';
    // Seznam hodnot (na šířku): řádky seřazené podle úhlu shora dolů, stejně jako čáry ve sloupci
    const legend = [
      [el.legUp, v.upAt], [el.legNow, v.angle], [el.legCenter, v.center],
      [el.legVertical, 0], [el.legDown, v.downAt],
    ];
    legend.forEach(([row, deg]) => { row.querySelector('.v').textContent = fmtDeg(deg); });
    legend.slice().sort((a, b) => b[1] - a[1]).forEach(([row], i) => { row.style.order = i; });
    spreadLabels([
      { line: el.gaugeVertical, deg: 0 },
      { line: el.gaugeUp, deg: v.upAt },
      { line: el.gaugeDown, deg: v.downAt },
    ], 16);
    spreadLabels([
      { line: el.gaugeCenter, deg: v.center },
      { line: el.gaugeNow, deg: v.angle },
    ], 16);
  }

  // Výchozí vzhled sloupce ještě před prvními daty ze senzoru
  function renderGaugeIdle() {
    const o = tilt.detector.options;
    renderGauge({ angle: 0, center: 0, upAt: o.upDeg, downAt: -o.downDeg });
  }

  // r = výsledek tilt.detector.update()
  function renderTiltTest(r, now) {
    // Zachycený pohyb zůstane chvíli vidět a telefon krátce zavibruje (jako ve hře).
    if (r.dir) {
      tilt.testDir = r.dir;
      tilt.testDirAt = now;
      vibrate(VIBRATE_SHORT_MS);
    }
    const recent = tilt.testDir && now - tilt.testDirAt < TILT_TEST_SHOW_MS;

    renderGauge(r);

    el.ttArrow.textContent = recent
      ? (tilt.testDir === 'up' ? '⬆️ Uhodnuto' : '⬇️ Další slovo')
      : (r.armed ? '↔️ Připraveno' : '↔️ Vrať telefon do středu');
    el.ttArrow.className = 'tt-arrow' + (recent ? ' ' + tilt.testDir : '');
    // Stavový text je jen pro chybové hlášky (viz openTiltTest); jakmile data chodí, zmizí.
    el.ttStatus.textContent = '';
  }

  async function openTiltTest() {
    show('tilttest');
    tilt.testFresh = true; // bez odpočtu: kreslí se hned, střed začne na první naměřené poloze
    tilt.testDir = null;
    renderGaugeIdle();
    el.ttArrow.textContent = '⏳';
    el.ttArrow.className = 'tt-arrow';
    el.ttStatus.textContent = 'Zjišťuji senzory…';
    const eventsBefore = tilt.events;
    const status = await enableTilt();
    if (state.screen !== 'tilttest') return;

    if (status === 'denied') {
      el.ttStatus.textContent = 'Přístup k pohybu je zamítnutý. Na iPhonu úplně zavři Safari, otevři stránku znovu a povol přístup.';
      return;
    }
    if (status === 'unsupported' || status === 'error') {
      el.ttStatus.textContent = 'Tento prohlížeč senzory pohybu nepodporuje.';
      return;
    }
    clearTimeout(tilt.testTimeout);
    tilt.testTimeout = setTimeout(() => {
      if (state.screen === 'tilttest' && tilt.events === eventsBefore) {
        el.ttArrow.textContent = '❌';
        el.ttStatus.textContent =
          'Telefon neposílá žádná data o pohybu. Stránka musí být na https:// a v nastavení prohlížeče ' +
          'musí být povoleny pohybové senzory. Pokud to nepomůže, zkus jiný prohlížeč (Chrome nebo Safari).';
      }
    }, 2500);
  }

  function closeTiltTest() {
    clearTimeout(tilt.testTimeout);
    show('title');
  }

  // ---------- Start ----------
  buildMenu();
  show('title');
})();
