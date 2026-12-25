import { describe, expect, it } from 'vitest';
import { newRun, nextChapter, retryRun, type WaveCheckpoint } from '../src/systems/run';
import { atWave, clearSave, isSaved, loadSave, saveRun } from '../src/systems/save';

const store = () => {
  const v = new Map<string, string>();
  return { v, getItem: (k: string) => v.get(k) ?? null, setItem: (k: string, x: string) => void v.set(k, x), removeItem: (k: string) => void v.delete(k) };
};
const entry = nextChapter({ ...newRun(0, 'medium'), upgrades: ['mainDamage'] }, { score: 900, kills: 40, health: 70, callCharge: 10 }, 8);
const at: WaveCheckpoint = { wave: 8, score: 1500, kills: 60, callCharge: 55, goalsWon: 0, upgrades: ['mainDamage', 'maxHealth'] };

describe('the saved run', () => {
  it('goes on at the wave it was left at, with everything earned until then', () => {
    const st = store();
    expect(loadSave(st)).toBeNull();
    saveRun(atWave(entry, at, 42, 90000), st);
    expect(loadSave(st)).toMatchObject({ mode: 'normal', difficulty: 'medium', chapter: 8, path: [0], firstWave: 8, score: 1500, kills: 60, callCharge: 55, health: 42, upgrades: ['mainDamage', 'maxHealth'] });
    clearSave(st);
    expect(loadSave(st)).toBeNull();
  });

  it('remembers how the map was entered, so a fall there gives no upgrades away', () => {
    const st = store();
    saveRun(atWave(entry, at, 42, 90000), st);
    const { entry: before } = loadSave(st)!;
    expect(retryRun(before!, at)).toMatchObject({ firstWave: 6, score: 900, upgrades: ['mainDamage'], health: null });
  });

  it('leaves short modes and runs begun for testing alone', () => {
    const st = store();
    for (const run of [newRun(0, 'easy', 'bossRush'), newRun(3, 'easy', 'biome'), newRun(0, 'easy', 'campaign'), { ...newRun(4), unsaved: true }]) {
      expect(isSaved(run)).toBe(false);
      saveRun(run, st);
    }
    expect(st.v.size).toBe(0);
    saveRun(newRun(), st);
    expect(loadSave(st)).toEqual(newRun());
  });

  it('never trips over a broken save or blocked storage', () => {
    const st = store();
    saveRun(newRun(), st);
    const key = [...st.v.keys()][0];
    const put = (run: object | string) => (st.v.set(key, typeof run === 'string' ? run : JSON.stringify({ version: 1, run: { ...newRun(), ...run } })), loadSave(st));
    expect(put({})).toEqual(newRun());
    for (const bad of ['{oops', 'null', '{"version":9}', { chapter: 99 }, { chapter: -1 }, { path: [0] }, { firstWave: 6 }, { firstWave: 0 }, { difficulty: 'x' }, { upgrades: ['cheat'] }, { score: null }, { health: 0 }]) expect(put(bad)).toBeNull();
    const no = () => { throw new Error('no'); };
    const broken = { getItem: no, setItem: no, removeItem: no };
    expect(() => (saveRun(newRun(), broken), clearSave(broken))).not.toThrow();
    expect(loadSave(broken)).toBeNull();
  });
});
