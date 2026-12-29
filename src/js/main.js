import { AssetLoader } from './loader.js';
import { Game } from './game.js';
import { GameState, StateManager } from './states.js';
import { LEVELS, loadUnlockedLevels, saveUnlockedLevels } from './levels.js';

function bindScreenTransitions(stateManager) {
  const screens = document.querySelectorAll('[data-screen]');

  const updateScreens = (activeState) => {
    for (const el of screens) {
      el.classList.toggle('active', el.dataset.screen === activeState);
    }
  };

  stateManager.subscribe(updateScreens);
  updateScreens(stateManager.current);
}

function showMenuPanel(panelName) {
  const panels = document.querySelectorAll('[data-menu-panel]');
  for (const panel of panels) {
    panel.classList.toggle('active', panel.dataset.menuPanel === panelName);
  }
}

async function init() {
  const canvas = document.getElementById('gameCanvas');
  const progressBar = document.getElementById('progress-bar');
  const loadingStatus = document.getElementById('loading-status');
  const loadingPercent = document.getElementById('loading-percent');
  const levelsGrid = document.getElementById('levels-grid');
  const hudLevelLabel = document.getElementById('hud-level-label');
  const victorySubtitle = document.getElementById('victory-subtitle');

  if (!canvas) {
    throw new Error('Could not find #gameCanvas element.');
  }

  const stateManager = new StateManager(GameState.LOADING);
  bindScreenTransitions(stateManager);

  const game = new Game(canvas, stateManager);
  game.start();

  // Live HUD updates for BPM, Sync Progress, Stability, and Action/Sync indicators
  const hudBpm = document.getElementById('hud-bpm');
  const hudSync = document.getElementById('hud-sync');
  const hudSyncBar = document.getElementById('hud-sync-bar');
  const hudStability = document.getElementById('hud-stability');
  const hudStabilityBar = document.getElementById('hud-stability-bar');
  const hudAction = document.getElementById('hud-action');
  const hudSyncDot = document.getElementById('hud-sync-dot');

  const updateHud = () => {
    if (stateManager.is(GameState.PLAYING)) {
      const s = game.state;
      if (hudBpm) hudBpm.textContent = String(s.bpm);
      if (hudSync) hudSync.textContent = `${s.syncProgress}%`;
      if (hudSyncBar) hudSyncBar.style.width = `${s.syncProgress}%`;
      if (hudStability) hudStability.textContent = `${Math.round(s.stability)}%`;
      if (hudStabilityBar) hudStabilityBar.style.width = `${Math.round(s.stability)}%`;
      if (hudAction) hudAction.textContent = s.lastAction || 'Ready';
      if (hudSyncDot) {
        const scale = 1 + (s.beatPulse ?? 0) * 0.6;
        hudSyncDot.style.transform = `scale(${scale.toFixed(2)})`;
        hudSyncDot.style.backgroundColor = s.stability < 40 ? '#f56565' : '#4fd1c5';
      }
    }
    requestAnimationFrame(updateHud);
  };
  requestAnimationFrame(updateHud);

  const unlockedLevels = loadUnlockedLevels();
  let currentLevel = LEVELS[0];

  const startLevel = (level) => {
    currentLevel = level;
    if (hudLevelLabel) {
      hudLevelLabel.textContent = `Level ${level.numeral} · ${level.name}`;
    }
    game.reset(level);
    stateManager.setState(GameState.PLAYING);
  };

  const renderLevelCards = () => {
    if (!levelsGrid) return;
    levelsGrid.innerHTML = '';

    for (const level of LEVELS) {
      const isUnlocked = unlockedLevels.has(level.id);
      const card = document.createElement('div');
      card.className = `level-card ${isUnlocked ? 'unlocked' : 'locked'}`;
      card.style.setProperty('--level-accent', level.accent);

      card.innerHTML = `
        <div class="level-badge">${isUnlocked ? level.numeral : '🔒'}</div>
        <div class="level-name">${level.name}</div>
        <div class="level-difficulty">${level.difficulty}</div>
        <p class="level-desc">${level.description}</p>
      `;

      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      if (isUnlocked) {
        actionBtn.className = 'btn btn-primary';
        actionBtn.textContent = 'Play';
        actionBtn.addEventListener('click', () => startLevel(level));
      } else {
        actionBtn.className = 'btn btn-secondary';
        actionBtn.textContent = 'Unlock Level';
        actionBtn.addEventListener('click', () => {
          unlockedLevels.add(level.id);
          saveUnlockedLevels(unlockedLevels);
          renderLevelCards();
        });
      }

      card.appendChild(actionBtn);
      levelsGrid.appendChild(card);
    }
  };

  renderLevelCards();

  // Menu sub-panel navigation
  document.querySelectorAll('[data-open-panel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      showMenuPanel(btn.dataset.openPanel);
    });
  });

  // Main Menu Play button starts the currently selected level
  document.getElementById('btn-start')?.addEventListener('click', () => {
    startLevel(currentLevel);
  });

  document.getElementById('btn-pause')?.addEventListener('click', () => {
    stateManager.setState(GameState.PAUSED);
  });

  document.getElementById('btn-resume')?.addEventListener('click', () => {
    stateManager.setState(GameState.PLAYING);
  });

  const restartGame = () => startLevel(currentLevel);

  const goToMenu = () => {
    showMenuPanel('home');
    stateManager.setState(GameState.MENU);
  };

  document.getElementById('btn-restart-pause')?.addEventListener('click', restartGame);
  document.getElementById('btn-play-again')?.addEventListener('click', restartGame);
  document.getElementById('btn-try-again')?.addEventListener('click', restartGame);

  document.getElementById('btn-menu-pause')?.addEventListener('click', goToMenu);
  document.getElementById('btn-tutorial-pause')?.addEventListener('click', () => {
    showMenuPanel('instructions');
    stateManager.setState(GameState.MENU);
  });
  document.getElementById('btn-settings-pause')?.addEventListener('click', () => {
    showMenuPanel('settings');
    stateManager.setState(GameState.MENU);
  });
  document.getElementById('btn-menu-victory')?.addEventListener('click', goToMenu);
  document.getElementById('btn-menu-defeat')?.addEventListener('click', goToMenu);

  // Settings controls wired to procedural AudioEngine
  document.getElementById('setting-sfx')?.addEventListener('change', (e) => {
    game.audio.setSfxEnabled(e.target.checked);
  });
  document.getElementById('setting-volume')?.addEventListener('input', (e) => {
    game.audio.unlock();
    game.audio.setVolume(Number(e.target.value) / 100);
  });

  // Unlock audio on first user interaction & play victory/defeat fanfares
  stateManager.subscribe((nextState) => {
    if (nextState === GameState.PLAYING) {
      game.audio.unlock();
    } else if (nextState === GameState.VICTORY) {
      game.audio.playVictory();
    } else if (nextState === GameState.DEFEAT) {
      game.audio.playDefeat();
    }
  });

  // Automatically unlock next level & configure Victory screen on completion
  const nextLevelBtn = document.getElementById('btn-next-level');
  stateManager.subscribe((nextState) => {
    if (nextState !== GameState.VICTORY) return;
    const nextLevel = LEVELS.find((l) => l.id === currentLevel.id + 1);
    if (nextLevel) {
      if (!unlockedLevels.has(nextLevel.id)) {
        unlockedLevels.add(nextLevel.id);
        saveUnlockedLevels(unlockedLevels);
        renderLevelCards();
      }
      if (victorySubtitle) {
        victorySubtitle.textContent = `Level ${currentLevel.numeral} complete! Next: Level ${nextLevel.numeral} (${nextLevel.name})`;
      }
      if (nextLevelBtn) nextLevelBtn.style.display = 'block';
    } else {
      if (victorySubtitle) {
        victorySubtitle.textContent = 'All four levels harmonized! You mastered the chronograph.';
      }
      if (nextLevelBtn) nextLevelBtn.style.display = 'none';
    }
  });

  nextLevelBtn?.addEventListener('click', () => {
    const nextLevel = LEVELS.find((l) => l.id === currentLevel.id + 1);
    if (nextLevel) {
      startLevel(nextLevel);
    }
  });

  document.getElementById('btn-demo-victory')?.addEventListener('click', () => {
    stateManager.setState(GameState.VICTORY);
  });

  document.getElementById('btn-demo-defeat')?.addEventListener('click', () => {
    stateManager.setState(GameState.DEFEAT);
  });

  // Reset progress button in Settings
  document.getElementById('btn-reset-progress')?.addEventListener('click', () => {
    unlockedLevels.clear();
    LEVELS.filter((l) => l.defaultUnlocked).forEach((l) => unlockedLevels.add(l.id));
    saveUnlockedLevels(unlockedLevels);
    currentLevel = LEVELS[0];
    renderLevelCards();
  });

  // Keyboard shortcut: Escape / P to toggle pause
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (stateManager.is(GameState.PLAYING)) {
        stateManager.setState(GameState.PAUSED);
      } else if (stateManager.is(GameState.PAUSED)) {
        stateManager.setState(GameState.PLAYING);
      }
    }
  });

  // Run loader and smoothly transition to Menu
  const loader = new AssetLoader();
  await loader.load((percent, label) => {
    progressBar.style.width = `${percent}%`;
    loadingPercent.textContent = `${percent}%`;
    loadingStatus.textContent = label;
  });

  stateManager.setState(GameState.MENU);
}

window.addEventListener('DOMContentLoaded', () => {
  init().catch((err) => {
    console.error('Failed to initialize game:', err);
    const status = document.getElementById('loading-status');
    if (status) {
      status.textContent = 'Error loading game. Check console.';
    }
  });
});
