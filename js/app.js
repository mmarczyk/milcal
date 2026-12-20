/* ═══════════════════════════════════════════════════
   MilCal — main application controller
   ═══════════════════════════════════════════════════ */
const App = (() => {

  // ── State ────────────────────────────────────────
  let _settings = {
    apiKey:  '',
    model:   'gemini-3.5-flash-lite',
    name:    'Żołnierz',
    notif:   false
  };
  let _currentPage  = 'dashboard';
  let _pendingPlan  = null;   // plan ready to start
  let _toastTimeout = null;

  // ── Boot ─────────────────────────────────────────
  async function boot() {
    const saved = await DB.get('settings');
    if (saved) Object.assign(_settings, saved);
    // Migrate retired models saved in older versions
    const MODEL_MAP = {
      'gemini-1.5-pro': 'gemini-3.5-flash-lite', 'gemini-2.0-flash': 'gemini-3.5-flash-lite',
      'gemini-2.5-flash': 'gemini-3.5-flash-lite', 'gemini-2.5-pro': 'gemini-3.5-flash-lite'
    };
    if (MODEL_MAP[_settings.model]) _settings.model = MODEL_MAP[_settings.model];

    renderSettings();
    await renderDashboard();

    // Hide splash
    setTimeout(() => {
      document.getElementById('splash').style.opacity = '0';
      setTimeout(() => {
        document.getElementById('splash').classList.add('hidden');
        document.getElementById('app').classList.remove('hidden');
      }, 400);
    }, 800);

    // Register service worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }

    // Chip toggle behaviour
    document.querySelectorAll('.chip').forEach(btn => {
      btn.addEventListener('click', () => btn.classList.toggle('active'));
    });
  }

  // ── Navigation ───────────────────────────────────
  function goTo(page) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.page === page);
    });

    const el = document.getElementById(`page-${page}`);
    if (el) el.classList.add('active');

    const titles = {
      dashboard: 'Dashboard',
      generate:  'Generuj trening',
      workout:   'Trening',
      history:   'Postępy',
      settings:  'Ustawienia'
    };
    document.getElementById('page-title').textContent = titles[page] ?? page;

    const backBtn = document.getElementById('btn-back');
    backBtn.classList.toggle('hidden', !['workout', 'settings'].includes(page));

    _currentPage = page;

    if (page === 'dashboard') renderDashboard();
    if (page === 'history')   renderHistory();
    if (page === 'settings')  renderSettings();
  }

  // ── Dashboard ────────────────────────────────────
  async function renderDashboard() {
    const workouts = await DB.getAllWorkouts();
    const { current, best } = Workout.computeStreak(workouts);

    document.getElementById('streak-count').textContent     = current;
    document.getElementById('stat-total-workouts').textContent = workouts.length;
    document.getElementById('stat-best-streak').textContent    = best;
    document.getElementById('stat-total-reps').textContent     =
      workouts.reduce((s, w) => s + (w.total_reps ?? 0), 0);

    const now = new Date();
    document.getElementById('hero-date').textContent =
      now.toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' });
    document.getElementById('hero-greeting').textContent =
      greeting(_settings.name);

    // Weekly bar chart
    const { days, reps } = Workout.weeklyReps(workouts);
    Charts.weeklyBar('chart-week', days, reps);

    // Today card
    renderTodayCard(workouts);
  }

  function renderTodayCard(workouts) {
    const today = new Date().toISOString().split('T')[0];
    const todayDone = workouts.filter(w => w.date === today);
    const plan = Workout.getPlan();
    const box  = document.getElementById('today-content');

    if (todayDone.length) {
      const w = todayDone[todayDone.length - 1];
      box.innerHTML = `
        <div style="color:var(--success);font-weight:700;font-size:1.1rem">✓ Trening wykonany!</div>
        <p>${w.planName ?? 'Trening'} — ${w.total_reps ?? 0} powtórzeń</p>
        <button class="btn btn-outline mt-1" onclick="App.goTo('generate')">Zrób kolejny</button>`;
    } else if (plan) {
      box.innerHTML = `
        <p><strong>${plan.name}</strong></p>
        <p class="muted">${plan.exercises?.length ?? 0} ćwiczeń · ${plan.duration_min} min</p>
        <button class="btn btn-primary mt-1" onclick="App.startWorkout()">▶ Zacznij</button>`;
    } else {
      box.innerHTML = `
        <p class="muted">Brak zaplanowanego treningu</p>
        <button class="btn btn-primary mt-1" onclick="App.goTo('generate')">Wygeneruj z AI ✨</button>`;
    }
  }

  // ── Generate workout ─────────────────────────────
  async function generateWorkout() {
    const apiKey = _settings.apiKey;
    if (!apiKey) {
      toast('Ustaw klucz Gemini API w Ustawieniach ⚙');
      goTo('settings');
      return;
    }

    const level    = document.getElementById('gen-level').value;
    const duration = document.getElementById('gen-duration').value;
    const focus    = [...document.querySelectorAll('#gen-focus .chip.active')]
                       .map(c => c.dataset.val);
    const notes    = document.getElementById('gen-notes').value.trim();

    if (!focus.length) { toast('Wybierz przynajmniej jedno skupienie'); return; }

    const resultBox  = document.getElementById('gen-result');
    const loadingBox = document.getElementById('gen-loading');
    const planBox    = document.getElementById('gen-plan');
    const btn        = document.getElementById('btn-generate');

    resultBox.classList.remove('hidden');
    loadingBox.classList.remove('hidden');
    planBox.classList.add('hidden');
    btn.disabled = true;

    try {
      const prompt = Gemini.buildWorkoutPrompt({ level, duration, focus, notes });
      const raw    = await Gemini.generate(prompt, { apiKey, model: _settings.model });

      // Strip markdown fences if present
      const jsonStr = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const plan    = Workout.normalizePlan(JSON.parse(jsonStr));

      Workout.loadPlan(plan);
      _pendingPlan = plan;
      renderGeneratedPlan(plan, planBox);

      loadingBox.classList.add('hidden');
      planBox.classList.remove('hidden');
      toast('Plan treningu gotowy! 💪');
    } catch (err) {
      loadingBox.classList.add('hidden');
      planBox.classList.remove('hidden');
      planBox.innerHTML = `<div class="card" style="border-color:var(--danger)">
        <p style="color:var(--danger)">Błąd: ${err.message}</p>
      </div>`;
      toast(`Błąd: ${err.message}`, 5000);
    } finally {
      btn.disabled = false;
    }
  }

  function renderGeneratedPlan(plan, container) {
    const exItems = plan.exercises.map(ex => `
      <div class="exercise-item">
        <div class="ex-main">
          ${Anim.html(ex, { size: 84 })}
          <div>
            <div class="ex-name">${ex.emoji ?? ''} ${ex.name}</div>
            <div class="ex-desc">${ex.tip ?? ''}</div>
          </div>
        </div>
        <div class="ex-sets">${ex.sets}×${Workout.isTimed(ex) ? ex.duration_sec + ' s' : ex.reps}<br><span style="color:var(--muted);font-size:.7rem">${ex.rest_sec}s odpocz.</span></div>
      </div>`).join('');

    container.innerHTML = `
      <div class="gen-plan-card">
        <h3>${plan.name}</h3>
        <p class="muted" style="margin-bottom:.75rem">⏱ ${plan.duration_min} min · ${plan.exercises.length} ćwiczeń</p>

        ${plan.warmup?.length ? `
          <p style="color:var(--muted);font-size:.8rem;text-transform:uppercase;letter-spacing:.5px;margin-bottom:.4rem">Rozgrzewka</p>
          ${plan.warmup.map(w => `<div class="exercise-item"><div class="ex-main">${Anim.html(w, { size: 84 })}<div>${w.emoji} ${w.name}</div></div><div class="ex-sets">${w.duration_sec}s</div></div>`).join('')}
          <hr style="border-color:var(--border);margin:.75rem 0">
        ` : ''}

        <p style="color:var(--muted);font-size:.8rem;text-transform:uppercase;letter-spacing:.5px;margin-bottom:.4rem">Ćwiczenia</p>
        ${exItems}

        ${plan.cooldown?.length ? `
          <hr style="border-color:var(--border);margin:.75rem 0">
          <p style="color:var(--muted);font-size:.8rem;text-transform:uppercase;letter-spacing:.5px;margin-bottom:.4rem">Schładzanie</p>
          ${plan.cooldown.map(c => `<div class="exercise-item"><div class="ex-main">${Anim.html(c, { size: 84 })}<div>${c.emoji} ${c.name}</div></div><div class="ex-sets">${c.duration_sec}s</div></div>`).join('')}
        ` : ''}

        ${plan.motivation ? `
          <div style="margin-top:.75rem;padding:.75rem;background:var(--bg3);border-radius:8px;font-style:italic;color:var(--accent);text-align:center">
            "${plan.motivation}"
          </div>
        ` : ''}

        <button class="btn btn-primary w-full" style="margin-top:.75rem" onclick="App.startWorkout()">
          ▶ Rozpocznij trening
        </button>
      </div>`;
  }

  // ── Active workout ───────────────────────────────
  function startWorkout() {
    const plan = Workout.getPlan();
    if (!plan) { toast('Brak planu treningu'); return; }

    stopTimer();
    const session = Workout.startSession(plan);
    document.getElementById('workout-name').textContent = plan.name;
    renderExerciseTrackers(session);
    goTo('workout');
  }

  const PARTS = {
    warmup:   { title: '🔥 Rozgrzewka',  start: '▶ Start rozgrzewki', short: 'Rozgrzewka',  done: 'Rozgrzewka zrobiona! Czas na serie 💪' },
    cooldown: { title: '🧘 Schładzanie', start: '▶ Start schładzania', short: 'Schładzanie', done: 'Schładzanie zrobione! Dobra robota 🎖' }
  };

  function renderPart(items, part) {
    if (!items?.length) return '';
    const P = PARTS[part];
    const total = items.reduce((s, w) => s + (w.duration_sec || 30), 0);
    return `
      <div class="ex-tracker warmup-card">
        <div class="ex-tracker-name">${P.title}</div>
        <div class="ex-tracker-target">${items.length} ćwiczeń · ok. ${Math.ceil(total / 60)} min</div>
        <button class="btn btn-primary w-full" style="margin:.6rem 0" onclick="App.startWarmup('${part}')">${P.start}</button>
        ${items.map((w, wi) => `
          <div class="exercise-item">
            <div class="ex-main">
              ${Anim.html(w, { size: 84 })}
              <div><div class="ex-name">${w.emoji ?? ''} ${w.name}</div>
                   <div class="ex-desc">${w.duration_sec || 30} s</div></div>
            </div>
            <button class="set-btn" id="${part}-${wi}" onclick="App.startWarm('${part}',${wi})" aria-label="Start: ${w.name}">▶</button>
          </div>`).join('')}
      </div>`;
  }

  function renderExerciseTrackers(session) {
    const exercises = session.exercises;
    const list = document.getElementById('exercise-list');
    list.innerHTML = renderPart(session.warmup, 'warmup') + exercises.map((ex, ei) => `
      <div class="ex-tracker">
        <div class="ex-tracker-header">
          <div>
            <div class="ex-visual">${Anim.html(ex, { size: 200 }) || ex.emoji}</div>
            <div class="ex-tracker-name">${ex.name}</div>
            <div class="ex-tracker-target">${ex.sets} serie × ${Workout.isTimed(ex) ? ex.duration_sec + ' s (na czas)' : ex.reps + ' powt.'} · ${ex.rest_sec}s przerwy</div>
          </div>
        </div>
        ${ex.tip ? `<p class="muted" style="font-size:.8rem;margin-bottom:.5rem">${ex.tip}</p>` : ''}
        <div class="sets-row">
          <span class="set-label">Serie:</span>
          ${Array.from({ length: ex.sets }, (_, si) => `
            <button class="set-btn" id="set-${ei}-${si}"
              onclick="App.startSet(${ei},${si})">
              ${si + 1}
            </button>`).join('')}
        </div>
      </div>`).join('') + renderPart(session.cooldown, 'cooldown');
  }

  function toggleSet(ei, si) {
    Workout.toggleSet(ei, si);
    const btn = document.getElementById(`set-${ei}-${si}`);
    if (btn) btn.classList.toggle('done');
  }

  // ── Set & rest timer ─────────────────────────────
  const PREP_SEC = 5;          // get-into-position countdown before timed work
  let _st = null;              // { kind:'ex'|'warm', mode:'prep'|'work'|'rest', ei,si | wi, t0, total, auto }
  let _stIv = null;
  let _audio = null;
  let _lastBeep = -1;
  let _wakeLock = null;

  const fmtClock = s => {
    s = Math.max(0, Math.ceil(s));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };

  function beep(freq = 880, ms = 150) {
    try {
      _audio ??= new (window.AudioContext || window.webkitAudioContext)();
      if (_audio.state === 'suspended') _audio.resume();
      const o = _audio.createOscillator(), g = _audio.createGain();
      o.frequency.value = freq; g.gain.value = 0.15;
      o.connect(g); g.connect(_audio.destination);
      o.start(); o.stop(_audio.currentTime + ms / 1000);
    } catch { /* audio unavailable */ }
  }
  const buzz = p => { try { navigator.vibrate?.(p); } catch {} };

  async function holdScreen(on) {
    try {
      if (on && !_wakeLock && navigator.wakeLock) {
        _wakeLock = await navigator.wakeLock.request('screen');
        _wakeLock.addEventListener('release', () => { _wakeLock = null; });
      } else if (!on && _wakeLock) {
        await _wakeLock.release(); _wakeLock = null;
      }
    } catch { /* not supported / denied */ }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && _st) holdScreen(true);
  });

  const btnId = (kind, a, b) => kind === 'warm' ? `${a}-${b}` : `set-${a}-${b}`;

  function setActiveBtn(id) {
    document.querySelectorAll('.set-btn.active').forEach(b => b.classList.remove('active'));
    if (id) document.getElementById(id)?.classList.add('active');
  }

  /** First unfinished set, scanning from exercise `from` (wraps around). */
  function nextSet(from = 0) {
    const s = Workout.getSession();
    if (!s) return null;
    const n = s.exercises.length;
    for (let k = 0; k < n; k++) {
      const ei = (from + k) % n;
      const si = s.exercises[ei].done.findIndex(d => !d);
      if (si !== -1) return { ei, si, ex: s.exercises[ei] };
    }
    return null;
  }

  function stopTimer() {
    clearInterval(_stIv); _stIv = null; _st = null;
    setActiveBtn(null);
    const st = document.getElementById('set-timer');
    if (st) { st.classList.add('hidden'); st._key = null; }
    holdScreen(false);
  }

  function enterMode(mode, extra = {}) {
    _st = { ..._st, mode, t0: Date.now(), ...extra };
    _lastBeep = -1;
    clearInterval(_stIv);
    _stIv = setInterval(tick, 250);
    tick();
  }

  function beginTimer(id) {
    beep(0.001, 1);                            // unlock audio on this user gesture
    holdScreen(true);
    setActiveBtn(id);
    document.getElementById('set-timer').classList.remove('hidden');
  }

  // ── Warm-up ──
  const warmItem = (part, wi) => Workout.getSession()?.[part]?.[wi];
  const warmSec  = w => w?.duration_sec > 0 ? w.duration_sec : 30;

  function setWarmBtn(part, wi, done) {
    const b = document.getElementById(`${part}-${wi}`);
    if (!b) return;
    b.classList.toggle('done', done);
    b.textContent = done ? '✓' : '▶';
  }

  /** Run the whole warm-up one item after another. */
  function startWarmup(part = 'warmup') {
    const w = Workout.getSession()?.[part] ?? [];
    if (!w.length) return;
    let wi = w.findIndex(x => !x.done);
    if (wi === -1) { w.forEach((x, i) => { x.done = false; setWarmBtn(part, i, false); }); wi = 0; }
    startWarm(part, wi, true);
  }

  /** Start a single warm-up item (tap again on a finished one to undo). */
  function startWarm(part, wi, auto = false) {
    const w = warmItem(part, wi);
    if (!w) return;
    if (w.done && !auto) {
      w.done = false; setWarmBtn(part, wi, false);
      if (_st?.kind === 'warm' && _st.part === part && _st.wi === wi) stopTimer();
      return;
    }
    beginTimer(btnId('warm', part, wi));
    _st = { kind: 'warm', part, wi, auto };
    enterMode('prep', { total: PREP_SEC });
  }

  function finishWarm(autoEnd) {
    const { part, wi, auto } = _st;
    const w = warmItem(part, wi);
    if (!w) return stopTimer();
    w.done = true;
    w.set_time = _st.mode === 'work' ? (autoEnd ? warmSec(w) : Math.round((Date.now() - _st.t0) / 1000)) : 0;
    setWarmBtn(part, wi, true);
    setActiveBtn(null);

    const all  = Workout.getSession()[part];
    const next = all.findIndex((x, i) => i > wi && !x.done);
    if (autoEnd) { beep(660, 400); buzz(300); }
    if (auto && next !== -1) {
      beginTimer(btnId('warm', part, next));
      _st = { kind: 'warm', part, wi: next, auto: true };
      return enterMode('prep', { total: PREP_SEC });
    }
    stopTimer();
    if (!all.some(x => !x.done)) toast(PARTS[part].done, 4000);
  }

  // ── Exercise sets ──
  /** Tap on a set: start its timer (or undo if the set is already done). */
  function startSet(ei, si) {
    const ex = Workout.getSession()?.exercises[ei];
    if (!ex) return;

    if (ex.done[si]) {                         // undo a finished set
      toggleSet(ei, si);
      if (_st?.kind === 'ex' && _st.ei === ei && _st.si === si) stopTimer();
      return;
    }

    beginTimer(btnId('ex', ei, si));
    _st = { kind: 'ex', ei, si };
    if (Workout.isTimed(ex)) enterMode('prep', { total: PREP_SEC });
    else                     enterMode('work', { total: null });
  }

  /** "Start now" during the get-ready countdown. */
  function skipPrep() {
    if (_st?.mode !== 'prep') return;
    const ex = _st.kind === 'warm' ? warmItem(_st.part, _st.wi) : Workout.getSession()?.exercises[_st.ei];
    enterMode('work', { total: _st.kind === 'warm' ? warmSec(ex) : ex.duration_sec });
  }

  /** Finish the running set/item (button, or when a timed one reaches 0). */
  function finishSet(auto = false) {
    if (!_st || (_st.mode !== 'work' && _st.mode !== 'prep')) return;
    if (_st.kind === 'warm') return finishWarm(auto);

    const { ei, si } = _st;
    const ex = Workout.getSession()?.exercises[ei];
    if (!ex) return stopTimer();

    const elapsed = Math.round((Date.now() - _st.t0) / 1000);
    const sec = (_st.mode === 'prep') ? 0
      : (auto && _st.total) ? _st.total : elapsed;
    if (!ex.done[si]) toggleSet(ei, si);
    Workout.recordSetTime(ei, si, sec);
    setActiveBtn(null);

    if (!nextSet()) {                          // whole workout done
      beep(660, 400); buzz([200, 100, 200]);
      stopTimer();
      toast('Wszystkie serie zrobione! Zakończ trening ✓', 4000);
      return;
    }
    if (auto) { beep(660, 500); buzz(400); }
    if (!(ex.rest_sec > 0)) return stopTimer();
    enterMode('rest', { total: ex.rest_sec, ei, si });
  }

  /** Skip rest (or jump straight to the next set). */
  function skipRest() {
    const n = nextSet(_st?.ei ?? 0);
    stopTimer();
    if (n) startSet(n.ei, n.si);
  }

  function tick() {
    if (!_st) return;
    const el   = document.getElementById('set-timer');
    const sess = Workout.getSession();
    const warm = _st.kind === 'warm';
    const ex   = warm ? sess?.[_st.part]?.[_st.wi] : sess?.exercises[_st.ei];
    if (!el || !ex) return stopTimer();

    const elapsed   = (Date.now() - _st.t0) / 1000;
    const timedWork = _st.mode === 'work' && _st.total;
    const countdown = _st.mode !== 'work' || timedWork;
    const remaining = countdown ? _st.total - elapsed : null;

    // beeps in the last 3 seconds of any countdown
    if (countdown) {
      const r = Math.ceil(remaining);
      if (r >= 1 && r <= 3 && r !== _lastBeep) { _lastBeep = r; beep(760, 90); buzz(40); }
    }

    if (countdown && remaining <= 0) {
      if (_st.mode === 'prep') {
        beep(1000, 300);
        return enterMode('work', { total: warm ? warmSec(ex) : ex.duration_sec });
      }
      if (_st.mode === 'work') return finishSet(true);
      // rest over
      beep(1000, 300); buzz([200, 100, 200]);
      const n = nextSet(_st.ei);
      stopTimer();
      toast(n ? `Odpoczynek skończony — ${n.ex.name}, seria ${n.si + 1}` : 'Odpoczynek skończony', 4000);
      return;
    }

    const where = warm
      ? `${PARTS[_st.part].short} ${_st.wi + 1}/${sess[_st.part].length}`
      : `seria ${_st.si + 1}/${ex.sets}`;
    const dur = warm ? warmSec(ex) : ex.duration_sec;
    let label, time, sub, btns, pct = null;
    if (_st.mode === 'prep') {
      label = `🎯 Przygotuj się — ${ex.name}`;
      time  = fmtClock(remaining);
      sub   = `${where} · za chwilę: ${dur} s`;
      btns  = `<button class="btn btn-success" onclick="App.skipPrep()">Start teraz</button>`;
      pct   = elapsed / _st.total;
    } else if (_st.mode === 'work') {
      label = `${ex.emoji ?? '💪'} ${ex.name}`;
      time  = fmtClock(timedWork ? remaining : elapsed);
      sub   = timedWork ? `${where} · ${dur} s` : `${where} · cel: ${ex.reps} powt.`;
      btns  = `<button class="btn btn-success" onclick="App.finishSet()">${warm ? '✓ Gotowe' : '✓ Zakończ serię'}</button>`;
      pct   = timedWork ? elapsed / _st.total : null;
    } else {
      const n = nextSet(_st.ei);
      label = '😮‍💨 Odpoczynek';
      time  = fmtClock(remaining);
      sub   = n ? `Następna: ${n.ex.name}, seria ${n.si + 1}/${n.ex.sets}` : '';
      btns  = `<button class="btn btn-primary" onclick="App.skipRest()">Pomiń ▶</button>`;
      pct   = elapsed / _st.total;
    }

    // Rebuild the DOM only when the phase changes; otherwise just update
    // time/bar, so buttons stay tappable between ticks.
    const key = `${_st.kind}-${_st.mode}-${warm ? _st.part + _st.wi : _st.ei + '.' + _st.si}`;
    el.className = `set-timer st-${_st.mode}`;
    if (el._key !== key) {
      el.innerHTML = `
        <div class="st-top">
          <div class="st-info"><div class="st-label"></div><div class="st-sub"></div></div>
          <div class="st-time"></div>
        </div>
        <div class="st-bar"><i></i></div>
        <div class="st-actions">${btns}<button class="btn btn-ghost" onclick="App.cancelTimer()" aria-label="Anuluj">✕</button></div>`;
      el._key = key;
    }
    el.querySelector('.st-label').textContent = label;
    el.querySelector('.st-sub').textContent   = sub;
    el.querySelector('.st-time').textContent  = time;
    el.querySelector('.st-bar i').style.width = `${pct == null ? 0 : Math.min(100, pct * 100).toFixed(1)}%`;
  }

  async function finishWorkout() {
    if (!confirm('Zakończyć trening?')) return;
    stopTimer();
    const record = await Workout.finishSession();
    if (!record) return;

    toast(`Trening ukończony! ${record.total_reps} powtórzeń 🎖`);
    goTo('dashboard');
  }

  // ── History ──────────────────────────────────────
  async function renderHistory() {
    const workouts = await DB.getAllWorkouts();
    const list     = document.getElementById('history-list');

    if (!workouts.length) {
      list.innerHTML = '<div class="card"><p class="muted">Brak zapisanych treningów.</p></div>';
      return;
    }

    // Populate exercise select
    const allNames = [...new Set(
      workouts.flatMap(w => (w.exercises ?? []).map(e => e.name))
    )].sort();
    const sel = document.getElementById('hist-exercise-select');
    sel.innerHTML = '<option value="">— wybierz ćwiczenie —</option>' +
      allNames.map(n => `<option value="${n}">${n}</option>`).join('');

    // Workout log
    list.innerHTML = [...workouts].reverse().slice(0, 30).map(w => `
      <div class="history-item">
        <div>
          <div class="hist-date">${formatDate(w.date)}</div>
          <div class="hist-name">${w.planName ?? 'Trening'}</div>
        </div>
        <div>
          <div class="hist-badge">${w.total_reps ?? 0} powt.</div>
          <div class="hist-date" style="text-align:right;margin-top:.2rem">${formatDuration(w.duration_sec)}</div>
        </div>
      </div>`).join('');
  }

  async function updateProgressChart() {
    const name = document.getElementById('hist-exercise-select').value;
    if (!name) return;
    const workouts = await DB.getAllWorkouts();
    const prog     = Workout.exerciseProgress(workouts, name);
    Charts.progressLine(
      'chart-progress',
      prog.map(p => formatDate(p.date)),
      prog.map(p => p.reps),
      prog.some(p => p.timed) ? `${name} (łącznie sekund)` : name
    );
  }

  // ── Settings ─────────────────────────────────────
  function renderSettings() {
    document.getElementById('set-api-key').value = _settings.apiKey ?? '';
    document.getElementById('set-model').value   = _settings.model  ?? 'gemini-3.5-flash-lite';
    document.getElementById('set-name').value    = _settings.name   ?? '';
    document.getElementById('set-notif').checked = _settings.notif  ?? false;
  }

  async function saveSettings() {
    _settings.apiKey = document.getElementById('set-api-key').value.trim();
    _settings.model  = document.getElementById('set-model').value;
    _settings.name   = document.getElementById('set-name').value.trim() || 'Żołnierz';
    _settings.notif  = document.getElementById('set-notif').checked;
    await DB.set('settings', _settings);

    if (_settings.notif) requestNotifPermission();
    toast('Ustawienia zapisane ✓');
  }

  async function clearData() {
    if (!confirm('Usunąć WSZYSTKIE dane treningowe? Tej operacji nie można cofnąć.')) return;
    await DB.clearAll();
    Workout.loadPlan(null);
    toast('Dane usunięte');
    goTo('dashboard');
  }

  // ── Notifications ────────────────────────────────
  function requestNotifPermission() {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'default') {
      Notification.requestPermission().then(p => {
        if (p === 'granted') toast('Powiadomienia włączone 🔔');
      });
    }
  }

  // ── Helpers ──────────────────────────────────────
  function toast(msg, duration = 3000) {
    clearTimeout(_toastTimeout);
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    _toastTimeout = setTimeout(() => el.classList.add('hidden'), duration);
  }

  function greeting(name) {
    const h = new Date().getHours();
    if (h < 6)  return `Dobranoc, ${name}.`;
    if (h < 12) return `Dzień dobry, ${name}! Czas na ćwiczenia 💪`;
    if (h < 18) return `Dobry dzień, ${name}! Nie odkładaj treningu!`;
    return `Dobry wieczór, ${name}! Wieczorny trening?`;
  }

  function formatDate(iso) {
    if (!iso) return '';
    return new Date(iso + 'T00:00:00').toLocaleDateString('pl-PL', {
      day: 'numeric', month: 'short', year: 'numeric'
    });
  }

  function formatDuration(sec) {
    if (!sec) return '';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}min ${s}s`;
  }

  // ── Wire up back button & settings ───────────────
  document.getElementById('btn-back').addEventListener('click', () => {
    if (_currentPage === 'workout') { if (confirm('Przerwać trening?')) { Workout.finishSession(); goTo('dashboard'); } }
    else goTo('dashboard');
  });
  document.getElementById('btn-settings').addEventListener('click', () => goTo('settings'));

  // ── Init ─────────────────────────────────────────
  window.addEventListener('DOMContentLoaded', boot);

  return {
    goTo, generateWorkout, startWorkout,
    toggleSet, startSet, finishSet, skipRest, skipPrep, startWarmup, startWarm,
    cancelTimer: stopTimer, finishWorkout,
    saveSettings, clearData, updateProgressChart
  };
})();
