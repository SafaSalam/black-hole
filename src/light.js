// How one ray of light moves near a black hole, in plain JavaScript. The shader
// does the same sum for every pixel; this version is easy to read, draw and test.
//
// Distances are measured in "black hole radii": the edge of no return is r = 1.
// In these units the path of light around a black hole that isn't spinning obeys
//
//   acceleration = -1.5 * h² * position / r⁵
//
// where h = |position x velocity| never changes along the ray.

// Rays aimed to pass closer than this always fall in.
export const CAPTURE = Math.sqrt(27) / 2; // about 2.6

// Follows a ray until it falls in or leaves. `gravity` 0 is straight, 1 is real.
export function traceRay([x, y], [vx, vy], { gravity = 1, limit = 60, maxSteps = 20000 } = {}) {
  const speed = Math.hypot(vx, vy);
  vx /= speed; vy /= speed;
  const start = Math.atan2(vy, vx);
  const h2 = (x * vy - y * vx) ** 2;
  const pull = (px, py) => {
    const k = (-1.5 * gravity * h2) / Math.hypot(px, py) ** 5;
    return [k * px, k * py];
  };
  const path = [[x, y]];
  let turned = 0, heading = start;
  for (let i = 0; i < maxSteps; i++) {
    const r = Math.hypot(x, y);
    if (r < 1) return { path, fellIn: true, turned };
    if (r > limit && x * vx + y * vy > 0) break;
    // Small steps close in, where the path curves most. Big steps far away.
    const dt = Math.min(0.5, Math.max(0.005, 0.03 * (r - 0.75)));
    const [ax, ay] = pull(x, y);
    const mx = vx + (ax * dt) / 2, my = vy + (ay * dt) / 2;
    x += mx * dt; y += my * dt;
    const [bx, by] = pull(x, y);
    vx = mx + (bx * dt) / 2; vy = my + (by * dt) / 2;
    const now = Math.atan2(vy, vx);
    turned += Math.atan2(Math.sin(now - heading), Math.cos(now - heading));
    heading = now;
    path.push([x, y]);
  }
  return { path, fellIn: false, turned };
}
