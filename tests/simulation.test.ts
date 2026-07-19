import { describe, it, expect } from "vitest";
import { createInitialState, tickState } from "@/lib/simulation";
import { mulberry32 } from "@/lib/simulation/rng";

describe("mulberry32", () => {
  it("is deterministic for the same seed", () => {
    const a = mulberry32(123);
    const b = mulberry32(123);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it("yields values in [0,1)", () => {
    const r = mulberry32(7);
    for (let i = 0; i < 50; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe("createInitialState", () => {
  it("is reproducible for the same seed", () => {
    expect(createInitialState(42)).toEqual(createInitialState(42));
  });

  it("differs across seeds", () => {
    expect(createInitialState(1)).not.toEqual(createInitialState(2));
  });

  it("produces a well-formed stadium", () => {
    const s = createInitialState(42);
    expect(s.tick).toBe(0);
    expect(s.zones.length).toBeGreaterThanOrEqual(5);
    expect(s.gates.length).toBeGreaterThanOrEqual(3);
    expect(s.staff.length).toBeGreaterThan(0);
    for (const z of s.zones) {
      expect(z.occupancy).toBeGreaterThanOrEqual(0);
      expect(z.capacity).toBeGreaterThan(0);
    }
  });
});

describe("tickState", () => {
  it("is reproducible for the same (state, seed)", () => {
    const s = createInitialState(42);
    expect(tickState(s, 99)).toEqual(tickState(s, 99));
  });

  it("does not mutate its input", () => {
    const s = createInitialState(42);
    const snapshot = structuredClone(s);
    tickState(s, 5);
    expect(s).toEqual(snapshot);
  });

  it("advances the tick and clock", () => {
    const s = createInitialState(42);
    const next = tickState(s, 5);
    expect(next.tick).toBe(1);
    expect(next.clockLabel).not.toBe(s.clockLabel);
  });

  it("keeps occupancy within bounds over many ticks", () => {
    let s = createInitialState(42);
    for (let i = 0; i < 40; i++) {
      s = tickState(s, 1000);
      for (const z of s.zones) {
        expect(z.occupancy).toBeGreaterThanOrEqual(0);
        expect(z.occupancy).toBeLessThanOrEqual(Math.round(z.capacity * 1.4));
      }
    }
    expect(s.tick).toBe(40);
  });
});
