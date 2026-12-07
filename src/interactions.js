import { esc } from './ui.js';

let toastTimer;

function toastHost() {
  return document.querySelector('.phone-preview') || document.body;
}

export function showToast(message, type = 'notice') {
  if (!message) return;
  const host = toastHost();
  let container = host.querySelector('.toast-region');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-region';
    container.setAttribute('aria-live', 'polite');
    host.append(container);
  }
  clearTimeout(toastTimer);
  container.innerHTML = `<div class="toast toast-${type}" role="${type === 'error' ? 'alert' : 'status'}">
    <span>${esc(message)}</span>
    <button type="button" class="toast-close" aria-label="关闭提示">×</button></div>`;
  const toast = container.firstElementChild;
  toast.querySelector('.toast-close')?.addEventListener('click', () => hideToast());
  requestAnimationFrame(() => toast.classList.add('is-visible'));
  toastTimer = setTimeout(() => hideToast(), type === 'error' ? 4800 : 3000);
}

export function hideToast() {
  clearTimeout(toastTimer);
  const toast = document.querySelector('.toast-region .toast');
  if (!toast) return;
  toast.classList.remove('is-visible');
  setTimeout(() => toast.remove(), 200);
}

export function showLightbox(src, caption = '') {
  if (!src) return;
  document.querySelector('.photo-lightbox')?.remove();
  const dialog = document.createElement('dialog');
  dialog.className = 'photo-lightbox';
  dialog.setAttribute('aria-label', caption || '查看原图');
  dialog.innerHTML = `<div class="lightbox-body">
    <button type="button" class="lightbox-close" aria-label="关闭预览">×</button>
    <img src="${esc(src)}" alt="${esc(caption || '菜谱照片')}">
    ${caption ? `<p class="lightbox-caption">${esc(caption)}</p>` : ''}</div>`;
  dialog.addEventListener('click', event => {
    if (event.target === dialog || event.target.closest('.lightbox-close')) dialog.close();
  });
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
}

function playTimerChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const context = new AudioCtx();
    [0, 0.28, 0.56].forEach((offset, index) => {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'sine';
      osc.frequency.value = index === 2 ? 880 : 660;
      gain.gain.setValueAtTime(0.001, context.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(0.16, context.currentTime + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + offset + 0.24);
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start(context.currentTime + offset);
      osc.stop(context.currentTime + offset + 0.25);
    });
    setTimeout(() => void context.close(), 1200);
  } catch { /* Ignore audio errors when autoplay is restricted. */ }
}

export function formatClock(totalSeconds) {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function createCookTimer(onFinish) {
  let remaining = 0;
  let total = 0;
  let running = false;
  let deadline = 0;
  let interval = null;

  function syncDom() {
    const root = document.querySelector('[data-cook-timer]');
    if (!root) return;
    const display = root.querySelector('[data-timer-display]');
    const toggleBtn = root.querySelector('[data-timer-action="toggle"]');
    const resetBtn = root.querySelector('[data-timer-action="reset"]');
    const state = root.querySelector('[data-timer-state]');
    if (display) display.textContent = formatClock(remaining);
    if (toggleBtn) {
      toggleBtn.textContent = running ? '暂停' : remaining > 0 ? '继续' : '开始';
      toggleBtn.disabled = !running && remaining <= 0;
    }
    if (resetBtn) resetBtn.disabled = !running && remaining <= 0 && total <= 0;
    if (state) {
      state.textContent = running ? '计时进行中' : remaining > 0 ? '已暂停' : total > 0 ? '时间到啦' : '选个常用时长开始计时';
    }
    root.classList.toggle('is-running', running);
  }

  function stopInterval() {
    if (interval) {
      clearInterval(interval);
      interval = null;
    }
  }

  function tick() {
    remaining = Math.max(0, (deadline - Date.now()) / 1000);
    if (remaining <= 0) {
      running = false;
      stopInterval();
      syncDom();
      playTimerChime();
      onFinish?.();
      return;
    }
    syncDom();
  }

  return {
    start(seconds) {
      const value = Math.max(10, Math.min(7200, Math.round(seconds)));
      total = value;
      remaining = value;
      running = true;
      deadline = Date.now() + value * 1000;
      stopInterval();
      interval = setInterval(tick, 250);
      syncDom();
    },
    toggle() {
      if (running) {
        remaining = Math.max(0, (deadline - Date.now()) / 1000);
        running = false;
        stopInterval();
      } else if (remaining > 0) {
        running = true;
        deadline = Date.now() + remaining * 1000;
        stopInterval();
        interval = setInterval(tick, 250);
      }
      syncDom();
    },
    reset() {
      running = false;
      remaining = 0;
      total = 0;
      stopInterval();
      syncDom();
    },
    render() {
      const statusText = running ? '计时进行中' : remaining > 0 ? '已暂停' : total > 0 ? '时间到啦' : '选个常用时长开始计时';
      return `<section class="panel cook-timer${running ? ' is-running' : ''}" data-cook-timer aria-label="厨房倒计时">
        <div class="cook-timer-head">
          <div><h3>厨房计时器</h3><small data-timer-state>${statusText}</small></div>
          <strong class="cook-timer-clock" data-timer-display>${formatClock(remaining)}</strong>
        </div>
        <div class="chips timer-presets">${[1, 3, 5, 10, 15].map(minutes =>
          `<button type="button" class="chip" data-timer-preset="${minutes * 60}">${minutes}分</button>`).join('')}</div>
        <div class="row between timer-controls">
          <div class="row">
            <button type="button" class="primary" data-timer-action="toggle"${!running && remaining <= 0 ? ' disabled' : ''}>${running ? '暂停' : remaining > 0 ? '继续' : '开始'}</button>
            <button type="button" class="secondary" data-timer-action="reset"${!running && remaining <= 0 && total <= 0 ? ' disabled' : ''}>重置</button>
          </div>
          <label class="timer-custom"><span>自定义</span><input type="number" min="1" max="120" step="1" placeholder="分" data-timer-custom aria-label="自定义分钟"><button type="button" class="secondary" data-timer-action="custom">定时</button></label>
        </div>
      </section>`;
    },
    sync: syncDom
  };
}
