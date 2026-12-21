(() => {
  'use strict';

  const htmlEl = document.documentElement;
  const themeMeta = document.querySelector('meta[name="theme-color"]');

  // player elements
  const playerCard = document.getElementById('player-card');
  const audio = document.getElementById('bg-audio');
  const playBtn = document.getElementById('play-btn');
  const prevBtn = document.getElementById('prev-btn');
  const nextBtn = document.getElementById('next-btn');
  const shuffleBtn = document.getElementById('shuffle-btn');
  const repeatBtn = document.getElementById('repeat-btn');
  const likeBtn = document.getElementById('like-btn');
  const eqBars = Array.from(document.querySelectorAll('#equalizer span'));

  const progressBar = document.getElementById('progress-bar');
  const progressFill = document.getElementById('progress-fill');
  const progressThumb = document.getElementById('progress-thumb');
  const timeCurrent = document.getElementById('time-current');
  const timeTotal = document.getElementById('time-total');

  // synced lyrics elements
  const lyricsViewport = document.getElementById('lyrics-viewport');
  const lyricsTrack = document.getElementById('lyrics-track');

  // scene elements
  const meadowStage = document.getElementById('meadow-stage');
  const moonBtn = document.getElementById('moon-btn');
  const planeBtn = document.getElementById('plane-btn');
  const glueDuoBtn = document.getElementById('glue-duo-btn');
  const daisyBtn = document.getElementById('daisy-btn');
  const cloudBtns = Array.from(document.querySelectorAll('.cloud-btn'));

  // polaroid deck elements
  const polaroidDeck = document.getElementById('polaroid-deck');
  const polaroidCards = Array.from(document.querySelectorAll('.polaroid-card'));
  const polaroidDots = Array.from(document.querySelectorAll('#polaroid-dots .pdot'));

  // gift / message elements
  const envelopeBtn = document.getElementById('envelope-btn');
  const hugBtn = document.getElementById('hug-btn');
  const wishBtn = document.getElementById('wish-btn');
  const hugRingFg = document.getElementById('hug-ring-fg');
  const hugAura = document.getElementById('hug-aura');
  const note2 = document.getElementById('note-2');

  // canvas fx
  const canvas = document.getElementById('fx-canvas');
  const ctx = canvas.getContext('2d');

  // ================================
  // exact synced lyrics for uploaded glue song clip (33.92s)
  // ================================
  const LYRICS = [
    { time: 0.0, dots: true, text: '' },
    { time: 13.45, text: 'Finding the right words' },
    { time: 16.4, text: 'To use for this song' },
    { time: 19.75, text: 'I have you in mind' },
    { time: 21.9, text: "So it won't take so long" },
    { time: 26.1, text: "Never thought I'd find you" },
    { time: 27.72, text: "But you're here" },
    { time: 28.8, text: 'And so I love you', finale: true },
  ];

  const lyricEls = [];
  let activeLyricIdx = -1;

  function renderLyrics() {
    lyricsTrack.innerHTML = '';
    lyricEls.length = 0;

    LYRICS.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lyric-line';
      btn.dataset.index = String(idx);
      btn.setAttribute('aria-label', `jump to lyric ${idx + 1}`);

      if (item.dots) {
        const dots = document.createElement('span');
        dots.className = 'lyric-dots';
        dots.innerHTML = '<span></span><span></span><span></span>';
        btn.appendChild(dots);
      } else {
        btn.textContent = item.text;
      }

      btn.addEventListener('click', (e) => {
        const rect = btn.getBoundingClientRect();
        spawnBurst(e.clientX || rect.left + 40, e.clientY || rect.top + 12, 'sky', 8);
        audio.currentTime = item.time + 0.02;
        updateProgressUI();
        syncLyrics(audio.currentTime, true);
        if (audio.paused) {
          startPlayback();
        }
      });

      lyricsTrack.appendChild(btn);
      lyricEls.push(btn);
    });
  }

  function centerLyricAt(idx) {
    const activeEl = lyricEls[idx];
    if (!activeEl) return;
    const vpHeight = lyricsViewport.clientHeight;
    const targetAnchor = vpHeight * 0.4;
    const lineCenter = activeEl.offsetTop + activeEl.offsetHeight / 2;
    const offset = targetAnchor - lineCenter;
    lyricsTrack.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
  }

  function syncLyrics(currentTime, forceCenter = false) {
    let nextIdx = 0;
    for (let i = LYRICS.length - 1; i >= 0; i -= 1) {
      if (currentTime + 0.04 >= LYRICS[i].time) {
        nextIdx = i;
        break;
      }
    }

    if (nextIdx === activeLyricIdx && !forceCenter) return;

    const changed = nextIdx !== activeLyricIdx;
    activeLyricIdx = nextIdx;

    lyricEls.forEach((el, idx) => {
      el.classList.remove('is-active', 'is-past', 'is-next-1', 'is-far');
      if (idx === activeLyricIdx) {
        el.classList.add('is-active');
      } else if (idx < activeLyricIdx) {
        el.classList.add('is-past');
      } else if (idx - activeLyricIdx === 1) {
        el.classList.add('is-next-1');
      } else {
        el.classList.add('is-far');
      }
    });

    centerLyricAt(activeLyricIdx);

    if (changed && !audio.paused) {
      const rect = lyricsViewport.getBoundingClientRect();
      if (LYRICS[activeLyricIdx].finale) {
        spawnBurst(rect.left + rect.width * 0.55, rect.top + rect.height * 0.42, 'heart', 12);
        celebrateDuo(2200);
      } else if (!LYRICS[activeLyricIdx].dots) {
        spawnBurst(rect.right - 26, rect.top + rect.height * 0.42, 'sky', 5);
      }
    }
  }

  // ================================
  // polaroid scrapbook flipper
  // ================================
  let topCardIdx = 0;
  let isFlippingCard = false;

  function applyPolaroidOrder() {
    polaroidCards.forEach((card, i) => {
      const order = (i - topCardIdx + polaroidCards.length) % polaroidCards.length;
      card.setAttribute('data-order', String(order));
    });
    polaroidDots.forEach((dot, i) => {
      dot.classList.toggle('is-active', i === topCardIdx);
    });
  }

  function flipPolaroid(e) {
    if (e) e.stopPropagation();
    if (isFlippingCard) return;
    isFlippingCard = true;

    const currentCard = polaroidCards[topCardIdx];
    currentCard.classList.add('is-flipping');

    const c = getCenter(polaroidDeck);
    spawnBurst(c.x, c.y - 10, 'heart', 7);
    spawnBurst(c.x, c.y, 'sky', 6);
    celebrateDuo(900);

    window.setTimeout(() => {
      currentCard.classList.remove('is-flipping');
      topCardIdx = (topCardIdx + 1) % polaroidCards.length;
      applyPolaroidOrder();
      isFlippingCard = false;
    }, 320);
  }

  polaroidDeck.addEventListener('click', flipPolaroid);
  polaroidDots.forEach((dot, i) => {
    dot.addEventListener('click', (e) => {
      e.stopPropagation();
      if (i === topCardIdx) return;
      topCardIdx = i;
      applyPolaroidOrder();
      const c = getCenter(polaroidDeck);
      spawnBurst(c.x, c.y, 'sky', 6);
    });
  });

  // ================================
  // canvas particle & fx engine
  // ================================
  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  const particles = [];
  const ripples = [];
  const shootingStars = [];
  const motes = [];

  function resizeCanvas() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    canvas.style.width = `${viewW}px`;
    canvas.style.height = `${viewH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function initMotes() {
    motes.length = 0;
    const count = 22;
    for (let i = 0; i < count; i += 1) {
      motes.push({
        x: Math.random() * viewW,
        y: Math.random() * viewH,
        r: 1.4 + Math.random() * 2.4,
        vy: -0.16 - Math.random() * 0.24,
        vx: (Math.random() - 0.5) * 0.16,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.28 + Math.random() * 0.44,
        warm: i % 3 === 0,
      });
    }
  }

  function getCenter(el) {
    const rect = el.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
  }

  function spawnRipple(x, y, color = 'rgba(255, 255, 255, 0.8)') {
    ripples.push({
      x,
      y,
      r: 4,
      maxR: 54 + Math.random() * 22,
      alpha: 0.82,
      color,
    });
  }

  function spawnBurst(x, y, kind = 'sparkle', count = 12) {
    const palette =
      kind === 'sky'
        ? ['#ffffff', '#c5e8ff', '#fff2ba', '#b3ebc4']
        : ['#ffffff', '#ff9ec2', '#ffe599', '#99d3ff', '#ff7aa8'];

    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = kind === 'heart' ? 0.9 + Math.random() * 1.8 : 1.1 + Math.random() * 2.3;
      particles.push({
        kind: kind === 'sky' ? (i % 4 === 0 ? 'heart' : 'sparkle') : kind,
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (kind === 'heart' ? 1.2 : 0.45),
        gravity: kind === 'heart' ? 0.015 : 0.028,
        size: kind === 'heart' ? 6 + Math.random() * 4.5 : 3.5 + Math.random() * 4,
        alpha: 1,
        decay: kind === 'heart' ? 0.012 : 0.018,
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.08,
        color: palette[Math.floor(Math.random() * palette.length)],
      });
    }
  }

  function spawnFloatingNote() {
    const rect = playerCard.getBoundingClientRect();
    const x = rect.left + 28 + Math.random() * (rect.width - 56);
    const y = rect.top + 30;
    particles.push({
      kind: 'note',
      char: Math.random() > 0.45 ? '♪' : '♫',
      x,
      y,
      vx: (Math.random() - 0.5) * 0.45,
      vy: -0.78 - Math.random() * 0.45,
      gravity: -0.002,
      size: 13 + Math.random() * 4,
      alpha: 0.88,
      decay: 0.0085,
      rot: (Math.random() - 0.5) * 0.3,
      vRot: (Math.random() - 0.5) * 0.015,
      color: htmlEl.dataset.mood === 'night' ? '#ffe8a8' : '#3d92d9',
    });
  }

  function spawnShootingStar(startX, startY) {
    const sx = startX ?? viewW * (0.2 + Math.random() * 0.65);
    const sy = startY ?? viewH * (0.15 + Math.random() * 0.25);
    shootingStars.push({
      x: sx,
      y: sy,
      vx: -4.8 - Math.random() * 2.2,
      vy: 2.3 + Math.random() * 1.4,
      alpha: 1,
    });
  }

  function spawnHeartShower(count = 18) {
    const palette = ['#ff8db5', '#ffb3cf', '#98d2ff', '#ffe28e', '#ffffff'];
    for (let i = 0; i < count; i += 1) {
      particles.push({
        kind: i % 4 === 0 ? 'sparkle' : 'heart',
        x: Math.random() * viewW,
        y: viewH * (0.65 + Math.random() * 0.35),
        vx: (Math.random() - 0.5) * 0.85,
        vy: -1.4 - Math.random() * 1.4,
        gravity: -0.006,
        size: 6.5 + Math.random() * 5,
        alpha: 0.95,
        decay: 0.0065,
        rot: (Math.random() - 0.5) * 0.4,
        vRot: (Math.random() - 0.5) * 0.02,
        color: palette[Math.floor(Math.random() * palette.length)],
      });
    }
  }

  function drawHeart(x, y, size, rot, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = color;
    ctx.beginPath();
    const s = size * 0.55;
    ctx.moveTo(0, s * 0.7);
    ctx.bezierCurveTo(-s * 1.2, -s * 0.2, -s * 0.65, -s * 1.15, 0, -s * 0.35);
    ctx.bezierCurveTo(s * 0.65, -s * 1.15, s * 1.2, -s * 0.2, 0, s * 0.7);
    ctx.fill();
    ctx.restore();
  }

  function drawFourPointStar(x, y, size, rot, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.quadraticCurveTo(0, 0, size, 0);
    ctx.quadraticCurveTo(0, 0, 0, size);
    ctx.quadraticCurveTo(0, 0, -size, 0);
    ctx.quadraticCurveTo(0, 0, 0, -size);
    ctx.fill();
    ctx.restore();
  }

  // ================================
  // audio player + equalizer
  // ================================
  let isSeeking = false;
  let audioCtx = null;
  let analyser = null;
  let freqData = null;
  let lastNoteTick = 0;
  let celebrateTimer = 0;

  function celebrateDuo(duration = 1600) {
    meadowStage.classList.add('is-celebrating');
    window.clearTimeout(celebrateTimer);
    celebrateTimer = window.setTimeout(() => {
      meadowStage.classList.remove('is-celebrating');
    }, duration);
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const mins = Math.floor(sec / 60);
    const secs = Math.floor(sec % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  function updateProgressUI() {
    const dur = audio.duration || 0;
    const cur = audio.currentTime || 0;
    const pct = dur > 0 ? Math.min(100, Math.max(0, (cur / dur) * 100)) : 0;
    progressFill.style.width = `${pct}%`;
    progressThumb.style.left = `${pct}%`;
    timeCurrent.textContent = formatTime(cur);
    progressBar.setAttribute('aria-valuenow', Math.round(pct));
    if (dur > 0) {
      timeTotal.textContent = formatTime(dur);
    }
  }

  function setupWebAudio() {
    if (audioCtx || window.location.protocol === 'file:') return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    try {
      audioCtx = new AudioContext();
      const source = audioCtx.createMediaElementSource(audio);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 32;
      source.connect(analyser);
      analyser.connect(audioCtx.destination);
      freqData = new Uint8Array(analyser.frequencyBinCount);
    } catch {
      analyser = null;
    }
  }

  function setPlayingState(playing) {
    playerCard.classList.toggle('is-playing', playing);
    meadowStage.classList.toggle('is-jamming', playing);
  }

  async function startPlayback() {
    setupWebAudio();
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    try {
      await audio.play();
      setPlayingState(true);
      const c = getCenter(playBtn);
      spawnRipple(c.x, c.y, 'rgba(130, 196, 248, 0.78)');
      spawnBurst(c.x, c.y, 'sky', 8);
    } catch {
      setPlayingState(false);
    }
  }

  function togglePlay() {
    if (audio.paused) {
      startPlayback();
    } else {
      audio.pause();
      setPlayingState(false);
    }
  }

  function seekToClientX(clientX) {
    const rect = progressBar.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      audio.currentTime = ratio * audio.duration;
      updateProgressUI();
      syncLyrics(audio.currentTime, true);
    }
  }

  playBtn.addEventListener('click', togglePlay);

  prevBtn.addEventListener('click', () => {
    audio.currentTime = 0;
    updateProgressUI();
    syncLyrics(0, true);
    const c = getCenter(prevBtn);
    spawnBurst(c.x, c.y, 'sky', 6);
    if (audio.paused) {
      startPlayback();
    }
  });

  nextBtn.addEventListener('click', () => {
    const rect = meadowStage.getBoundingClientRect();
    spawnShootingStar(rect.right - 28, rect.top + 32);
    const c = getCenter(nextBtn);
    spawnBurst(c.x, c.y, 'sky', 8);
  });

  shuffleBtn.addEventListener('click', () => {
    shuffleBtn.classList.toggle('is-active');
    flipPolaroid();
  });

  repeatBtn.addEventListener('click', () => {
    audio.loop = !audio.loop;
    repeatBtn.classList.toggle('is-active', audio.loop);
    repeatBtn.setAttribute('aria-pressed', String(audio.loop));
  });

  likeBtn.addEventListener('click', () => {
    const liked = likeBtn.classList.toggle('is-liked');
    likeBtn.setAttribute('aria-pressed', String(liked));
    const c = getCenter(likeBtn);
    spawnBurst(c.x, c.y, 'heart', liked ? 10 : 4);
    if (liked) celebrateDuo(1200);
  });

  progressBar.addEventListener('pointerdown', (e) => {
    isSeeking = true;
    progressBar.classList.add('is-seeking');
    progressBar.setPointerCapture(e.pointerId);
    seekToClientX(e.clientX);
  });

  progressBar.addEventListener('pointermove', (e) => {
    if (!isSeeking) return;
    seekToClientX(e.clientX);
  });

  progressBar.addEventListener('pointerup', (e) => {
    if (!isSeeking) return;
    isSeeking = false;
    progressBar.classList.remove('is-seeking');
    progressBar.releasePointerCapture(e.pointerId);
  });

  progressBar.addEventListener('keydown', (e) => {
    if (!audio.duration) return;
    if (e.key === 'ArrowRight') {
      audio.currentTime = Math.min(audio.duration, audio.currentTime + 3);
    } else if (e.key === 'ArrowLeft') {
      audio.currentTime = Math.max(0, audio.currentTime - 3);
    }
    updateProgressUI();
    syncLyrics(audio.currentTime, true);
  });

  audio.addEventListener('loadedmetadata', () => {
    updateProgressUI();
    syncLyrics(audio.currentTime, true);
  });
  audio.addEventListener('durationchange', updateProgressUI);
  audio.addEventListener('timeupdate', () => {
    if (!isSeeking) updateProgressUI();
  });
  audio.addEventListener('seeked', () => {
    updateProgressUI();
    syncLyrics(audio.currentTime, true);
  });
  audio.addEventListener('ended', () => {
    if (!audio.loop) setPlayingState(false);
  });

  // ================================
  // meadow interactions
  // ================================
  function triggerBounce(el, className, duration = 680) {
    el.classList.remove(className);
    void el.offsetWidth;
    el.classList.add(className);
    window.setTimeout(() => el.classList.remove(className), duration);
  }

  moonBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isNight = htmlEl.dataset.mood === 'night';
    const nextMood = isNight ? 'sky' : 'night';
    htmlEl.dataset.mood = nextMood;

    if (themeMeta) {
      themeMeta.setAttribute('content', nextMood === 'night' ? '#102036' : '#bfe5ff');
    }

    triggerBounce(moonBtn, 'is-pulled', 780);
    const c = getCenter(moonBtn);
    spawnBurst(c.x, c.y, 'sky', 14);
    if (nextMood === 'night') {
      const rect = meadowStage.getBoundingClientRect();
      spawnShootingStar(rect.right - 42, rect.top + 38);
    }
  });

  planeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerBounce(planeBtn, 'is-swooped', 800);
    const c = getCenter(planeBtn);
    spawnBurst(c.x, c.y, 'sky', 10);
    spawnShootingStar(c.x + 80, Math.max(30, c.y - 20));
  });

  glueDuoBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerBounce(glueDuoBtn, 'is-booped', 700);
    const c = getCenter(glueDuoBtn);
    spawnBurst(c.x, c.y + 4, 'heart', 10);
    spawnBurst(c.x, c.y - 10, 'sky', 6);
  });

  daisyBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerBounce(daisyBtn, 'is-popped', 600);
    const c = getCenter(daisyBtn);
    spawnBurst(c.x, c.y - 8, 'sky', 10);
  });

  cloudBtns.forEach((cloud) => {
    cloud.addEventListener('click', (e) => {
      e.stopPropagation();
      triggerBounce(cloud, 'is-puffed', 550);
      const c = getCenter(cloud);
      spawnBurst(c.x, c.y, 'sky', 8);
    });
  });

  meadowStage.addEventListener('click', (e) => {
    spawnRipple(e.clientX, e.clientY);
    spawnBurst(e.clientX, e.clientY, 'sky', 9);
    spawnShootingStar(e.clientX + 55, Math.max(40, e.clientY - 35));
  });

  // ================================
  // envelope, warm hug & starry wish jar
  // ================================
  let envelopeOpened = false;

  envelopeBtn.addEventListener('click', () => {
    const c = getCenter(envelopeBtn);
    spawnBurst(c.x, c.y - 8, 'sky', 12);
    spawnBurst(c.x, c.y - 12, 'heart', 7);
    celebrateDuo(1600);

    if (!envelopeOpened) {
      envelopeOpened = true;
      envelopeBtn.classList.remove('needs-attention');
      envelopeBtn.classList.add('is-open', 'is-done');
      note2.classList.remove('is-hidden');
      note2.classList.add('is-revealed');
    }
  });

  const RING_CIRCUMFERENCE = 182.2;
  let hugProgress = 0;
  let hugUnlocked = false;
  let isHoldingHug = false;
  let autoCompletingHug = false;
  let hugAnimStart = 0;

  function setHugRing(pct) {
    const clamped = Math.min(1, Math.max(0, pct));
    hugRingFg.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - clamped));
  }

  function completeHug() {
    isHoldingHug = false;
    autoCompletingHug = false;
    hugBtn.classList.remove('is-charging', 'needs-attention');
    hugBtn.classList.add('is-done');
    setHugRing(1);

    hugAura.classList.add('is-active');
    window.setTimeout(() => hugAura.classList.remove('is-active'), 1600);

    const c = getCenter(hugBtn);
    spawnBurst(c.x, c.y, 'heart', 14);
    spawnHeartShower(24);
    celebrateDuo(2000);
    hugUnlocked = true;
  }

  hugBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (hugUnlocked) {
      completeHug();
      return;
    }
    isHoldingHug = true;
    autoCompletingHug = false;
    hugProgress = 0;
    hugAnimStart = performance.now();
    hugBtn.classList.add('is-charging');
  });

  function releaseHug() {
    if (!isHoldingHug || hugUnlocked) return;
    isHoldingHug = false;
    autoCompletingHug = true;
  }

  hugBtn.addEventListener('pointerup', releaseHug);
  hugBtn.addEventListener('pointercancel', releaseHug);

  wishBtn.addEventListener('click', () => {
    triggerBounce(wishBtn, 'is-shaken', 600);
    const c = getCenter(wishBtn);
    spawnBurst(c.x, c.y - 16, 'sky', 14);
    spawnHeartShower(12);
    const rect = meadowStage.getBoundingClientRect();
    spawnShootingStar(rect.right - 26, rect.top + 28);
    spawnShootingStar(rect.left + rect.width * 0.62, rect.top + 48);
    celebrateDuo(1600);
  });

  // ================================
  // main 60fps animation & lyric sync loop
  // ================================
  function tick(now) {
    ctx.clearRect(0, 0, viewW, viewH);

    const isNight = htmlEl.dataset.mood === 'night';
    for (let i = 0; i < motes.length; i += 1) {
      const m = motes[i];
      m.y += m.vy;
      m.x += m.vx + Math.sin(now * 0.001 + m.phase) * 0.14;
      if (m.y < -10) {
        m.y = viewH + 10;
        m.x = Math.random() * viewW;
      }
      ctx.save();
      ctx.globalAlpha = m.alpha * (0.65 + 0.35 * Math.sin(now * 0.002 + m.phase));
      ctx.fillStyle = m.warm || isNight ? '#fff0ba' : '#ffffff';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (!audio.paused) {
      syncLyrics(audio.currentTime);

      if (analyser && freqData) {
        analyser.getByteFrequencyData(freqData);
        eqBars.forEach((bar, idx) => {
          const val = freqData[idx * 2] || 0;
          const h = 4 + (val / 255) * 10;
          bar.style.height = `${h.toFixed(1)}px`;
        });
      } else {
        eqBars.forEach((bar, idx) => {
          const wave = Math.sin(now * 0.0075 + idx * 1.35) * 0.5 + 0.5;
          const h = 4 + wave * 9.5;
          bar.style.height = `${h.toFixed(1)}px`;
        });
      }

      if (now - lastNoteTick > 1400) {
        lastNoteTick = now;
        spawnFloatingNote();
      }
    } else {
      eqBars.forEach((bar) => {
        bar.style.height = '4px';
      });
    }

    if (isHoldingHug && !hugUnlocked) {
      hugProgress = (now - hugAnimStart) / 680;
      setHugRing(hugProgress);
      if (hugProgress >= 1) completeHug();
    } else if (autoCompletingHug && !hugUnlocked) {
      hugProgress += 0.055;
      setHugRing(hugProgress);
      if (hugProgress >= 1) completeHug();
    }

    for (let i = ripples.length - 1; i >= 0; i -= 1) {
      const rp = ripples[i];
      rp.r += 2.1;
      rp.alpha -= 0.024;
      if (rp.alpha <= 0 || rp.r >= rp.maxR) {
        ripples.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = rp.alpha;
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = shootingStars.length - 1; i >= 0; i -= 1) {
      const st = shootingStars[i];
      st.x += st.vx;
      st.y += st.vy;
      st.alpha -= 0.022;
      if (st.alpha <= 0) {
        shootingStars.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = st.alpha;
      const grad = ctx.createLinearGradient(st.x, st.y, st.x - st.vx * 10, st.y - st.vy * 10);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.5, '#ffe89e');
      grad.addColorStop(1, 'rgba(186, 228, 255, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      ctx.lineTo(st.x - st.vx * 10, st.y - st.vy * 10);
      ctx.stroke();
      drawFourPointStar(st.x, st.y, 4.5, now * 0.01, '#fffdf2', st.alpha);
      ctx.restore();
    }

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.rot += p.vRot;
      p.alpha -= p.decay;
      if (p.alpha <= 0) {
        particles.splice(i, 1);
        continue;
      }
      if (p.kind === 'heart') {
        drawHeart(p.x, p.y, p.size, p.rot, p.color, p.alpha);
      } else if (p.kind === 'note') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.font = `600 ${p.size}px ${getComputedStyle(document.body).fontFamily}`;
        ctx.fillText(p.char, 0, 0);
        ctx.restore();
      } else {
        drawFourPointStar(p.x, p.y, p.size, p.rot, p.color, p.alpha);
      }
    }

    requestAnimationFrame(tick);
  }

  window.addEventListener('resize', () => {
    resizeCanvas();
    initMotes();
    centerLyricAt(activeLyricIdx);
  });

  renderLyrics();
  applyPolaroidOrder();
  updateProgressUI();
  syncLyrics(0, true);
  if (audio.readyState >= 1) updateProgressUI();

  resizeCanvas();
  initMotes();
  requestAnimationFrame(tick);
})();
