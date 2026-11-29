export type SceneId = 'desk_hub' | 'altar_game';

export interface InkEventMap {
  'scene:switch': { to: SceneId };
  'peg:hit': { x: number; y: number; combo: number; element: 'cyan' | 'fire' | 'clone' | 'blade' };
  'peg:placed': { x: number; y: number; kind: string };
  'yokai:hit': { x: number; y: number; damage: number; killed: boolean; fire: boolean };
  'wisp:collected': { amount: number };
  'omikuji:shaken': { kind: string };
  'orb:launched': { x: number; y: number };
  'altar:damaged': { sealHpRatio: number };
  'fever:triggered': { active: boolean };
}

type Listener<T> = (payload: T) => void;

export class EventBus {
  private readonly map = new Map<keyof InkEventMap, Set<Listener<unknown>>>();

  public on<K extends keyof InkEventMap>(key: K, fn: Listener<InkEventMap[K]>): () => void {
    let set = this.map.get(key);
    if (!set) {
      set = new Set();
      this.map.set(key, set);
    }
    set.add(fn as Listener<unknown>);
    return () => set?.delete(fn as Listener<unknown>);
  }

  public emit<K extends keyof InkEventMap>(key: K, payload: InkEventMap[K]): void {
    const set = this.map.get(key);
    if (!set) return;
    for (const fn of set) fn(payload);
  }
}
