import { AssetLoader } from './loader.js';
import { Game } from './game.js';

async function init() {
  const canvas = document.getElementById('gameCanvas');
  const loadingScreen = document.getElementById('loading-screen');
  const progressBar = document.getElementById('progress-bar');
  const loadingStatus = document.getElementById('loading-status');
  const loadingPercent = document.getElementById('loading-percent');

  if (!canvas) {
    throw new Error('Could not find #gameCanvas element.');
  }

  const loader = new AssetLoader();
  await loader.load((percent, label) => {
    progressBar.style.width = `${percent}%`;
    loadingPercent.textContent = `${percent}%`;
    loadingStatus.textContent = label;
  });

  const game = new Game(canvas);
  game.start();

  // Fade out loading screen once game loop is running
  loadingScreen.classList.add('hidden');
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
