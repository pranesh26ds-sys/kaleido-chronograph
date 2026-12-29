import { AssetLoader } from './loader.js';
import { Game } from './game.js';
import { GameState, StateManager } from './states.js';

function bindScreenTransitions(stateManager) {
  const screens = document.querySelectorAll('[data-screen]');

  const updateScreens = (activeState) => {
    for (const el of screens) {
      const isMatch = el.dataset.screen === activeState;
      el.classList.toggle('active', isMatch);
    }
  };

  stateManager.subscribe(updateScreens);
  updateScreens(stateManager.current);
}

async function init() {
  const canvas = document.getElementById('gameCanvas');
  const progressBar = document.getElementById('progress-bar');
  const loadingStatus = document.getElementById('loading-status');
  const loadingPercent = document.getElementById('loading-percent');

  if (!canvas) {
    throw new Error('Could not find #gameCanvas element.');
  }

  const stateManager = new StateManager(GameState.LOADING);
  bindScreenTransitions(stateManager);

  const game = new Game(canvas, stateManager);
  game.start();

  // Wire up UI buttons
  document.getElementById('btn-start')?.addEventListener('click', () => {
    game.reset();
    stateManager.setState(GameState.PLAYING);
  });

  document.getElementById('btn-pause')?.addEventListener('click', () => {
    stateManager.setState(GameState.PAUSED);
  });

  document.getElementById('btn-resume')?.addEventListener('click', () => {
    stateManager.setState(GameState.PLAYING);
  });

  const restartGame = () => {
    game.reset();
    stateManager.setState(GameState.PLAYING);
  };

  const goToMenu = () => {
    stateManager.setState(GameState.MENU);
  };

  document.getElementById('btn-restart-pause')?.addEventListener('click', restartGame);
  document.getElementById('btn-play-again')?.addEventListener('click', restartGame);
  document.getElementById('btn-try-again')?.addEventListener('click', restartGame);

  document.getElementById('btn-menu-pause')?.addEventListener('click', goToMenu);
  document.getElementById('btn-menu-victory')?.addEventListener('click', goToMenu);
  document.getElementById('btn-menu-defeat')?.addEventListener('click', goToMenu);

  // Quick demo triggers to preview victory/defeat transitions
  document.getElementById('btn-demo-victory')?.addEventListener('click', () => {
    stateManager.setState(GameState.VICTORY);
  });

  document.getElementById('btn-demo-defeat')?.addEventListener('click', () => {
    stateManager.setState(GameState.DEFEAT);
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
