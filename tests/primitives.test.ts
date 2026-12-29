import {describe, expect, it} from 'vitest';
import registry from '../registry.json';
import {
  DEFAULT_BRAND_KIT,
  PALETTES,
  PALETTE_NAMES,
  PHYSICS,
  STARBUCKS_RESERVE_BRAND_KIT,
  TIMING,
  type PhysicsTokenId,
} from '../tokens';
import {listPalettesByTier, recommendPalette} from '../primitives/colorRouter';
import {fitDisplayFontSize} from '../primitives/TextFit';
import {buildFilamentWordPlan} from '../shots/openers/M105-stroke-segment-build/filamentGlyphs';
import {
  airDrag,
  cubicBezier,
  dampedShake,
  evalSpring,
  evalToken,
  fourBeat,
  framesToT,
  integrateVelocity,
  mulberry32,
  remapSpeedRamp,
  smootherstep,
  toF30,
  velocityAt,
} from '../primitives/physics';

describe('openmotion-cards physics kernel', () => {
  it('evaluates all 10 physics tokens accurately at boundaries', () => {
    const ids = Object.keys(PHYSICS) as PhysicsTokenId[];
    expect(ids.length).toBe(10);
    for (const id of ids) {
      expect(evalToken(id, 0)).toBeCloseTo(0, 4);
      expect(evalToken(id, 1)).toBeCloseTo(1, 3);
    }
    // Anticipation pulls back negatively near start
    expect(evalToken('anticipation', 0.25)).toBeLessThan(0);
    // Settle spring gives controlled ~1.5% - 3.5% weight overshoot (never bouncy like jelly)
    const settlePeak = Math.max(
      ...Array.from({length: 80}, (_, i) => evalToken('settle', i / 79)),
    );
    expect(settlePeak).toBeGreaterThan(1.012);
    expect(settlePeak).toBeLessThan(1.045);
    // Exit curve accelerates (slow start, fast finish)
    expect(evalToken('exit', 0.5)).toBeLessThan(0.3);
    // Jelly spring overshoots > 3%
    const jellyPeak = Math.max(...Array.from({length: 50}, (_, i) => evalToken('jelly', i / 49)));
    expect(jellyPeak).toBeGreaterThan(1.03);
    // Cubic bezier matches linear identity when p1==p2 diagonal
    expect(cubicBezier(0.25, 0.25, 0.75, 0.75)(0.5)).toBeCloseTo(0.5, 4);
  });

  it('integrates velocity curves monotonically with C1 smoothness', () => {
    const curve = integrateVelocity((u) => Math.exp(-0.1 * u) * Math.min(1, u / 3), 60);
    expect(curve(0)).toBe(0);
    expect(curve(60)).toBe(1);
    let prev = 0;
    for (let u = 1; u <= 60; u++) {
      const cur = curve(u);
      expect(cur).toBeGreaterThanOrEqual(prev);
      prev = cur;
    }
    expect(curve(14)).toBeGreaterThan(0.68);
    expect(smootherstep(0)).toBe(0);
    expect(smootherstep(0.5)).toBeCloseTo(0.5, 5);
    expect(smootherstep(1)).toBe(1);
    expect(framesToT(4, 121, 30)).toBeCloseTo(4 / 120, 5);
  });

  it('produces deterministic PRNG sequences', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 12; i++) {
      expect(a()).toBe(b());
    }
  });

  it('enforces four-beat cadence boundaries', () => {
    const start = fourBeat(0, 90);
    expect(start.t).toBe(0);
    expect(start.anticipate).toBe(0);
    expect(start.exit).toBe(0);
    const mid = fourBeat(45, 90);
    expect(mid.anticipate).toBe(1);
    expect(mid.hero).toBeGreaterThan(0.5);
    const end = fourBeat(89, 90);
    expect(end.t).toBe(1);
    expect(end.exit).toBe(1);
  });

  it('remaps speed-ramp to cover ~80% distance in first 20% duration', () => {
    expect(remapSpeedRamp(0)).toBe(0);
    expect(remapSpeedRamp(0.2)).toBeCloseTo(0.8, 3);
    expect(remapSpeedRamp(1)).toBe(1);
  });

  it('computes accurate central-difference velocity & bounded airDrag/shake', () => {
    expect(velocityAt((f) => f * 4 + 3, 10)).toBeCloseTo(4, 5);
    expect(airDrag(0, 3)).toBe(0);
    expect(airDrag(100, 3)).toBeCloseTo(1 / 3, 3);
    expect(dampedShake(0, 8)).toEqual({x: 0, y: 0});
    expect(dampedShake(1, 8)).toEqual({x: 0, y: 0});
    expect(Math.abs(dampedShake(0.05, 6).x)).toBeLessThanOrEqual(6);
  });

  it('handles critical damped spring smoothly', () => {
    const v = evalSpring(0.5, 100, 20); // zeta = 1
    expect(v).toBeGreaterThan(0.9);
    expect(v).toBeLessThan(1.0);
  });
});

describe('openmotion-cards 100-term registry & expansion', () => {
  it('preserves all 100 core terms evenly across 10 categories, S/A/B tiers, and 20 batches', () => {
    const coreShots = registry.shots.filter((s) => Number(s.id.slice(1)) <= 100);
    expect(coreShots.length).toBe(100);
    const tiers = {S: 0, A: 0, B: 0};
    const cats = new Map<string, number>();
    const batches = new Map<number, number>();
    for (const s of coreShots) {
      tiers[s.tier as keyof typeof tiers]++;
      cats.set(s.category, (cats.get(s.category) ?? 0) + 1);
      batches.set(s.batch, (batches.get(s.batch) ?? 0) + 1);
    }
    expect(tiers).toEqual({S: 25, A: 45, B: 30});
    expect(cats.size).toBe(10);
    for (const count of cats.values()) expect(count).toBe(10);
    expect(batches.size).toBe(20);
    for (const count of batches.values()) expect(count).toBe(5);
  });

  it('validates M101+ expansion shots cleanly without duplicate IDs', () => {
    const ids = new Set<string>();
    for (const s of registry.shots) {
      expect(ids.has(s.id)).toBe(false);
      ids.add(s.id);
    }
    const expansionShots = registry.shots.filter((s) => Number(s.id.slice(1)) > 100);
    for (const s of expansionShots) {
      expect(s.batch).toBeGreaterThanOrEqual(21);
      if (s.status === 'shipped') {
        expect(s.qaScore).toBeGreaterThanOrEqual(85);
        expect(s.antiSlopChecked).toBe(true);
        expect(Boolean(s.sourcePath)).toBe(true);
      }
    }
  });

  it('ships 7 core flagship shots plus batch 21-23 openers (M101-M109) with qaScore >= 85', () => {
    const shipped = registry.shots.filter((s) => s.status === 'shipped');
    const shippedIds = new Set(shipped.map((s) => s.id));
    for (const id of [
      'M001',
      'M002',
      'M009',
      'M011',
      'M013',
      'M047',
      'M083',
      'M101',
      'M102',
      'M103',
      'M104',
      'M105',
      'M106',
      'M107',
      'M108',
      'M109',
    ]) {
      expect(shippedIds.has(id)).toBe(true);
    }
    for (const s of shipped) {
      expect(s.qaScore).toBeGreaterThanOrEqual(85);
      expect(s.antiSlopChecked).toBe(true);
    }
  });
});

describe('openmotion-cards rule-based 2/3/4/5 color system', () => {
  it('covers all 4 color tiers (2/3/4/5) with anti-compression dark grounds', () => {
    expect(PALETTE_NAMES.length).toBeGreaterThanOrEqual(12);
    expect(listPalettesByTier(2).length).toBeGreaterThanOrEqual(3);
    expect(listPalettesByTier(3).length).toBeGreaterThanOrEqual(4);
    expect(listPalettesByTier(4).length).toBeGreaterThanOrEqual(3);
    expect(listPalettesByTier(5).length).toBeGreaterThanOrEqual(2);
    for (const name of PALETTE_NAMES) {
      const p = PALETTES[name];
      for (const hex of p.bg) {
        expect(hex.toUpperCase()).not.toBe('#000000');
      }
      expect(p.series.length).toBeGreaterThanOrEqual(p.tierCount);
    }
  });

  it('routes copy & shot categories cleanly to 2/3/4/5-color palettes', () => {
    expect(
      recommendPalette({categoryDir: 'typography', copyText: '克制是高级感'}).tierCount,
    ).toBe(2);
    const spotlight = recommendPalette({
      categoryDir: 'lighting',
      copyText: '聚光锁定核心引擎唤醒',
    });
    expect(spotlight.tierCount).toBe(3);
    expect(spotlight.paletteName).toBe('amber-darkroom');
    expect(
      recommendPalette({categoryDir: 'product-demo', copyText: '改版前后对比 PK'}).tierCount,
    ).toBe(4);
    expect(
      recommendPalette({categoryDir: 'dataviz', copyText: '季度多维留存看板复盘'}).tierCount,
    ).toBe(5);
    expect(
      recommendPalette({explicitPalette: 'cobalt-poster'}).paletteName,
    ).toBe('cobalt-poster');
    expect(
      recommendPalette({categoryDir: 'openers', copyText: 'Starbucks Reserve 小批量对比 PK'}).paletteName,
    ).toBe('starbucks-reserve');
  });
});

describe('openmotion-cards commercial foundation (60fps / BrandKit / TextFit / filament)', () => {
  it('defaults to 60fps and converts canonical 30fps float frames accurately', () => {
    expect(TIMING.fps.default).toBe(60);
    expect(toF30(0, 60)).toBe(0);
    expect(toF30(60, 60)).toBe(30);
    expect(toF30(90, 60)).toBe(45);
    expect(toF30(45, 30)).toBe(45);
  });

  it('provides valid default and Starbucks Reserve BrandKits', () => {
    expect(DEFAULT_BRAND_KIT.brandName).toBe('OpenMotion-Cards');
    expect(DEFAULT_BRAND_KIT.logoVariant).toBe('aperture');
    expect(STARBUCKS_RESERVE_BRAND_KIT.logoVariant).toBe('reserve-star-r');
    expect(STARBUCKS_RESERVE_BRAND_KIT.producedByText).toContain('OpenMotion-Cards');
    expect(PALETTES[STARBUCKS_RESERVE_BRAND_KIT.paletteOverride!]).toBeDefined();
  });

  it('scales short, long, and mixed CN/EN copy safely within maxWidth', () => {
    const shortSize = fitDisplayFontSize({text: 'BREW', maxWidth: 1000, baseSize: 120});
    const longSize = fitDisplayFontSize({
      text: 'STARBUCKS RESERVE SMALL-LOT ATELIER',
      maxWidth: 900,
      baseSize: 120,
      minSize: 28,
    });
    const mixedSize = fitDisplayFontSize({
      text: '星巴克臻选 RESERVE 2026',
      maxWidth: 600,
      baseSize: 96,
      minSize: 24,
    });
    expect(shortSize).toBe(120);
    expect(longSize).toBeLessThan(60);
    expect(longSize).toBeGreaterThanOrEqual(28);
    expect(mixedSize).toBeLessThan(96);
    expect(mixedSize).toBeGreaterThanOrEqual(24);
  });

  it('builds deterministic filament segment plans for arbitrary words (FORM & BREW)', () => {
    const formPlan = buildFilamentWordPlan('FORM');
    const brewPlan = buildFilamentWordPlan('BREW');
    expect(formPlan.segments.length).toBe(16);
    expect(formPlan.order.length).toBe(16);
    expect(brewPlan.word).toBe('BREW');
    expect(brewPlan.segments.length).toBeGreaterThanOrEqual(16);
    expect(brewPlan.order.length).toBe(brewPlan.segments.length);
    // Last 3 payoff strokes must be valid unique indices
    const last3 = brewPlan.order.slice(-3);
    expect(new Set(last3).size).toBe(3);
  });
});
