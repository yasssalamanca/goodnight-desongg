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
  const skyStage = document.getElementById('sky-stage');
  const moonBtn = document.getElementById('moon-btn');
  const beeSwingBtn = document.getElementById('bee-swing-btn');
  const miniBeeBtn = document.getElementById('mini-bee-btn');
  const honeyFlowerBtn = document.getElementById('honey-flower-btn');
  const cloudBtns = Array.from(document.querySelectorAll('.cloud-btn'));

  // gift / message elements
  const envelopeBtn = document.getElementById('envelope-btn');
  const hugBtn = document.getElementById('hug-btn');
  const wishBtn = document.getElementById('wish-btn');
  const hugRingFg = document.getElementById('hug-ring-fg');
  const hugAura = document.getElementById('hug-aura');
  const note2 = document.getElementById('note-2');
  const note3 = document.getElementById('note-3');

  // canvas fx
  const canvas = document.getElementById('fx-canvas');
  const ctx = canvas.getContext('2d');

  // ================================
  // exact synced lyrics for uploaded clip (26.78s)
  // ================================
  const LYRICS = [
    { time: 0.0, text: "But even when I'm quiet" },
    { time: 3.6, text: "I love you, baby, I promise" },
    { time: 7.12, text: "And I hope I never see" },
    { time: 9.52, text: "What your face looks like going" },
    { time: 13.62, text: "A face that I swear that I could spend my whole life knowing" },
    { time: 20.52, text: "Here's to hoping" },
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
      btn.textContent = item.text;
      btn.dataset.index = String(idx);
      btn.setAttribute('aria-label', `jump to lyric ${idx + 1}`);

      btn.addEventListener('click', (e) => {
        const rect = btn.getBoundingClientRect();
        spawnBurst(e.clientX || rect.left + 40, e.clientY || rect.top + 12, 'honey', 8);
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
      el.classList.remove('is-active', 'is-past', 'is-far');
      if (idx === activeLyricIdx) {
        el.classList.add('is-active');
      } else if (idx < activeLyricIdx) {
        el.classList.add('is-past');
      } else if (idx - activeLyricIdx >= 2) {
        el.classList.add('is-far');
      }
    });

    centerLyricAt(activeLyricIdx);

    if (changed && !audio.paused) {
      const activeEl = lyricEls[activeLyricIdx];
      if (activeEl) {
        const rect = lyricsViewport.getBoundingClientRect();
        spawnBurst(rect.right - 28, rect.top + rect.height * 0.42, 'honey', 4);
      }
    }
  }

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
        vy: -0.18 - Math.random() * 0.25,
        vx: (Math.random() - 0.5) * 0.16,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.26 + Math.random() * 0.45,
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

  function spawnRipple(x, y, color = 'rgba(255, 245, 224, 0.78)') {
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
      kind === 'honey'
        ? ['#fff9dc', '#ffe296', '#ffbfd8', '#ffffff']
        : ['#ffffff', '#ffe9f2', '#ff9ec2', '#ff7aa8', '#ffe7a6'];

    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = kind === 'heart' ? 0.9 + Math.random() * 1.8 : 1.1 + Math.random() * 2.3;
      particles.push({
        kind: kind === 'honey' ? (i % 3 === 0 ? 'heart' : 'sparkle') : kind,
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
      color: htmlEl.dataset.mood === 'night' ? '#ffe6ad' : '#ff72a3',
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
      len: 56 + Math.random() * 28,
      alpha: 1,
    });
  }

  function spawnHeartShower(count = 18) {
    const palette = ['#ff85b1', '#ffb3cf', '#ffe1ec', '#ffe196', '#fff3f7'];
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

  function celebrateBee(duration = 1600) {
    skyStage.classList.add('is-celebrating');
    window.clearTimeout(celebrateTimer);
    celebrateTimer = window.setTimeout(() => {
      skyStage.classList.remove('is-celebrating');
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
    skyStage.classList.toggle('is-jamming', playing);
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
      spawnRipple(c.x, c.y, 'rgba(255, 160, 198, 0.75)');
      spawnBurst(c.x, c.y, 'honey', 8);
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
    spawnBurst(c.x, c.y, 'honey', 6);
    if (audio.paused) {
      startPlayback();
    }
  });

  nextBtn.addEventListener('click', () => {
    const skyRect = skyStage.getBoundingClientRect();
    spawnShootingStar(skyRect.right - 30, skyRect.top + 35);
    const c = getCenter(nextBtn);
    spawnBurst(c.x, c.y, 'honey', 8);
  });

  shuffleBtn.addEventListener('click', () => {
    shuffleBtn.classList.toggle('is-active');
    const c = getCenter(shuffleBtn);
    spawnBurst(c.x, c.y, 'honey', 10);
    const skyRect = skyStage.getBoundingClientRect();
    spawnBurst(skyRect.left + skyRect.width * 0.35, skyRect.top + 70, 'honey', 10);
    spawnBurst(skyRect.left + skyRect.width * 0.68, skyRect.top + 95, 'sparkle', 10);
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
    if (liked) celebrateBee(1200);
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
    if (!audio.loop) {
      setPlayingState(false);
    }
  });

  // ================================
  // sky, lantern moon, honeybee swing & flower events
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
    const nextMood = isNight ? 'dusk' : 'night';
    htmlEl.dataset.mood = nextMood;

    if (themeMeta) {
      themeMeta.setAttribute('content', nextMood === 'night' ? '#3e1f32' : '#ffd9e8');
    }

    triggerBounce(moonBtn, 'is-pulled', 780);
    const c = getCenter(moonBtn);
    spawnBurst(c.x, c.y, 'honey', 14);
    if (nextMood === 'night') {
      const rect = skyStage.getBoundingClientRect();
      spawnShootingStar(rect.right - 45, rect.top + 42);
    }
  });

  beeSwingBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerBounce(beeSwingBtn, 'is-booped', 900);
    const c = getCenter(beeSwingBtn);
    spawnBurst(c.x, c.y + 8, 'heart', 9);
    spawnBurst(c.x, c.y - 10, 'honey', 7);
  });

  miniBeeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerBounce(miniBeeBtn, 'is-zipped', 760);
    const c = getCenter(miniBeeBtn);
    spawnBurst(c.x, c.y, 'honey', 10);
    spawnShootingStar(c.x + 80, Math.max(40, c.y - 25));
  });

  honeyFlowerBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const bloomed = honeyFlowerBtn.classList.toggle('is-bloomed');
    const c = getCenter(honeyFlowerBtn);
    spawnBurst(c.x + 12, c.y - 14, bloomed ? 'honey' : 'sparkle', 10);
    if (bloomed) {
      spawnBurst(c.x + 14, c.y - 18, 'heart', 5);
    }
  });

  cloudBtns.forEach((cloud) => {
    cloud.addEventListener('click', (e) => {
      e.stopPropagation();
      triggerBounce(cloud, 'is-puffed', 550);
      const c = getCenter(cloud);
      spawnBurst(c.x, c.y, 'sparkle', 8);
    });
  });

  skyStage.addEventListener('click', (e) => {
    spawnRipple(e.clientX, e.clientY);
    spawnBurst(e.clientX, e.clientY, 'honey', 9);
    spawnShootingStar(e.clientX + 55, Math.max(40, e.clientY - 35));
  });

  // ================================
  // envelope, warm hug & starry wish jar
  // ================================
  let envelopeOpened = false;

  envelopeBtn.addEventListener('click', () => {
    const c = getCenter(envelopeBtn);
    spawnBurst(c.x, c.y - 8, 'honey', 12);
    spawnBurst(c.x, c.y - 12, 'heart', 7);
    celebrateBee(1600);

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
    spawnHeartShower(22);
    celebrateBee(2000);

    if (!hugUnlocked) {
      hugUnlocked = true;
      note3.classList.remove('is-hidden');
      note3.classList.add('is-revealed');
    }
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
    spawnBurst(c.x, c.y - 16, 'honey', 14);
    spawnHeartShower(12);
    const skyRect = skyStage.getBoundingClientRect();
    spawnShootingStar(skyRect.right - 26, skyRect.top + 28);
    spawnShootingStar(skyRect.left + skyRect.width * 0.68, skyRect.top + 48);
    celebrateBee(1600);
  });

  // ================================
  // main 60fps animation & lyric sync loop
  // ================================
  function tick(now) {
    ctx.clearRect(0, 0, viewW, viewH);

    // 1. ambient firefly & stardust motes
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
      ctx.fillStyle = m.warm || isNight ? '#ffecb5' : '#ffffff';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. equalizer, frame-accurate lyric sync & floating notes while playing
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

      if (now - lastNoteTick > 1350) {
        lastNoteTick = now;
        spawnFloatingNote();
      }
    } else {
      eqBars.forEach((bar) => {
        bar.style.height = '4px';
      });
    }

    // 3. hug progress ring step
    if (isHoldingHug && !hugUnlocked) {
      hugProgress = (now - hugAnimStart) / 680;
      setHugRing(hugProgress);
      if (hugProgress >= 1) {
        completeHug();
      }
    } else if (autoCompletingHug && !hugUnlocked) {
      hugProgress += 0.055;
      setHugRing(hugProgress);
      if (hugProgress >= 1) {
        completeHug();
      }
    }

    // 4. touch ripples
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

    // 5. shooting stars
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
      grad.addColorStop(0, '#fffdf5');
      grad.addColorStop(0.5, '#ffe0a3');
      grad.addColorStop(1, 'rgba(255, 212, 230, 0)');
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

    // 6. bursts, hearts & floating music notes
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
  updateProgressUI();
  syncLyrics(0, true);
  if (audio.readyState >= 1) {
    updateProgressUI();
  }

  resizeCanvas();
  initMotes();
  requestAnimationFrame(tick);
})();
