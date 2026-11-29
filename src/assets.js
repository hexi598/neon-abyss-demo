// Async pixel-art image asset loader with graceful fallback

const ASSET_PATHS = {
  bgUndercity: './assets/bg-undercity.jpg',
  bgBoss: './assets/bg-boss.jpg',
  bgHub: './assets/bg-hub.jpg',
  hero: './assets/hero.png',
  boss: './assets/boss.png',
  shieldKnight: './assets/shield-knight.png',
  sniper: './assets/sniper.png',
};

const loaded = {};

export function initAssets() {
  for (const [key, src] of Object.entries(ASSET_PATHS)) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      loaded[key] = img;
    };
    img.onerror = () => {
      // Fallback procedural rendering handles missing images cleanly
    };
    img.src = src;
  }
}

export function getAsset(key) {
  const img = loaded[key];
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}
