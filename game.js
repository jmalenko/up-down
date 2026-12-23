(() => {
  'use strict';

  // ---------- Nastavení ----------
  const ROUND_SECONDS = 60;      // délka kola
  const COUNTDOWN_SECONDS = 3;   // odpočet před začátkem
  const TILT_THRESHOLD = 0.65;   // jak moc se musí obrazovka naklonit (0 = svisle, 1 = vodorovně)
  const TILT_NEUTRAL = 0.4;      // pod touto hodnotou je telefon "zpátky ve středu"
  const TILT_COOLDOWN_MS = 500;  // pauza mezi dvěma naklopeními

  // ---------- Pomocné ----------
  const $ = (id) => document.getElementById(id);
  const screens = {
    title: $('screen-title'),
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
    invertTilt: $('invert-tilt'),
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
    tiltArmed: false,
    lastTiltAt: 0,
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

  // ---------- Displej nezhasne během kola ----------
  let wakeLock = null;
  async function lockScreen() {
    try {
      if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
    } catch (e) { /* nevadí */ }
  }
  function unlockScreen() {
    try {
      if (wakeLock) wakeLock.release().catch(() => {});
    } catch (e) { /* nevadí */ }
    wakeLock = null;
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
    lockScreen();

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
    state.tiltArmed = false; // naklánění se aktivuje, až bude telefon ve svislé poloze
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
    unlockScreen();
    beep(300, 0.6, 0.2);
    if (document.activeElement) document.activeElement.blur();
    state.currentWord = null;
    showResults();
  }

  function abortToMenu() {
    stopTimers();
    unlockScreen();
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
    }
  });

  el.btnCorrect.addEventListener('click', () => mark(true));
  el.btnSkip.addEventListener('click', () => mark(false));
  el.btnAgain.addEventListener('click', () => show('menu'));
  el.btnPlay.addEventListener('click', () => show('menu'));
  el.btnBack.addEventListener('click', () => show('title'));

  window.addEventListener('resize', () => {
    if (state.screen === 'game' && state.currentWord) showWord(state.currentWord);
  });

  // ---------- Naklánění mobilu ----------
  // Telefon drží hádající u čela, displej směřuje ven. Svisle = střed.
  // Nahoru (displej ke stropu) = uhodnuto, dolů (displej k podlaze) = další slovo.
  // Používáme složku gravitace kolmou na displej (osa z) - funguje na výšku i na šířku.
  let tiltEnabled = false;
  let motionSign = 1; // iOS hlásí opačné znaménko než Android

  async function enableTilt() {
    if (tiltEnabled || !('DeviceMotionEvent' in window)) return;
    try {
      if (typeof DeviceMotionEvent.requestPermission === 'function') {
        const result = await DeviceMotionEvent.requestPermission();
        if (result !== 'granted') return;
        motionSign = -1;
      }
      window.addEventListener('devicemotion', onMotion);
      tiltEnabled = true;
    } catch (e) { /* senzory nejsou k dispozici, hra funguje s klávesnicí/tlačítky */ }
  }

  function onMotion(e) {
    if (state.screen !== 'game') return;
    const g = e.accelerationIncludingGravity;
    if (!g || g.z === null || g.z === undefined) return;

    const z = (g.z / 9.81) * motionSign * (el.invertTilt.checked ? -1 : 1);
    const now = performance.now();

    if (!state.tiltArmed) {
      if (Math.abs(z) < TILT_NEUTRAL) state.tiltArmed = true;
      return;
    }
    if (now - state.lastTiltAt < TILT_COOLDOWN_MS) return;

    if (z > TILT_THRESHOLD) {
      state.lastTiltAt = now;
      state.tiltArmed = false;
      mark(true);
    } else if (z < -TILT_THRESHOLD) {
      state.lastTiltAt = now;
      state.tiltArmed = false;
      mark(false);
    }
  }

  // ---------- Start ----------
  buildMenu();
  show('title');
})();
