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
  const moodShortcutBtn = document.getElementById('mood-shortcut-btn');
  const repeatBtn = document.getElementById('repeat-btn');
  const likeBtn = document.getElementById('like-btn');

  const progressBar = document.getElementById('progress-bar');
  const progressFill = document.getElementById('progress-fill');
  const progressThumb = document.getElementById('progress-thumb');
  const timeCurrent = document.getElementById('time-current');
  const timeTotal = document.getElementById('time-total');

  // synced lyrics elements
  const lyricsViewport = document.getElementById('lyrics-viewport');
  const lyricsTrack = document.getElementById('lyrics-track');

  // mountain camp elements
  const campStage = document.getElementById('camp-stage');
  const moonBtn = document.getElementById('moon-btn');
  const tentBtn = document.getElementById('tent-btn');
  const fireBtn = document.getElementById('fire-btn');
  const hikerBtn = document.getElementById('hiker-btn');
  const peakBtn = document.getElementById('peak-btn');

  // gift / message elements
  const envelopeBtn = document.getElementById('envelope-btn');
  const hugBtn = document.getElementById('hug-btn');
  const compassBtn = document.getElementById('compass-btn');
  const hugRingFg = document.getElementById('hug-ring-fg');
  const hugAura = document.getElementById('hug-aura');
  const note2 = document.getElementById('note-2');
  const note3 = document.getElementById('note-3');

  // ================================
  // exact synced lyrics for uploaded about you clip (34.18s)
  // ================================
  const LYRICS = [
    { time: 0.0, text: 'Do you think I have forgotten?' },
    { time: 5.15, text: 'Do you think I have forgotten?' },
    { time: 10.35, text: 'Do you think I have forgotten' },
    { time: 15.65, text: 'About you?' },
    { time: 20.3, text: 'You and I' },
    { time: 25.35, text: "We're alive" },
    { time: 30.3, text: 'With nothing to do' },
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
      btn.setAttribute('aria-label', `jump to lyric ${idx + 1}`);

      btn.addEventListener('click', () => {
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
    lyricsViewport.scrollTop = 0;
    const vpHeight = lyricsViewport.clientHeight;
    const targetAnchor = vpHeight * 0.4;
    const lineCenter = activeEl.offsetTop + activeEl.offsetHeight / 2;
    const offset = targetAnchor - lineCenter;
    lyricsTrack.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
  }

  lyricsViewport.addEventListener('scroll', () => {
    if (lyricsViewport.scrollTop !== 0) lyricsViewport.scrollTop = 0;
  });

  function syncLyrics(currentTime, forceCenter = false) {
    let nextIdx = 0;
    for (let i = LYRICS.length - 1; i >= 0; i -= 1) {
      if (currentTime + 0.06 >= LYRICS[i].time) {
        nextIdx = i;
        break;
      }
    }

    if (nextIdx === activeLyricIdx && !forceCenter) return;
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
  }

  // ================================
  // lightweight audio player + interval sync (only runs while playing!)
  // ================================
  let isSeeking = false;
  let syncTimer = null;
  let celebrateTimer = 0;

  function triggerClass(el, className, duration = 700) {
    el.classList.remove(className);
    void el.offsetWidth;
    el.classList.add(className);
    window.setTimeout(() => el.classList.remove(className), duration);
  }

  function celebrateHiker(duration = 1400) {
    campStage.classList.add('is-celebrating');
    window.clearTimeout(celebrateTimer);
    celebrateTimer = window.setTimeout(() => {
      campStage.classList.remove('is-celebrating');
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

  function startSyncLoop() {
    if (syncTimer !== null) return;
    syncTimer = window.setInterval(() => {
      if (!isSeeking) {
        updateProgressUI();
        syncLyrics(audio.currentTime);
      }
    }, 100);
  }

  function stopSyncLoop() {
    if (syncTimer !== null) {
      window.clearInterval(syncTimer);
      syncTimer = null;
    }
  }

  function setPlayingState(playing) {
    playerCard.classList.toggle('is-playing', playing);
    campStage.classList.toggle('is-jamming', playing);
    if (playing) {
      startSyncLoop();
    } else {
      stopSyncLoop();
    }
  }

  async function startPlayback() {
    try {
      await audio.play();
      setPlayingState(true);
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

  function toggleMood() {
    const isNight = htmlEl.dataset.mood === 'night';
    const nextMood = isNight ? 'dawn' : 'night';
    htmlEl.dataset.mood = nextMood;
    if (themeMeta) {
      themeMeta.setAttribute('content', nextMood === 'night' ? '#10241f' : '#cfe9d6');
    }
    triggerClass(moonBtn, 'is-pulled', 720);
    if (nextMood === 'night') {
      campStage.classList.add('is-tent-bright');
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
  moodShortcutBtn.addEventListener('click', toggleMood);

  prevBtn.addEventListener('click', () => {
    audio.currentTime = 0;
    updateProgressUI();
    syncLyrics(0, true);
    if (audio.paused) startPlayback();
  });

  nextBtn.addEventListener('click', () => {
    campStage.classList.toggle('is-tent-bright');
    triggerClass(campStage, 'is-stoked', 1800);
  });

  repeatBtn.addEventListener('click', () => {
    audio.loop = !audio.loop;
    repeatBtn.classList.toggle('is-active', audio.loop);
    repeatBtn.setAttribute('aria-pressed', String(audio.loop));
  });

  likeBtn.addEventListener('click', () => {
    const liked = likeBtn.classList.toggle('is-liked');
    likeBtn.setAttribute('aria-pressed', String(liked));
    if (liked) celebrateHiker(1200);
  });

  progressBar.addEventListener('pointerdown', (e) => {
    isSeeking = true;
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
    if (!isSeeking) {
      updateProgressUI();
      syncLyrics(audio.currentTime);
    }
  });
  audio.addEventListener('seeked', () => {
    updateProgressUI();
    syncLyrics(audio.currentTime, true);
  });
  audio.addEventListener('ended', () => {
    if (!audio.loop) setPlayingState(false);
  });

  // ================================
  // camp svg interactions
  // ================================
  moonBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleMood();
  });

  tentBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    campStage.classList.toggle('is-tent-bright');
  });

  fireBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerClass(campStage, 'is-stoked', 1800);
  });

  hikerBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerClass(campStage, 'is-booped', 1200);
  });

  peakBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerClass(campStage, 'is-sign-wiggle', 650);
  });

  // ================================
  // envelope, warm hug & compass dock
  // ================================
  let envelopeOpened = false;

  envelopeBtn.addEventListener('click', () => {
    celebrateHiker(1400);
    if (!envelopeOpened) {
      envelopeOpened = true;
      envelopeBtn.classList.remove('needs-attention');
      envelopeBtn.classList.add('is-open', 'is-done');
      note2.classList.remove('is-hidden');
      note2.classList.add('is-revealed');
    }
  });

  const RING_CIRCUMFERENCE = 182.2;
  let hugUnlocked = false;
  let hugTimer = null;

  function setHugRing(pct) {
    const clamped = Math.min(1, Math.max(0, pct));
    hugRingFg.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - clamped));
  }

  function completeHug() {
    window.clearInterval(hugTimer);
    hugTimer = null;
    hugBtn.classList.remove('is-charging', 'needs-attention');
    hugBtn.classList.add('is-done');
    setHugRing(1);

    hugAura.classList.add('is-active');
    window.setTimeout(() => hugAura.classList.remove('is-active'), 1400);
    celebrateHiker(1600);
    triggerClass(campStage, 'is-stoked', 1800);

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
    hugBtn.classList.add('is-charging');
    const startedAt = performance.now();
    window.clearInterval(hugTimer);
    hugTimer = window.setInterval(() => {
      const pct = (performance.now() - startedAt) / 600;
      setHugRing(pct);
      if (pct >= 1) completeHug();
    }, 30);
  });

  function finishTapHug() {
    if (!hugUnlocked && hugTimer !== null) {
      completeHug();
    }
  }

  hugBtn.addEventListener('pointerup', finishTapHug);
  hugBtn.addEventListener('pointercancel', finishTapHug);

  let compassSpins = 0;
  compassBtn.addEventListener('click', () => {
    compassSpins += 1;
    const needle = compassBtn.querySelector('.compass-needle');
    if (needle) {
      needle.style.transform = `rotate(${compassSpins * 360}deg)`;
    }
    campStage.classList.add('is-tent-bright');
    triggerClass(campStage, 'is-stoked', 1600);
    celebrateHiker(1400);
  });

  window.addEventListener('resize', () => {
    centerLyricAt(activeLyricIdx);
  });

  renderLyrics();
  updateProgressUI();
  syncLyrics(0, true);
  if (audio.readyState >= 1) updateProgressUI();
})();
