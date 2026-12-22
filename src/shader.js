// This runs on the graphics card, once for every pixel of every frame.
// It follows light backwards: out of your eye, through the pixel, into space.
export const TRACE = `#version 300 es
precision highp float;
out vec4 result;
uniform vec2 size;
uniform float time, gravity, discAmount;
uniform float camDistance, camAngle, camHeight, tilt, zoom;
uniform float photoSize, photoDistance;
uniform vec2 photoAt;
uniform sampler2D photo;

const float DISC_IN = 2.7, DISC_OUT = 7.0;

// ---- Noise, used for the gas and the stars ----

float random(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(random(i), random(i + vec3(1, 0, 0)), f.x),
        mix(random(i + vec3(0, 1, 0)), random(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(random(i + vec3(0, 0, 1)), random(i + vec3(1, 0, 1)), f.x),
        mix(random(i + vec3(0, 1, 1)), random(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

float clouds(vec3 p) {
  float sum = 0.0, amount = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += amount * noise(p);
    p = p * 2.03 + 7.1;
    amount *= 0.5;
  }
  return sum;
}

// The colour of something glowing, from its temperature in thousands of kelvin.
vec3 heat(float t) {
  t = max(t, 0.6);
  vec3 c = vec3(1.0, clamp(0.39 * log(t * 10.0) - 0.63, 0.0, 1.0),
    t < 1.9 ? 0.0 : clamp(0.543 * log(max(t * 10.0 - 10.0, 1.0)) - 1.196, 0.0, 1.0));
  if (t > 6.6) c.r = clamp(1.293 * pow(t * 10.0 - 60.0, -0.1332), 0.0, 1.0);
  return c * c;
}

// ---- What a ray can hit ----

vec3 sky(vec3 dir) {
  vec3 light = vec3(0);
  for (int layer = 0; layer < 2; layer++) {
    vec3 p = dir * (layer == 0 ? 90.0 : 210.0), cell = floor(p);
    float r = random(cell + float(layer) * 17.0);
    if (r > 0.985) {
      vec3 wobble = vec3(random(cell + 3.0), random(cell + 5.0), random(cell + 9.0)) - 0.5;
      vec3 d = fract(p) - 0.5 - wobble * 0.5;
      light += heat(3.0 + 9.0 * random(cell + 1.0)) * exp(-dot(d, d) * (layer == 0 ? 55.0 : 30.0))
        * (r - 0.985) * (layer == 0 ? 150.0 : 60.0);
    }
  }
  float band = exp(-pow(dot(dir, normalize(vec3(0.35, 0.8, 0.3))) * 2.6, 2.0));
  float n = clouds(dir * 3.2 + 4.0), m = clouds(dir * 8.0);
  return light + band * n * n * (vec3(0.14, 0.10, 0.23) + vec3(0.35, 0.14, 0.11) * m * m);
}

// The ring of hot gas. Returns colour and how solid it is.
vec4 disc(vec3 p, vec3 rayDir) {
  float r = length(p.xz);
  if (r < DISC_IN || r > DISC_OUT) return vec4(0);
  float angle = atan(p.z, p.x), spin = 1.556 * pow(r, -1.5), gas = 0.0;
  // The inside orbits faster, which would wind the pattern up for ever. So fade
  // between two copies and reset each one while it is invisible.
  for (int k = 0; k < 2; k++) {
    float phase = fract(time / 9.0 + float(k) * 0.5);
    float a = angle - spin * (phase - 0.5) * 9.0;
    float wide = clouds(vec3(cos(a) * 2.4, sin(a) * 2.4, r * 3.6 + float(k) * 9.0));
    float fine = clouds(vec3(cos(a) * 6.0, sin(a) * 6.0, r * 13.0));
    gas += (1.0 - abs(2.0 * phase - 1.0)) * (wide * 0.75 + fine * 0.55);
  }
  gas = smoothstep(0.36, 0.9, gas);
  float edge = smoothstep(DISC_IN, 3.3, r) * (1.0 - smoothstep(DISC_OUT * 0.55, DISC_OUT, r));

  // Gas coming towards you looks brighter and whiter, gas moving away dimmer
  // and redder. Climbing out of the gravity dims everything a little more.
  vec3 travel = normalize(vec3(-p.z, 0, p.x));
  float speed = sqrt(0.5 / (r - 1.0)), stretch = 1.0 / sqrt(1.0 - speed * speed);
  float shift = sqrt(1.0 - 1.0 / r) / (stretch * (1.0 + dot(travel, normalize(rayDir)) * speed));
  shift = mix(1.0, shift, gravity);
  float brightness = 2.3 * pow(shift, 2.6) * pow(3.0 / r, 1.7);
  vec3 color = heat(5.0 * pow(3.0 / r, 0.75) * shift) * brightness * (0.12 + 1.7 * gas * gas);
  return vec4(color, clamp(edge * (0.22 + gas), 0.0, 1.0));
}

void main() {
  vec2 u = (gl_FragCoord.xy * 2.0 - size) / min(size.x, size.y * 0.8);
  u = mat2(cos(tilt), -sin(tilt), sin(tilt), cos(tilt)) * u;

  vec3 eye = camDistance * vec3(sin(camAngle) * cos(camHeight), sin(camHeight), cos(camAngle) * cos(camHeight));
  vec3 forward = normalize(-eye), right = normalize(cross(forward, vec3(0, 1, 0))), up = cross(right, forward);

  vec3 p = eye, v = normalize(forward + zoom * (u.x * right + u.y * up));
  vec3 h = cross(p, v);
  float pull = -1.5 * gravity * dot(h, h); // see light.js for where this comes from
  p += v * random(vec3(gl_FragCoord.xy, 1.0)) * 0.2;

  vec3 color = vec3(0);
  float clear = 1.0; // how much light can still get through to your eye
  bool fellIn = false;

  for (int i = 0; i < 320; i++) {
    float r = length(p);
    if (r < 1.0) { fellIn = true; break; }
    if (r > 45.0 && dot(p, v) > 0.0) break;

    // Move a little, bending the direction as we go.
    float dt = clamp(0.09 * (r - 0.75), 0.025, 1.4);
    vec3 halfway = v + pull * p / pow(r, 5.0) * dt * 0.5;
    vec3 next = p + halfway * dt;
    vec3 nextV = halfway + pull * next / pow(length(next), 5.0) * dt * 0.5;

    // Did that step cross the gas disc?
    if (p.y * next.y < 0.0) {
      vec4 gas = disc(mix(p, next, p.y / (p.y - next.y)), v);
      gas.a *= discAmount;
      color += clear * gas.rgb * gas.a;
      clear *= 1.0 - gas.a * 0.85;
    }

    // Did it cross the photo floating behind the hole?
    float before = dot(p, forward) - photoDistance, after = dot(next, forward) - photoDistance;
    if (before < 0.0 && after >= 0.0) {
      vec3 at = mix(p, next, before / (before - after));
      vec2 q = (vec2(dot(at, right), dot(at, up)) - photoAt) / photoSize;
      float edge = length(q);
      if (edge < 1.0) {
        vec3 texel = pow(texture(photo, vec2(q.x, -q.y) * 0.5 + 0.5).rgb, vec3(2.3));
        float solid = 1.0 - smoothstep(0.97, 1.0, edge);
        color += clear * texel * 0.62 * solid;
        clear *= 1.0 - solid;
      }
    }

    p = next;
    v = nextV;
    if (clear < 0.01) break;
  }
  if (!fellIn) color += clear * sky(normalize(v));
  result = vec4(color, 1.0);
}`;

// Second pass: add a glow around bright things and fit the light to a screen.
export const FINISH = `#version 300 es
precision highp float;
out vec4 result;
uniform sampler2D scene;
uniform vec2 size;

vec3 blurred(vec2 at, float level) {
  vec3 sum = vec3(0);
  float total = 0.0;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    float weight = exp(-float(x * x + y * y) * 0.45);
    sum += weight * textureLod(scene, at + vec2(x, y) * exp2(level) / size * 0.8, level).rgb;
    total += weight;
  }
  return sum / total;
}

void main() {
  vec2 at = gl_FragCoord.xy / size;
  vec3 c = texelFetch(scene, ivec2(gl_FragCoord.xy), 0).rgb;
  float level = max(0.0, log2(min(size.x, size.y) / 360.0));
  c += blurred(at, 1.0 + level) * 0.10 + blurred(at, 2.0 + level) * 0.09 + blurred(at, 3.0 + level) * 0.08
    + blurred(at, 4.0 + level) * 0.07 + blurred(at, 5.0 + level) * vec3(0.05, 0.04, 0.035);
  c *= 0.9;
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  c *= 1.0 - 0.45 * dot(at - 0.5, at - 0.5);
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5) - 0.5) / 160.0;
  result = vec4(c, 1.0);
}`;
