import { STORAGE_KEY, DEFAULT_SETTINGS } from '../config.js';

function loadRaw() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function saveRaw(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore (private mode / quota)
  }
}

export function loadState() {
  const data = loadRaw();
  return {
    settings: { ...DEFAULT_SETTINGS, ...(data.settings || {}) },
    stats: {
      games: 0, wins: 0, losses: 0, draws: 0,
      streak: 0, bestStreak: 0,
      fastWins: 0, // wins in <= 90s
      ...(data.stats || {}),
    },
    lastResult: data.lastResult || null,
    version: 1,
  };
}

export function saveState(state) {
  saveRaw({
    settings: state.settings,
    stats: state.stats,
    lastResult: state.lastResult || null,
    version: 1,
  });
}

export function updateSettings(patch) {
  const s = loadState();
  s.settings = { ...s.settings, ...patch };
  saveState(s);
  return s.settings;
}

export function recordResult(result, durationSec) {
  const s = loadState();
  const st = s.stats;
  st.games += 1;
  if (result === 'win') {
    st.wins += 1;
    st.streak += 1;
    if (st.streak > st.bestStreak) st.bestStreak = st.streak;
    if (durationSec <= 90) st.fastWins += 1;
  } else if (result === 'loss') {
    st.losses += 1;
    st.streak = 0;
  } else {
    st.draws += 1;
    st.streak = 0;
  }
  s.lastResult = { result, durationSec, at: Date.now() };
  saveState(s);
  return s.stats;
}

export function resetStats() {
  const s = loadState();
  s.stats = { games: 0, wins: 0, losses: 0, draws: 0, streak: 0, bestStreak: 0, fastWins: 0 };
  s.lastResult = null;
  saveState(s);
  return s.stats;
}
