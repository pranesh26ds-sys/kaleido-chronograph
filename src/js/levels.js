const STORAGE_KEY = 'kaleido_chronograph_unlocked';

export const LEVELS = [
  {
    id: 1,
    numeral: 'I',
    name: 'Dawn Dial',
    difficulty: 'Easy',
    description: 'Gentle outer ring rhythm to master the chronograph.',
    accent: '#4fd1c5',
    defaultUnlocked: true,
  },
  {
    id: 2,
    numeral: 'II',
    name: 'Prism Resonance',
    difficulty: 'Medium',
    description: 'Counter-rotating panes test your timing and focus.',
    accent: '#63b3ed',
    defaultUnlocked: false,
  },
  {
    id: 3,
    numeral: 'III',
    name: 'Astral Echo',
    difficulty: 'Hard',
    description: 'Faster harmonic pulses across the rose window.',
    accent: '#9f7aea',
    defaultUnlocked: false,
  },
  {
    id: 4,
    numeral: 'IV',
    name: 'Chrono Zenith',
    difficulty: 'Master',
    description: 'Full kaleidoscopic tempo with precision alignment.',
    accent: '#ed8936',
    defaultUnlocked: false,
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
