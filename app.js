(() => {
  'use strict';

  const shell = document.getElementById('cinema-shell');
  const pinkHorizon = document.getElementById('pink-horizon');
  const themeMeta = document.querySelector('meta[name="theme-color"]');

  const playerCard = document.getElementById('player-card');
  const audio = document.getElementById('bg-audio');
  const playBtn = document.getElementById('play-btn');
  const progressBar = document.getElementById('progress-bar');
  const progressFill = document.getElementById('progress-fill');
  const timeReadout = document.getElementById('time-readout');

  const stageTrigger = document.getElementById('stage-trigger');
  const replayBtn = document.getElementById('replay-btn');

  // ================================
  // audio playback (remember me, would ya? - yass)
  // ================================
  let isSeeking = false;
  let syncTimer = null;

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const mins = Math.floor(sec / 60);
    const secs = Math.floor(sec % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  function updateProgress() {
    const dur = audio.duration || 56.5;
    const cur = audio.currentTime || 0;
    const pct = dur > 0 ? Math.min(100, Math.max(0, (cur / dur) * 100)) : 0;
    progressFill.style.width = `${pct.toFixed(2)}%`;
    progressBar.setAttribute('aria-valuenow', String(Math.round(pct)));
    timeReadout.textContent = `${formatTime(cur)} / ${formatTime(dur)}`;
  }

  function setPlaying(playing) {
    playerCard.classList.toggle('is-playing', playing);
    if (playing && syncTimer === null) {
      syncTimer = window.setInterval(() => {
        if (!isSeeking) updateProgress();
      }, 200);
    } else if (!playing && syncTimer !== null) {
      window.clearInterval(syncTimer);
      syncTimer = null;
    }
  }

  async function startAudioIfPaused() {
    if (!audio.paused) return;
    try {
      await audio.play();
      setPlaying(true);
    } catch {
      setPlaying(false);
    }
  }

  playBtn.addEventListener('click', () => {
    if (audio.paused) {
      startAudioIfPaused();
    } else {
      audio.pause();
      setPlaying(false);
    }
  });

  function seekToClientX(clientX) {
    const rect = progressBar.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      audio.currentTime = ratio * audio.duration;
      updateProgress();
    }
  }

  progressBar.addEventListener('pointerdown', (e) => {
    isSeeking = true;
    progressBar.setPointerCapture(e.pointerId);
    seekToClientX(e.clientX);
  });
  progressBar.addEventListener('pointermove', (e) => {
    if (isSeeking) seekToClientX(e.clientX);
  });
  progressBar.addEventListener('pointerup', (e) => {
    if (!isSeeking) return;
    isSeeking = false;
    progressBar.releasePointerCapture(e.pointerId);
  });
  progressBar.addEventListener('keydown', (e) => {
    if (!audio.duration) return;
    if (e.key === 'ArrowRight') audio.currentTime = Math.min(audio.duration, audio.currentTime + 4);
    if (e.key === 'ArrowLeft') audio.currentTime = Math.max(0, audio.currentTime - 4);
    updateProgress();
  });

  audio.addEventListener('loadedmetadata', updateProgress);
  audio.addEventListener('durationchange', updateProgress);
  audio.addEventListener('timeupdate', () => {
    if (!isSeeking) updateProgress();
  });
  audio.addEventListener('ended', () => {
    if (!audio.loop) setPlaying(false);
  });

  // ================================
  // 3-step gradual emotional reveal
  // ================================
  let step = 0;
  let lastAdvanceAt = 0;

  function applyStep(nextStep) {
    step = Math.max(0, Math.min(3, nextStep));
    shell.dataset.step = String(step);
    pinkHorizon.classList.toggle('is-visible', step === 3);
    if (themeMeta) {
      themeMeta.setAttribute('content', step === 3 ? '#1a1526' : '#080d18');
    }
  }

  stageTrigger.addEventListener('click', () => {
    const now = Date.now();
    // gentle pacing guard so accidental double-taps never skip a sentence abruptly
    if (now - lastAdvanceAt < 650) return;
    lastAdvanceAt = now;

    if (step === 0) {
      startAudioIfPaused();
    }
    if (step < 3) {
      applyStep(step + 1);
    }
  });

  replayBtn.addEventListener('click', () => {
    applyStep(0);
    audio.currentTime = 0;
    updateProgress();
    startAudioIfPaused();
  });

  updateProgress();
})();
