/**
 * Basic asset loader that reports progress for the loading screen.
 * Extend `load()` later to preload images, audio, and JSON data from /assets.
 */
export class AssetLoader {
  constructor() {
    this.tasks = [
      { label: 'Calibrating canvas...', duration: 250 },
      { label: 'Loading chronograph modules...', duration: 350 },
      { label: 'Preparing kaleido shaders...', duration: 350 },
      { label: 'Synchronizing timer...', duration: 250 },
    ];
  }

  /**
   * Runs all startup tasks sequentially and invokes `onProgress(percent, label)`.
   * @param {(percent: number, label: string) => void} onProgress
   * @returns {Promise<void>}
   */
  async load(onProgress) {
    const total = this.tasks.length;

    for (let i = 0; i < total; i += 1) {
      const task = this.tasks[i];
      onProgress(Math.round((i / total) * 100), task.label);
      await this.#delay(task.duration);
    }

    onProgress(100, 'Ready!');
    await this.#delay(200);
  }

  #delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
