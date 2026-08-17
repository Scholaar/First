import type { RunState } from './run';

const DEBUG_MODE_KEY = 'pixelspire_debug_mode';
const DEBUG_VALUE = 9999;
let enabled = loadDebugMode();

function loadDebugMode(): boolean {
  if (typeof localStorage === 'undefined') return false;
  try { return localStorage.getItem(DEBUG_MODE_KEY) === 'true'; } catch { return false; }
}

export function isDebugModeEnabled(): boolean { return enabled; }
export function setDebugMode(value: boolean): void {
  enabled = value;
  if (typeof localStorage === 'undefined') return;
  try { localStorage.setItem(DEBUG_MODE_KEY, String(value)); } catch { /* unavailable */ }
}
export function applyDebugStats(run: RunState): void {
  if (!enabled) return;
  run.maxHp = DEBUG_VALUE;
  run.hp = DEBUG_VALUE;
  run.gold = DEBUG_VALUE;
}