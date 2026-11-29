import { audio } from './audio.js';

export function setupTouchControls(game) {
  const layer = document.getElementById('touch-controls');
  const moveZone = document.getElementById('stick-move');
  const moveKnob = document.getElementById('stick-move-knob');
  const aimZone = document.getElementById('stick-aim');
  const aimKnob = document.getElementById('stick-aim-knob');

  const btnJump = document.getElementById('tbtn-jump');
  const btnDash = document.getElementById('tbtn-dash');
  const btnInteract = document.getElementById('tbtn-interact');
  const btnInteractText = document.getElementById('tbtn-interact-label');
  const btnBomb = document.getElementById('tbtn-bomb');
  const toggleBtn = document.getElementById('btn-touch');
  const fsBtn = document.getElementById('btn-fullscreen');
  const rotateTip = document.getElementById('rotate-tip');
  const dismissRotateBtn = document.getElementById('btn-dismiss-rotate');

  let userOverride = null; // null = auto, true/false = manual toggle
  let touchEnabled = detectTouchDevice();
  let movePointerId = null;
  let aimPointerId = null;
  let rotateDismissed = false;

  function detectTouchDevice() {
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const noHover = window.matchMedia('(hover: none)').matches;
    const mobileUA = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(navigator.userAgent);
    return coarse || noHover || mobileUA;
  }

  function applyTouchMode() {
    document.body.classList.toggle('touch-mode', touchEnabled);
    if (toggleBtn) {
      toggleBtn.textContent = touchEnabled ? '🎮 触控开' : '🎮 触控';
      toggleBtn.classList.toggle('active-toggle', touchEnabled);
    }
    if (!touchEnabled) {
      resetSticks();
    }
    updateVisibility();
    updateRotateTip();
  }

  function updateVisibility() {
    const show = touchEnabled && game.state === 'playing';
    layer.classList.toggle('hidden', !show);
    if (!show) {
      resetSticks();
    }
  }

  function updateRotateTip() {
    if (!rotateTip) return;
    const isPortraitPhone =
      touchEnabled &&
      !rotateDismissed &&
      window.innerHeight > window.innerWidth &&
      window.innerWidth < 760;
    rotateTip.classList.toggle('hidden', !isPortraitPhone);
  }

  function resetSticks() {
    movePointerId = null;
    aimPointerId = null;
    moveKnob.style.transform = 'translate(0px, 0px)';
    aimKnob.style.transform = 'translate(0px, 0px)';
    moveZone.classList.remove('active');
    aimZone.classList.remove('active');
    game.setTouchMove(0, 0);
    game.setTouchAim(false, 0, 0, false);
  }

  function computeStickOffset(zone, clientX, clientY) {
    const rect = zone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR && dist > 0) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    return {
      px: dx,
      py: dy,
      nx: maxR > 0 ? dx / maxR : 0,
      ny: maxR > 0 ? dy / maxR : 0,
      mag: maxR > 0 ? Math.min(1, dist / maxR) : 0,
    };
  }

  // Left Move Stick
  moveZone.addEventListener('pointerdown', (e) => {
    if (game.state !== 'playing') return;
    e.preventDefault();
    audio.unlock();
    movePointerId = e.pointerId;
    try {
      moveZone.setPointerCapture(e.pointerId);
    } catch {}
    moveZone.classList.add('active');
    const s = computeStickOffset(moveZone, e.clientX, e.clientY);
    moveKnob.style.transform = `translate(${s.px}px, ${s.py}px)`;
    game.setTouchMove(s.nx, s.ny);
  });

  moveZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== movePointerId) return;
    e.preventDefault();
    const s = computeStickOffset(moveZone, e.clientX, e.clientY);
    moveKnob.style.transform = `translate(${s.px}px, ${s.py}px)`;
    game.setTouchMove(s.nx, s.ny);
  });

  function endMove(e) {
    if (e.pointerId !== movePointerId) return;
    movePointerId = null;
    moveKnob.style.transform = 'translate(0px, 0px)';
    moveZone.classList.remove('active');
    game.setTouchMove(0, 0);
  }
  moveZone.addEventListener('pointerup', endMove);
  moveZone.addEventListener('pointercancel', endMove);

  // Right Aim & Auto-Fire Stick
  aimZone.addEventListener('pointerdown', (e) => {
    if (game.state !== 'playing') return;
    e.preventDefault();
    audio.unlock();
    aimPointerId = e.pointerId;
    try {
      aimZone.setPointerCapture(e.pointerId);
    } catch {}
    aimZone.classList.add('active');
    const s = computeStickOffset(aimZone, e.clientX, e.clientY);
    aimKnob.style.transform = `translate(${s.px}px, ${s.py}px)`;
    const useAutoAim = s.mag < 0.28;
    game.setTouchAim(true, s.nx, s.ny, useAutoAim);
  });

  aimZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== aimPointerId) return;
    e.preventDefault();
    const s = computeStickOffset(aimZone, e.clientX, e.clientY);
    aimKnob.style.transform = `translate(${s.px}px, ${s.py}px)`;
    const useAutoAim = s.mag < 0.25;
    game.setTouchAim(true, s.nx, s.ny, useAutoAim);
  });

  function endAim(e) {
    if (e.pointerId !== aimPointerId) return;
    aimPointerId = null;
    aimKnob.style.transform = 'translate(0px, 0px)';
    aimZone.classList.remove('active');
    game.setTouchAim(false, 0, 0, false);
  }
  aimZone.addEventListener('pointerup', endAim);
  aimZone.addEventListener('pointercancel', endAim);

  // Action Buttons
  function bindTouchAction(btn, fn) {
    if (!btn) return;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      audio.unlock();
      btn.classList.add('pressed');
      if (game.state === 'playing') fn();
    });
    const clear = () => btn.classList.remove('pressed');
    btn.addEventListener('pointerup', clear);
    btn.addEventListener('pointercancel', clear);
    btn.addEventListener('pointerleave', clear);
  }

  bindTouchAction(btnJump, () => game.triggerJump());
  bindTouchAction(btnDash, () => game.tryDash());
  bindTouchAction(btnBomb, () => game.throwBomb());
  bindTouchAction(btnInteract, () => {
    if (!game.tryInteractNearest()) {
      game.switchWeapon(1);
    }
  });

  // Auto-enable on first touchstart if user hasn't manually turned it off
  window.addEventListener(
    'touchstart',
    () => {
      audio.unlock();
      if (userOverride === null && !touchEnabled) {
        touchEnabled = true;
        applyTouchMode();
      }
    },
    { passive: true }
  );

  // Manual toggle button
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      audio.unlock();
      userOverride = !touchEnabled;
      touchEnabled = userOverride;
      applyTouchMode();
      toggleBtn.blur();
    });
  }

  // Fullscreen button (great for Android Chrome / desktop; hidden inside native APK which is already immersive fullscreen)
  if (fsBtn) {
    const isNativeApp = Boolean(window.Capacitor?.isNativePlatform?.());
    const canFs = !isNativeApp && !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
    if (!canFs) {
      fsBtn.classList.add('hidden');
    } else {
      fsBtn.addEventListener('click', async () => {
        audio.unlock();
        try {
          if (!document.fullscreenElement) {
            await (document.documentElement.requestFullscreen?.() || document.documentElement.webkitRequestFullscreen?.());
            if (screen.orientation && screen.orientation.lock) {
              screen.orientation.lock('landscape').catch(() => {});
            }
          } else {
            await document.exitFullscreen?.();
          }
        } catch {}
        fsBtn.blur();
      });
      document.addEventListener('fullscreenchange', () => {
        fsBtn.textContent = document.fullscreenElement ? '🗗 退出' : '⛶ 全屏';
      });
    }
  }

  if (dismissRotateBtn) {
    dismissRotateBtn.addEventListener('click', () => {
      rotateDismissed = true;
      updateRotateTip();
    });
  }

  window.addEventListener('resize', updateRotateTip);
  window.addEventListener('orientationchange', updateRotateTip);
  window.addEventListener('blur', resetSticks);

  applyTouchMode();

  return {
    onStateChange() {
      updateVisibility();
    },
    syncFrame() {
      if (!touchEnabled || game.state !== 'playing') return;
      const interactLabel = game.getNearbyInteractLabel();
      if (btnInteract) {
        btnInteract.classList.toggle('highlight', Boolean(interactLabel));
      }
      if (btnInteractText) {
        btnInteractText.textContent = interactLabel || '换枪';
      }
      if (btnDash) {
        btnDash.classList.toggle('cooldown', game.player.dashCooldown > 0.05);
      }
      if (btnBomb) {
        btnBomb.classList.toggle('cooldown', game.player.bombs <= 0);
      }
    },
    reset: resetSticks,
  };
}
