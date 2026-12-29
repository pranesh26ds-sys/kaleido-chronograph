/**
 * Core game states for Kaleido Chronograph.
 */
export const GameState = Object.freeze({
  LOADING: 'loading',
  MENU: 'menu',
  PLAYING: 'playing',
  PAUSED: 'paused',
  VICTORY: 'victory',
  DEFEAT: 'defeat',
});

/**
 * Manages the active game state and notifies subscribers on transitions.
 */
export class StateManager {
  /**
   * @param {string} initialState
   */
  constructor(initialState = GameState.LOADING) {
    this.current = initialState;
    this.previous = null;
    this.listeners = new Set();
  }

  /**
   * Subscribes to state changes. Returns an unsubscribe function.
   * @param {(next: string, prev: string | null) => void} listener
   * @returns {() => void}
   */
  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Transitions to a new state if it is valid and different from the current one.
   * @param {string} nextState
   */
  setState(nextState) {
    if (!Object.values(GameState).includes(nextState)) {
      console.warn(`Unknown game state: ${nextState}`);
      return;
    }
    if (this.current === nextState) return;

    this.previous = this.current;
    this.current = nextState;

    for (const listener of this.listeners) {
      listener(this.current, this.previous);
    }
  }

  is(state) {
    return this.current === state;
  }
}
