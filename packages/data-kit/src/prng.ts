/**
 * PRNG determinista (mulberry32) para generador sintético y layout.
 * No usa `Math.random` ni el reloj del sistema.
 */
export interface SeededRng {
  /** Número pseudoaleatorio uniforme en [0, 1). */
  next(): number;
  /** Entero uniforme en [min, max] inclusive. */
  int(min: number, max: number): number;
  /** Elemento uniforme de un arreglo no vacío. */
  pick<T>(items: readonly T[]): T;
  /** Booleano con probabilidad `probability` (0..1). */
  chance(probability: number): boolean;
}

export function createRng(seed: number): SeededRng {
  let state = seed >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    int(min: number, max: number): number {
      return min + Math.floor(next() * (max - min + 1));
    },
    pick<T>(items: readonly T[]): T {
      const item = items[Math.floor(next() * items.length)];
      if (item === undefined) {
        throw new Error("No se puede elegir un elemento de una lista vacía");
      }
      return item;
    },
    chance(probability: number): boolean {
      return next() < probability;
    },
  };
}
