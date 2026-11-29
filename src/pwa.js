// PWA Service Worker registration & cross-platform App Install button controller

export function setupPWA({ onToast }) {
  const installBtnStart = document.getElementById('btn-install-app');
  const installGuideModal = document.getElementById('screen-install-guide');
  const closeGuideBtn = document.getElementById('btn-close-install-guide');
  const guideBodyEl = document.getElementById('install-guide-body');

  let deferredPrompt = null;
  const isNativeApp = Boolean(window.Capacitor?.isNativePlatform?.());
  const isStandalone =
    isNativeApp ||
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.navigator.standalone === true;

  const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);

  // Register Service Worker for web offline play (skip inside native Capacitor APK bundle)
  if (!isNativeApp && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Ignore SW registration errors in restricted contexts
    });
  }

  if (isStandalone && installBtnStart) {
    installBtnStart.classList.add('hidden');
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (installBtnStart && !isStandalone) {
      installBtnStart.classList.remove('hidden');
      installBtnStart.textContent = '📲 一键安装成 App';
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    if (installBtnStart) installBtnStart.classList.add('hidden');
    if (onToast) {
      onToast('📲 《脉冲夜城》App 已安装！', '现在可以从手机桌面或电脑应用列表直接全屏离线启动！');
    }
  });

  function showInstallGuide() {
    if (!installGuideModal || !guideBodyEl) return;
    if (isIOS) {
      guideBodyEl.innerHTML = `
        <div class="install-step"><strong>第 1 步：</strong>使用 iPhone / iPad 的 <strong>Safari 浏览器</strong>打开本页面。</div>
        <div class="install-step"><strong>第 2 步：</strong>点击底部菜单栏的 <strong>共享图标（⎙ 方框向上箭头）</strong>。</div>
        <div class="install-step"><strong>第 3 步：</strong>向上滑动并点击 <strong>「添加到主屏幕」</strong> → 点击右上角「添加」。</div>
        <div class="install-step"><strong>完成！</strong>桌面将出现《脉冲夜城》像素图标，点击即全屏无地址栏、支持离线畅玩！</div>
      `;
    } else {
      guideBodyEl.innerHTML = `
        <div class="install-step"><strong>安卓手机 (Chrome / Edge)：</strong>点击浏览器右上角 <strong>⋮ 菜单</strong> → 选择 <strong>「添加到主屏幕 / 安装应用」</strong>，即可在桌面生成独立全屏 App 图标。</div>
        <div class="install-step"><strong>苹果手机 (Safari)：</strong>点击底部 <strong>共享图标 ⎙</strong> → 选择 <strong>「添加到主屏幕」</strong>。</div>
        <div class="install-step"><strong>电脑端 (Chrome / Edge)：</strong>点击地址栏右侧的 <strong>安装图标 ⊕</strong>，即可作为独立桌面游戏窗口启动并支持离线畅玩！</div>
      `;
    }
    installGuideModal.classList.remove('hidden');
  }

  if (installBtnStart) {
    installBtnStart.addEventListener('click', async () => {
      installBtnStart.blur();
      if (deferredPrompt) {
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          deferredPrompt = null;
        }
      } else {
        showInstallGuide();
      }
    });
  }

  if (closeGuideBtn && installGuideModal) {
    closeGuideBtn.addEventListener('click', () => {
      installGuideModal.classList.add('hidden');
      closeGuideBtn.blur();
    });
  }
}
