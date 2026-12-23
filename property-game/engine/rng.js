export function u32(seed, count) {
  let t = (seed + Math.imul(count + 1, 0x6d2b79f5)) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return (t ^ (t >>> 14)) >>> 0;
}
export const die = (seed, count) => 1 + (u32(seed, count) % 6);
