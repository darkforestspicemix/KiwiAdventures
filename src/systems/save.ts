import { CHAPTERS } from '../config/chapters';
import { isDifficultyId } from '../config/difficulty';
import { firstWaveOf, isLastRound } from '../config/modes';
import type { RunState, WaveCheckpoint } from './run';
import { UPGRADES } from './upgrades';

/**
 * The journey through every map (Normal), kept in the browser so that it needn't be made in one sitting. There is one save. It
 * is written as each wave begins and as the portal to the next map opens, and is gone once the run is won or lost for good.
 */
const KEY = 'kiwi-adventures.save';
const VERSION = 1;
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>;

function storage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** Only Normal is long enough to need it, and a run begun on some map for testing shouldn't replace a real one. */
export const isSaved = (run: RunState): boolean => run.mode === 'normal' && !run.unsaved;

/** The run as it stood when the current wave began. `entry`: the state its map was entered with. */
export function atWave(entry: RunState, at: WaveCheckpoint, health: number, fightMs: number): RunState {
  return { ...entry, firstWave: at.wave, score: at.score, kills: at.kills, callCharge: at.callCharge, goalsWon: at.goalsWon, upgrades: [...at.upgrades], health, fightMs, entry: { ...entry, upgrades: [...entry.upgrades] } };
}

/** Never throws. */
export function saveRun(run: RunState, st: Storage | undefined = storage()): void {
  if (!isSaved(run)) return;
  try {
    st?.setItem(KEY, JSON.stringify({ version: VERSION, run }));
  } catch {
    /* storage blocked or full: the run goes on unsaved */
  }
}

export function clearSave(st: Storage | undefined = storage()): void {
  try {
    st?.removeItem(KEY);
  } catch {
    /* storage blocked: there is no save either */
  }
}

const count = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const map = (v: unknown): v is number => Number.isInteger(v) && !!CHAPTERS[v as number];

function sound(v: unknown): v is RunState {
  const r = v as RunState | null;
  return (
    !!r && r.mode === 'normal' && isDifficultyId(r.difficulty) && map(r.chapter) && Array.isArray(r.path) && r.path.every(map) && !r.path.includes(r.chapter) &&
    Number.isInteger(r.firstWave) && r.firstWave >= firstWaveOf(r.mode, r.chapter) && (r.firstWave === firstWaveOf(r.mode, r.chapter) || !isLastRound(r.mode, r.chapter, r.firstWave - 1)) &&
    [r.score, r.kills, r.callCharge, r.fightMs, r.goalsWon].every(count) && (r.health === null || (count(r.health) && r.health > 0)) &&
    Array.isArray(r.upgrades) && r.upgrades.every((id) => UPGRADES.some((u) => u.id === id))
  );
}

/** The saved run, ready to go on with, or null if there is none (or it can't be made sense of). Never throws. */
export function loadSave(st: Storage | undefined = storage()): RunState | null {
  try {
    const data = JSON.parse(st?.getItem(KEY) ?? 'null') as { version?: number; run?: RunState } | null;
    if (data?.version !== VERSION || !sound(data.run)) return null;
    const { entry, ...run } = data.run;
    return sound(entry) && entry.chapter === run.chapter ? { ...run, entry } : run;
  } catch {
    return null;
  }
}
