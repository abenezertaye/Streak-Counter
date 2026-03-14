/* ============================================================
   StreakUp v2 — App Logic
   Routing: hash-based SPA  #         = home
                            #task/ID  = task detail

   LocalStorage: streakup_tasks: [{ id, name, color, streak, lastClickedDate, history }]
   ============================================================ */

(function () {
  'use strict';

  /* ═══ CONSTANTS ═══ */
  const STORAGE_KEY = 'streakup_tasks';

  const TASK_COLORS = ['#FF4D00','#FF9600','#CE82FF','#1CB0F6','#FF4B4B','#FFC800','#2ED573','#FF6B9D'];

  const CELEBRATION_MESSAGES = [
    { emoji: '🔥', title: 'ON FIRE!',    sub: 'Unstoppable!' },
    { emoji: '⚡', title: 'CHARGED!',    sub: 'Look at you go!' },
    { emoji: '🌟', title: 'SUPERSTAR!',  sub: 'Keep shining!' },
    { emoji: '🏆', title: 'CHAMPION!',   sub: 'Habit locked in!' },
    { emoji: '🚀', title: 'LAUNCHED!',   sub: 'To the moon!' },
    { emoji: '💎', title: 'LEGENDARY!',  sub: 'Pure consistency!' },
    { emoji: '🎯', title: 'BULLSEYE!',   sub: 'Perfect aim!' },
    { emoji: '✨', title: 'BRILLIANT!',  sub: 'You nailed it!' },
  ];

  /* ═══ THEME MAP ═══
     keywords → background image file
     Order matters: first match wins.
  */
  const THEMES = [
    { keys: ['bible','scripture','church','prayer','god','faith','gospel','christian','devotion','worship'], bg: 'bg_bible.png',      particle: '#FFD700' },
    { keys: ['run','gym','workout','fitness','exercise','yoga','sport','cardio','walk','lift','weight'],     bg: 'bg_fitness.png',    particle: '#FF6B35' },
    { keys: ['meditat','breath','mindful','calm','zen','relax','peace'],                                     bg: 'bg_meditation.png', particle: '#7FDBFF' },
    { keys: ['read','book','study','learn','course','class','school','homework','research','write'],        bg: 'bg_study.png',      particle: '#FFA07A' },
  ];
  const DEFAULT_THEME = { bg: 'bg_default.png', particle: '#FF4D00' };

  function getTheme(taskName) {
    const lower = (taskName || '').toLowerCase();
    for (const t of THEMES) {
      if (t.keys.some(k => lower.includes(k))) return t;
    }
    return DEFAULT_THEME;
  }

  /* ═══ STATE ═══ */
  let tasks = [];
  let particleLoop = null;

  /* ═══ UTILS ═══ */
  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
  function saveData() { localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks)); }
  function loadData() {
    try { tasks = JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
    catch { tasks = []; }
  }
  function autoAssignColor() {
    const used = tasks.map(t => t.color);
    return TASK_COLORS.find(c => !used.includes(c)) ?? TASK_COLORS[tasks.length % TASK_COLORS.length];
  }
  function fmtDate() {
    return new Date().toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric' });
  }

  /* ═══ CONFETTI ENGINE ═══ */
  let confettiInterval = null, confettiParticles = [];
  function rand(a, b) { return a + Math.random() * (b - a); }

  function launchConfetti(canvas) {
    const ctx = canvas.getContext('2d');
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
    const COLS = ['#FF4D00','#FF9600','#CE82FF','#1CB0F6','#FF4B4B','#FFC800','#2ED573','#FF6B9D','#fff'];
    confettiParticles = Array.from({length:160}, () => ({
      x: rand(0, canvas.width), y: rand(-160,-5),
      size: rand(7,18), color: COLS[Math.floor(Math.random()*COLS.length)],
      sx: rand(-4,4), sy: rand(4,11),
      rot: rand(0,360), rs: rand(-6,6),
      shape: Math.random() > 0.45 ? 'rect' : 'circle',
      opacity: 1,
    }));
    if (confettiInterval) clearInterval(confettiInterval);
    confettiInterval = setInterval(() => {
      ctx.clearRect(0,0,canvas.width,canvas.height);
      confettiParticles.forEach(p => {
        ctx.save();
        ctx.globalAlpha = p.opacity;
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot*Math.PI/180);
        if (p.shape==='rect') ctx.fillRect(-p.size/2,-p.size/4,p.size,p.size/2);
        else { ctx.beginPath(); ctx.arc(0,0,p.size/2,0,Math.PI*2); ctx.fill(); }
        ctx.restore();
        p.x += p.sx; p.y += p.sy; p.rot += p.rs; p.sy += 0.14;
        if (p.y > canvas.height+20) p.opacity -= 0.035;
      });
      if (confettiParticles.every(p => p.opacity <= 0)) {
        clearInterval(confettiInterval);
        ctx.clearRect(0,0,canvas.width,canvas.height);
      }
    }, 16);
  }

  /* ═══ RADIAL BURST ENGINE (from a fixed screen point) ═══ */
  let burstRAF = null;

  function fireRadialBurst(cx, cy, color) {
    const canvas = document.getElementById('burstCanvas');
    if (!canvas) return;
    if (burstRAF) cancelAnimationFrame(burstRAF);
    const ctx = canvas.getContext('2d');
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;

    // 60 particles explode from the center point in all directions
    const particles = Array.from({length: 60}, (_, i) => {
      const angle  = (i / 60) * Math.PI * 2 + rand(-0.1, 0.1);
      const speed  = rand(6, 22);
      return {
        x: cx, y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: rand(4, 12),
        color,
        opacity: 1,
        trail: [],
      };
    });

    // A few bonus "star" particles with higher speeds
    for (let i = 0; i < 12; i++) {
      const angle = rand(0, Math.PI * 2);
      particles.push({
        x: cx, y: cy,
        vx: Math.cos(angle) * rand(25, 40),
        vy: Math.sin(angle) * rand(25, 40),
        size: rand(3, 6),
        color: '#fff',
        opacity: 1,
        trail: [],
      });
    }

    function drawBurst() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      particles.forEach(p => {
        if (p.opacity <= 0) return;
        alive = true;
        // Draw trail
        p.trail.forEach((t, idx) => {
          ctx.beginPath();
          ctx.arc(t.x, t.y, p.size * (idx / p.trail.length) * 0.6, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = t.o * 0.35;
          ctx.fill();
        });
        // Draw particle
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.opacity;
        ctx.fill();
        ctx.globalAlpha = 1;
        // Update
        p.trail.push({ x: p.x, y: p.y, o: p.opacity });
        if (p.trail.length > 6) p.trail.shift();
        p.x  += p.vx;
        p.y  += p.vy;
        p.vy += 0.6;  // gravity
        p.vx *= 0.94; // friction
        p.vy *= 0.94;
        p.opacity -= 0.028;
        p.size    *= 0.975;
      });
      if (alive) burstRAF = requestAnimationFrame(drawBurst);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    burstRAF = requestAnimationFrame(drawBurst);
  }

  /* ═══ SHOCKWAVE RINGS ═══ */
  function fireShockwaves(cx, cy, color) {
    const waves = [
      { size: 60,  dur: '0.5s', scale: 8, delay: 0   },
      { size: 100, dur: '0.65s', scale: 6, delay: 80  },
      { size: 50,  dur: '0.8s', scale: 10, delay: 160 },
    ];
    waves.forEach(w => {
      setTimeout(() => {
        const el = document.createElement('div');
        el.className = 'shockwave';
        el.style.cssText = `
          left:${cx}px; top:${cy}px;
          width:${w.size}px; height:${w.size}px;
          margin-left:-${w.size/2}px; margin-top:-${w.size/2}px;
          --sw-color:${color};
          --sw-dur:${w.dur};
          --sw-scale:${w.scale};
        `;
        document.body.appendChild(el);
        el.addEventListener('animationend', () => el.remove());
      }, w.delay);
    });
  }

  /* ═══ SCREEN COLOR FLASH ═══ */
  function screenColorFlash(color) {
    const el = document.createElement('div');
    el.className = 'screen-flash-el';
    el.style.background = color;
    document.body.appendChild(el);
    el.addEventListener('animationend', () => el.remove());
  }

  /* ═══ BODY SHAKE ═══ */
  function bodyShake(intensity = 5, count = 10) {
    document.body.style.transition = 'transform 0.04s';
    let n = 0;
    const si = setInterval(() => {
      n++;
      document.body.style.transform = `translateX(${(n%2?1:-1)*intensity}px)`;
      if (n >= count) { clearInterval(si); document.body.style.transform = ''; }
    }, 35);
  }

  /* ═══ SLOT MACHINE NUMBER ROLL ═══ */
  function rollNumber(el, fromVal, toVal) {
    const ROLL_DURATION = 600; // ms
    const TICK_INTERVAL = 55;
    let current = fromVal;
    el.classList.add('rolling');
    const interval = setInterval(() => {
      // Show random numbers ticking up
      current = Math.min(current + 1, toVal - 1);
      if (current >= toVal - 1) {
        clearInterval(interval);
        el.classList.remove('rolling');
        el.textContent = toVal;
        // Big landing bounce
        el.classList.add('land');
        el.addEventListener('animationend', () => el.classList.remove('land'), { once: true });
        return;
      }
      el.textContent = Math.floor(rand(fromVal, toVal + 1));
    }, TICK_INTERVAL);
    // Safety timeout
    setTimeout(() => {
      clearInterval(interval);
      el.classList.remove('rolling');
      el.textContent = toVal;
    }, ROLL_DURATION + 100);
  }

  /* ═══ MASCOT MEGA SEQUENCE ═══ */
  function mascotMegaCelebrate() {
    const wrap = document.getElementById('mascotWrap');
    if (!wrap) return;
    wrap.classList.remove('celebrating');
    wrap.classList.add('mega');
    document.getElementById('mascotSparkles').setAttribute('visibility', 'visible');
    setTimeout(() => {
      wrap.classList.remove('mega');
      wrap.classList.add('celebrating');
      setTimeout(() => {
        wrap.classList.remove('celebrating');
        document.getElementById('mascotSparkles').setAttribute('visibility', 'hidden');
      }, 1700);
    }, 1050);
  }

  /* ═══ OVERLAY CELEBRATION (confetti + message) ═══ */
  function showCelebrationOverlay(taskColor) {
    const overlay = document.getElementById('celebrationOverlay');
    const canvas  = document.getElementById('confettiCanvas');
    const msg     = CELEBRATION_MESSAGES[Math.floor(Math.random()*CELEBRATION_MESSAGES.length)];
    document.getElementById('celebrationEmoji').textContent = msg.emoji;
    document.getElementById('celebrationTitle').textContent = msg.title;
    document.getElementById('celebrationSub').textContent   = msg.sub;
    document.getElementById('celebrationTitle').style.color = taskColor || '#fff';
    overlay.style.background = `radial-gradient(ellipse at center, ${taskColor}88 0%, rgba(0,0,0,0.75) 70%)`;
    overlay.classList.remove('hidden');
    document.body.classList.add('celebrate');
    launchConfetti(canvas);
    setTimeout(() => {
      overlay.classList.add('hidden');
      document.body.classList.remove('celebrate');
    }, 2800);
  }

  /* ═══ MASTER DETONATOR ═══
     Called on every streak completion.
     btn: the button element (for position) | countEl: streak number el | task: task object
  ═══════════════════════════════════════ */
  function detonateStreak(btn, countEl, prevStreak, newStreak, taskColor) {
    // ── t=0: Button impact squish
    btn.classList.add('impact');
    btn.addEventListener('animationend', () => btn.classList.remove('impact'), { once: true });

    // ── t=0: Screen color flash
    screenColorFlash(taskColor);

    // ── t=0: Body shake
    bodyShake(6, 10);

    // ── t=30ms: Shockwave rings burst from button center
    const rect = btn.getBoundingClientRect();
    const cx = rect.left + rect.width  / 2;
    const cy = rect.top  + rect.height / 2;
    setTimeout(() => fireShockwaves(cx, cy, taskColor), 30);

    // ── t=60ms: Radial particle burst from button
    setTimeout(() => fireRadialBurst(cx, cy, taskColor), 60);

    // ── t=120ms: Slot machine number roll
    if (countEl) {
      setTimeout(() => rollNumber(countEl, prevStreak, newStreak), 120);
    }

    // ── t=180ms: Mascot MEGA morph
    setTimeout(() => mascotMegaCelebrate(), 180);

    // ── t=650ms: Confetti + overlay (after all the immediate effects)
    setTimeout(() => showCelebrationOverlay(taskColor), 650);
  }

  /* ═══ LEGACY: simple celebration for home page cards ═══ */
  function showCelebration(taskColor) {
    screenColorFlash(taskColor);
    bodyShake(5, 8);
    setTimeout(() => showCelebrationOverlay(taskColor), 300);
  }


  /* ═══ AMBIENT PARTICLES (detail page) ═══ */
  function startDetailParticles(color) {
    const canvas = document.getElementById('detailParticles');
    if (!canvas) return;
    stopDetailParticles();
    const ctx = canvas.getContext('2d');
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;

    const PARTICLE_COLOR = color || '#FF4D00';
    const particles = Array.from({length: 30}, () => makeParticle(canvas, PARTICLE_COLOR, true));

    function makeParticle(cv, col, init) {
      return {
        x: Math.random() * cv.width,
        y: init ? Math.random() * cv.height : cv.height + 10,
        r: rand(2, 6),
        opacity: rand(0.2, 0.7),
        speed: rand(0.3, 0.9),
        drift: rand(-0.3, 0.3),
        color: col,
      };
    }

    particleLoop = setInterval(() => {
      ctx.clearRect(0,0,canvas.width,canvas.height);
      particles.forEach(p => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.opacity;
        ctx.fill();
        p.y  -= p.speed;
        p.x  += p.drift;
        p.opacity -= 0.001;
        if (p.y < -10 || p.opacity <= 0) {
          Object.assign(p, makeParticle(canvas, PARTICLE_COLOR, false));
        }
      });
      ctx.globalAlpha = 1;
    }, 33);
  }

  function stopDetailParticles() {
    if (particleLoop) { clearInterval(particleLoop); particleLoop = null; }
    const canvas = document.getElementById('detailParticles');
    if (canvas) canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
  }

  /* ═══ ROUTING ═══ */
  function getRoute() {
    const hash = window.location.hash.slice(1); // e.g. "task/abc123"
    if (hash.startsWith('task/')) return { page: 'detail', id: hash.slice(5) };
    return { page: 'home' };
  }

  function navigate(hash) {
    window.location.hash = hash;
  }

  function handleRoute() {
    const route = getRoute();
    if (route.page === 'detail') {
      const task = tasks.find(t => t.id === route.id);
      if (!task) { navigate(''); return; }
      showDetailPage(task);
    } else {
      showHomePage();
    }
  }

  /* ═══ HOME PAGE ═══ */
  function showHomePage() {
    stopDetailParticles();
    document.getElementById('homePage').classList.remove('hidden');
    document.getElementById('detailPage').classList.add('hidden');
    document.getElementById('headerDate').textContent = fmtDate();
    renderTasks();
  }

  function renderTasks() {
    const grid  = document.getElementById('tasksGrid');
    const empty = document.getElementById('emptyState');
    grid.innerHTML = '';
    if (tasks.length === 0) { empty.classList.remove('hidden'); return; }
    empty.classList.add('hidden');

    const tmpl  = document.getElementById('taskCardTemplate');
    const today = todayStr();

    tasks.forEach(task => {
      const clone = tmpl.content.cloneNode(true);
      const card  = clone.querySelector('.task-card');
      card.dataset.taskId = task.id;
      card.style.setProperty('--task-color', task.color);

      clone.querySelector('.task-card-name').textContent = task.name;
      const countEl  = clone.querySelector('.streak-count');
      const statusEl = clone.querySelector('.task-card-status');
      const btn      = clone.querySelector('.streak-btn');
      countEl.textContent = task.streak;

      if (task.lastClickedDate === today) {
        btn.disabled = true;
        statusEl.textContent = '✅ Done for today!';
        statusEl.className = 'task-card-status status-done';
      } else {
        const yStr = yesterdayStr();
        if (task.streak > 0 && task.lastClickedDate && task.lastClickedDate !== yStr) {
          statusEl.textContent = '💔 Restart today!';
          statusEl.className = 'task-card-status status-miss';
          task.streak = 0; saveData(); countEl.textContent = 0;
        } else {
          statusEl.textContent = '👆 Tap to log!';
          statusEl.className = 'task-card-status';
        }
      }

      // Card click → navigate to detail
      card.addEventListener('click', (e) => {
        if (e.target.closest('.task-card-delete') || e.target.closest('.streak-btn')) return;
        navigate(`task/${task.id}`);
      });

      // Home card streak btn (quick log without go-to-detail)
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        homeStreakClick(task.id, card, btn, countEl, statusEl);
      });

      const delBtn = clone.querySelector('.task-card-delete');
      delBtn.addEventListener('click', (e) => { e.stopPropagation(); deleteTask(task.id, card); });

      grid.appendChild(clone);
    });
  }

  function yesterdayStr() {
    const d = new Date(); d.setDate(d.getDate()-1);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }

  function homeStreakClick(taskId, card, btn, countEl, statusEl) {
    const today = todayStr();
    const task  = tasks.find(t => t.id === taskId);
    if (!task || task.lastClickedDate === today) return;
    task.streak++;
    task.lastClickedDate = today;
    (task.history = task.history || []).push(today);
    saveData();
    countEl.textContent = task.streak;
    btn.classList.add('done-pulse');
    btn.disabled = true;
    statusEl.textContent = '✅ Done for today!';
    statusEl.className = 'task-card-status status-done';
    btn.addEventListener('animationend', () => btn.classList.remove('done-pulse'), {once:true});
    setTimeout(() => showCelebration(task.color), 120);
  }

  function deleteTask(taskId, card) {
    card.style.transition = 'opacity 0.25s, transform 0.25s';
    card.style.opacity = '0'; card.style.transform = 'scale(0.85)';
    setTimeout(() => { tasks = tasks.filter(t => t.id !== taskId); saveData(); renderTasks(); }, 250);
  }

  /* ═══ DETAIL PAGE ═══ */
  function showDetailPage(task) {
    document.getElementById('homePage').classList.add('hidden');
    document.getElementById('detailPage').classList.remove('hidden');

    // Theme
    const theme = getTheme(task.name);
    document.getElementById('detailBg').style.backgroundImage = `url('${theme.bg}')`;
    document.getElementById('detailPage').style.setProperty('--task-color-detail', task.color);

    // Header
    document.getElementById('detailHeaderName').textContent = task.name;
    document.getElementById('detailHeaderDate').textContent = fmtDate();

    // Center
    document.getElementById('detailTaskName').textContent = task.name;
    renderDetailStreak(task);

    // Ambient particles
    startDetailParticles(theme.particle + '88');

    // Back button
    document.getElementById('backBtn').onclick = () => navigate('');
  }

  function renderDetailStreak(task) {
    const today    = todayStr();
    const btn      = document.getElementById('detailStreakBtn');
    const countEl  = document.getElementById('detailStreakCount');
    const statusEl = document.getElementById('detailStatus');

    countEl.textContent = task.streak;

    if (task.lastClickedDate === today) {
      btn.disabled = true;
      statusEl.textContent = '✅ Done for today — come back tomorrow!';
      statusEl.className = 'detail-status done';
    } else {
      const yStr = yesterdayStr();
      if (task.streak > 0 && task.lastClickedDate && task.lastClickedDate !== yStr) {
        task.streak = 0; saveData(); countEl.textContent = 0;
        statusEl.textContent = '💔 Streak reset — tap to restart!';
        statusEl.className = 'detail-status miss';
      } else {
        statusEl.textContent = '👆 Tap the button to log today!';
        statusEl.className = 'detail-status';
      }
      btn.disabled = false;
      btn.onclick = () => detailStreakClick(task);
    }
  }

  function detailStreakClick(task) {
    const today = todayStr();
    if (task.lastClickedDate === today) return;
    task.streak++;
    task.lastClickedDate = today;
    (task.history = task.history || []).push(today);
    saveData();

    const btn      = document.getElementById('detailStreakBtn');
    const countEl  = document.getElementById('detailStreakCount');
    const statusEl = document.getElementById('detailStatus');

    countEl.textContent = task.streak;
    btn.classList.add('done-pulse');
    btn.disabled = true;
    statusEl.textContent = '✅ Done for today — come back tomorrow!';
    statusEl.className = 'detail-status done';
    btn.addEventListener('animationend', () => btn.classList.remove('done-pulse'), {once:true});

    // 🎉 Dual celebration: overlay + mascot
    setTimeout(() => {
      showCelebration(task.color);
      mascotCelebrate();
    }, 100);
  }

  /* ═══ ADD TASK MODAL ═══ */
  let selectedColor = TASK_COLORS[0];

  function buildColorPicker(defaultColor) {
    const picker = document.getElementById('colorPicker');
    picker.innerHTML = '';
    TASK_COLORS.forEach(color => {
      const s = document.createElement('button');
      s.className = 'color-swatch' + (color === defaultColor ? ' selected' : '');
      s.style.background = color;
      s.setAttribute('aria-label', color);
      s.addEventListener('click', () => {
        selectedColor = color;
        picker.querySelectorAll('.color-swatch').forEach(x => x.classList.remove('selected'));
        s.classList.add('selected');
      });
      picker.appendChild(s);
    });
  }

  function openAddTaskModal() {
    selectedColor = autoAssignColor();
    buildColorPicker(selectedColor);
    document.getElementById('taskNameInput').value = '';
    document.getElementById('addTaskModal').classList.remove('hidden');
    setTimeout(() => document.getElementById('taskNameInput').focus(), 100);
  }

  function closeAddTaskModal() {
    document.getElementById('addTaskModal').classList.add('hidden');
  }

  function saveNewTask() {
    const name = document.getElementById('taskNameInput').value.trim();
    if (!name) {
      const i = document.getElementById('taskNameInput');
      i.focus(); i.style.borderColor = '#FF4B4B';
      setTimeout(() => (i.style.borderColor = ''), 1200);
      return;
    }
    tasks.push({ id: uid(), name, color: selectedColor, streak: 0, lastClickedDate: null, history: [] });
    saveData();
    closeAddTaskModal();
    renderTasks();
  }

  /* ═══ INIT ═══ */
  function init() {
    loadData();

    // Routing
    window.addEventListener('hashchange', handleRoute);
    handleRoute();

    // Home UI events
    document.getElementById('openAddTaskBtn').addEventListener('click', openAddTaskModal);
    document.getElementById('cancelTaskBtn').addEventListener('click', closeAddTaskModal);
    document.getElementById('saveTaskBtn').addEventListener('click', saveNewTask);
    document.getElementById('addTaskModal').addEventListener('click', e => {
      if (e.target === document.getElementById('addTaskModal')) closeAddTaskModal();
    });
    document.getElementById('taskNameInput').addEventListener('keydown', e => {
      if (e.key === 'Enter') saveNewTask();
    });

    // Dismiss celebration on click
    document.getElementById('celebrationOverlay').addEventListener('click', () => {
      document.getElementById('celebrationOverlay').classList.add('hidden');
    });

    // Re-render every minute (midnight rollover)
    setInterval(() => {
      const route = getRoute();
      if (route.page === 'home') { document.getElementById('headerDate').textContent = fmtDate(); renderTasks(); }
      else if (route.page === 'detail') {
        const task = tasks.find(t => t.id === route.id);
        if (task) renderDetailStreak(task);
      }
    }, 60000);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
