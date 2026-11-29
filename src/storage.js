const STORAGE_KEY = 'pulse_undercity_meta_v1';

const DEFAULT_META = {
  pulseCores: 0,
  bestFloor: 1,
  totalRuns: 0,
  totalKills: 0,
  blueprints: [],
  starterGrantGiven: false,
  unlockedWeapons: ['pulse', 'scatter'],
  selectedWeapon: 'pulse',
  selectedCocktail: null,
  selectedPet: 'drone',
  facilities: {
    farm: 0,
    armory: 0,
    bar: 0,
    nursery: 0,
    lab: 0,
  },
  labUpgrades: {
    hp: 0,
    shield: 0,
    damage: 0,
    greed: 0,
  },
  farmBank: {
    cores: 0,
    coins: 0,
    lastHarvestTs: 0,
  },
  pendingStartCoins: 0,
};

export function loadMeta() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneDefaultMeta();
    const parsed = JSON.parse(raw);
    return {
      ...cloneDefaultMeta(),
      ...parsed,
      blueprints: Array.isArray(parsed.blueprints) ? parsed.blueprints : [],
      unlockedWeapons:
        Array.isArray(parsed.unlockedWeapons) && parsed.unlockedWeapons.length > 0
          ? Array.from(new Set(['pulse', 'scatter', ...parsed.unlockedWeapons]))
          : ['pulse', 'scatter'],
      facilities: {
        ...DEFAULT_META.facilities,
        ...(parsed.facilities || {}),
      },
      labUpgrades: {
        ...DEFAULT_META.labUpgrades,
        ...(parsed.labUpgrades || {}),
      },
      farmBank: {
        ...DEFAULT_META.farmBank,
        ...(parsed.farmBank || {}),
      },
    };
  } catch {
    return cloneDefaultMeta();
  }
}

function cloneDefaultMeta() {
  return {
    ...DEFAULT_META,
    blueprints: [],
    unlockedWeapons: [...DEFAULT_META.unlockedWeapons],
    facilities: { ...DEFAULT_META.facilities },
    labUpgrades: { ...DEFAULT_META.labUpgrades },
    farmBank: { ...DEFAULT_META.farmBank },
  };
}

export function saveMeta(meta) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota errors
  }
}
