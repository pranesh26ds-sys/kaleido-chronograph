const STORAGE_KEY = 'kaleido_chronograph_unlocked';

export const LEVELS = [
  {
    id: 1,
    numeral: 'I',
    name: 'Dawn Dial',
    difficulty: 'Easy',
    description: '3 relay nodes and 1 symmetry axis. Learn basic splitting and sync.',
    accent: '#4fd1c5',
    defaultUnlocked: true,
    nodeCount: 3,
    axisCount: 1,
    bpm: 84,
    targetSync: 80,
  },
  {
    id: 2,
    numeral: 'II',
    name: 'Prism Resonance',
    difficulty: 'Medium',
    description: '5 relay nodes, 2 symmetry axes. Charge restrictions & node repositioning.',
    accent: '#63b3ed',
    defaultUnlocked: false,
    nodeCount: 5,
    axisCount: 2,
    bpm: 96,
    targetSync: 85,
  },
  {
    id: 3,
    numeral: 'III',
    name: 'Astral Echo',
    difficulty: 'Hard',
    description: '7 relay nodes, 3 changing axes, 90s countdown & network challenges.',
    accent: '#9f7aea',
    defaultUnlocked: false,
    nodeCount: 7,
    axisCount: 3,
    bpm: 112,
    targetSync: 90,
    timeLimit: 90,
    networkChallenges: true,
  },
  {
    id: 4,
    numeral: 'IV',
    name: 'Chrono Zenith',
    difficulty: 'Master',
    description: '10 relay nodes, 3 rotating axes, 120s timer. All mechanics combined.',
    accent: '#ed8936',
    defaultUnlocked: false,
    nodeCount: 10,
    axisCount: 3,
    bpm: 128,
    targetSync: 95,
    timeLimit: 120,
    networkChallenges: true,
  },
];

export function loadUnlockedLevels() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return new Set(parsed);
      }
    }
  } catch {
    // Ignore storage errors and fall back to defaults
  }
  return new Set(LEVELS.filter((l) => l.defaultUnlocked).map((l) => l.id));
}

export function saveUnlockedLevels(unlockedSet) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...unlockedSet]));
  } catch {
    // Ignore storage errors
  }
}
