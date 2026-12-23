(() => {
  'use strict';

  // ---------- Nastavení ----------
  const ROUND_SECONDS = 60;      // délka kola
  const COUNTDOWN_SECONDS = 3;   // odpočet před začátkem
  const TILT_THRESHOLD = 0.45;   // o kolik se musí obrazovka naklonit od výchozí polohy (0,45 ≈ 27°)
  const TILT_NEUTRAL = 0.25;     // pod touto odchylkou je telefon "zpátky ve středu" (≈ 14°)
  const TILT_COOLDOWN_MS = 500;  // pauza mezi dvěma naklopeními
  const VIBRATE_SHORT_MS = 60;   // krátké zavibrování při označení slova
  const VIBRATE_LONG_MS = 600;   // dlouhé zavibrování po uplynutí kola
  const TILT_TEST_SETUP_MS = COUNTDOWN_SECONDS * 1000; // test naklánění: stejný odpočet jako před hrou (čas na zvednutí telefonu k čelu)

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

    let n = COUNTDOWN_SECONDS;
    const step = () => {
      if (n === 0) {
        beep(1320, 0.35);
        startGame();
        return;
      }
      el.countdownNumber.textContent = n;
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
    tilt.armed = true; // střed (výchozí poloha) se zapamatoval během odpočtu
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
  // Neměříme absolutní úhel, ale ODCHYLKU od výchozí polohy: ta se průběžně zapamatovává
  // (na úvodních obrazovkách a hlavně během odpočtu 3-2-1), takže nezáleží na tom, jak
  // přesně telefon hádající drží.
  const tilt = {
    enabled: false,
    status: 'idle',   // idle | granted | denied | unsupported | error
    sign: 1,          // iOS hlásí opačné znaménko než Android
    baseline: null,   // zapamatovaná výchozí poloha
    armed: true,      // false = čekáme, až se telefon vrátí do středu
    lastAt: 0,
    events: 0,        // kolik událostí ze senzoru už přišlo (pro test)
    testReadyAt: 0,
    testTimeout: null,
    testDir: null,    // poslední směr zobrazený v testu (aby se vibrovalo jen při změně)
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
    if (tilt.baseline === null) tilt.baseline = z;

    const inGame = state.screen === 'game';
    const inTest = state.screen === 'tilttest' && now >= tilt.testReadyAt;

    if (!inGame && !inTest) {
      // kalibrace: zapamatovat si aktuální polohu jako střed
      tilt.baseline += (z - tilt.baseline) * 0.15;
      tilt.armed = true;
      if (state.screen === 'tilttest') {
        // Stejně jako odpočet před hrou: během něj zvedni telefon k čelu, střed se nastaví tam.
        const secondsLeft = Math.max(1, Math.ceil((tilt.testReadyAt - now) / 1000));
        el.ttArrow.textContent = '⏳ ' + secondsLeft;
        el.ttArrow.className = 'tt-arrow';
        el.ttStatus.textContent = 'Zvedni telefon k čelu a drž ho v klidu, nastavuje se střed…';
      }
      return;
    }

    const delta = z - tilt.baseline;
    const dir = delta > TILT_THRESHOLD ? 'up' : delta < -TILT_THRESHOLD ? 'down' : null;

    if (inTest) {
      if (dir && dir !== tilt.testDir) vibrate(VIBRATE_SHORT_MS); // stejná odezva jako ve hře
      tilt.testDir = dir;
      el.ttArrow.textContent = dir === 'up' ? '⬆️ Uhodnuto' : dir === 'down' ? '⬇️ Další slovo' : '↔️ Střed';
      el.ttArrow.className = 'tt-arrow' + (dir ? ' ' + dir : '');
      el.ttStatus.textContent = 'Senzor funguje ✓ (odchylka ' + delta.toFixed(2) + ')';
      if (Math.abs(delta) < TILT_NEUTRAL) tilt.baseline += delta * 0.005; // stejně jako ve hře
      return;
    }

    // ve hře
    if (Math.abs(delta) < TILT_NEUTRAL) {
      tilt.armed = true;
      tilt.baseline += delta * 0.005; // velmi pomalu se přizpůsobit, kdyby telefon pomalu ujížděl
      return;
    }
    if (!tilt.armed || !dir || now - tilt.lastAt < TILT_COOLDOWN_MS) return;
    tilt.lastAt = now;
    tilt.armed = false;
    mark(dir === 'up');
  }

  // ---------- Test naklánění (na titulní straně) ----------
  async function openTiltTest() {
    show('tilttest');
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
    tilt.testReadyAt = performance.now() + TILT_TEST_SETUP_MS;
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
