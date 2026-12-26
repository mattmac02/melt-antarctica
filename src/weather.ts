// One living weather system for Melt Antarctica (R6): a deterministic gust
// model shared by the scene (snow, flags, steam, smoke, cords, aurora) and
// the audio engine (wind loop gain/pitch, flag flap, calving), so what you
// see and what you hear rise and fall together. Calm lulls, rolling gusts,
// and occasional brief whiteout flurries that never hurt readability.

export interface Weather {
  /** 0 = dead calm, 1 = full gust / flurry peak */
  gust: number;
  /** wind direction in radians (world XZ), slowly veering */
  dir: number;
  /** 0..1 whiteout flurry intensity (subset of gust peaks) */
  flurry: number;
}

function hash(n: number): number {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  x = x - Math.floor(x);
  return x;
}
function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Gust envelope: layered slow swells + scheduled gust/flurry events. */
export function weatherAt(t: number): Weather {
  // rolling swell: two incommensurate sines, mostly gentle
  const swell = 0.32 + 0.2 * Math.sin(t * 0.11) + 0.14 * Math.sin(t * 0.047 + 1.7);
  // scheduled events in 26 s buckets: some buckets gust, rare ones flurry
  const bucket = Math.floor(t / 26);
  const phase = (t - bucket * 26) / 26;
  const roll = hash(bucket);
  let event = 0;
  let flurry = 0;
  if (roll > 0.42) {
    const strength = roll > 0.86 ? 1 : 0.55 + roll * 0.4;
    const centre = 0.3 + hash(bucket + 100) * 0.4;
    const width = roll > 0.86 ? 0.34 : 0.22;
    const env = smoothstep(centre - width, centre, phase) * (1 - smoothstep(centre, centre + width, phase));
    event = env * strength;
    if (roll > 0.86) flurry = env;
  }
  // fine flutter on top so flags/cords never move metronomically
  const flutter = 0.05 * Math.sin(t * 2.3) + 0.035 * Math.sin(t * 5.1 + 0.8);
  const gust = Math.min(1, Math.max(0.04, swell * 0.72 + event * 0.85 + flutter));
  const dir = 0.5 + Math.sin(t * 0.021) * 0.45 + Math.sin(t * 0.006 + 2) * 0.3;
  return { gust, dir, flurry };
}
