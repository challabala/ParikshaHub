import { describe, it, expect } from 'vitest';

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function allocateDeterministic(
  candidates: Array<{ id: string; isPwD: boolean }>,
  seats: Array<{ id: string; isAccessible: boolean }>,
): Map<string, string> {
  const result = new Map<string, string>();
  const usedSeats = new Set<string>();
  const sorted = [...candidates].sort((a, b) => a.id.localeCompare(b.id));

  for (const c of sorted) {
    for (const s of seats) {
      if (usedSeats.has(s.id)) continue;
      if (c.isPwD && !s.isAccessible) continue;
      usedSeats.add(s.id);
      result.set(c.id, s.id);
      break;
    }
  }
  return result;
}

describe('Randomized Invariant Tests (Seeded) — Deterministic Allocation', () => {
  it('never exceeds seat capacity and is 100% deterministic for seed=20261219', () => {
    const rng = mulberry32(20261219);
    const candidates = Array.from({ length: 25 }, (_, i) => ({
      id: `cand-${String(i).padStart(2, '0')}`,
      isPwD: rng() < 0.2,
    }));
    const seats = Array.from({ length: 20 }, (_, i) => ({
      id: `seat-${String(i).padStart(2, '0')}`,
      isAccessible: i < 6,
    }));

    const run1 = allocateDeterministic(candidates, seats);
    const run2 = allocateDeterministic(candidates, seats);

    expect(run1.size).toBeLessThanOrEqual(seats.length);
    expect(new Set(run1.values()).size).toBe(run1.size);
    expect(Array.from(run1.entries())).toEqual(Array.from(run2.entries()));
  });
});
