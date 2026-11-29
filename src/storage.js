const STORAGE_KEY = 'pulse_undercity_meta_v1';

const DEFAULT_META = {
  pulseCores: 0,
  bestFloor: 1,
  totalRuns: 0,
  totalKills: 0,
  blueprints: [],
};

export function loadMeta() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_META };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_META,
      ...parsed,
      blueprints: Array.isArray(parsed.blueprints) ? parsed.blueprints : [],
    };
  } catch {
    return { ...DEFAULT_META };
  }
}

export function saveMeta(meta) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota errors
  }
}
