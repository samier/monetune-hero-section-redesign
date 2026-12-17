/** GLSL for the liquid stage. Positions are CSS pixels with y pointing down. */

export const MAX_DROPS = 30
export const MAX_STONES = 17
export const MAX_SPLASHES = 8
/** Logo atlas grid. */
export const ATLAS = { columns: 5, rows: 4, cell: 256 }

export const FULLSCREEN = /* glsl */ `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }
`

/** Wave equation on a small grid. Red is the height now, green the height one step ago. */
export const RIPPLE_STEP = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D water; uniform vec2 grid; uniform float cell;
uniform vec4 splashes[${MAX_SPLASHES}]; uniform int splashCount;
out vec4 result;
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy), top = ivec2(grid) - 1;
  vec2 here = texelFetch(water, at, 0).xy;
  float around = texelFetch(water, clamp(at + ivec2(1, 0), ivec2(0), top), 0).x
    + texelFetch(water, clamp(at - ivec2(1, 0), ivec2(0), top), 0).x
    + texelFetch(water, clamp(at + ivec2(0, 1), ivec2(0), top), 0).x
    + texelFetch(water, clamp(at - ivec2(0, 1), ivec2(0), top), 0).x;
  float next = 2.0 * here.x - here.y + 0.42 * (around - 4.0 * here.x);
  next = mix(next, around * 0.25, 0.02) * 0.991;
  vec2 p = gl_FragCoord.xy * cell;
  for (int i = 0; i < splashCount; i++) {
    vec2 d = (p - splashes[i].xy) / splashes[i].z;
    next += splashes[i].w * exp(-dot(d, d));
  }
  result = vec4(clamp(next, -4.0, 4.0), here.x, 0.0, 1.0);
}
`

export const STAGE = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 size, grid; uniform float density, time;
uniform sampler2D water, markMap, ink, statement, logos;
uniform vec3 mark;       // centre x, y and size of the space it has
uniform vec4 shape;      // radius of the main drop, opacity of the logo on it
uniform vec4 drops[${MAX_DROPS}]; uniform int dropCount;
uniform vec4 stones[${MAX_STONES}];     // x, y, radius, how much ink has filled it
uniform vec2 stoneInfo[${MAX_STONES}];  // depth from -1 to 1, logo index
uniform int stoneCount;
uniform vec4 inkBox, statementBox;   // where each text sits: x, y, width, height
uniform vec4 inkState;   // headline opacity, reveal radius, statement opacity
uniform float dark;      // 1 for black liquid, 0 for white
out vec4 result;

// --accent-brand, exactly.
const vec3 RED = vec3(0.847, 0.102, 0.216);

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

/** Blends two fields. x is distance, yz its gradient, w the rounding radius. */
vec4 join(vec4 a, vec4 b, float k) {
  float h = clamp(0.5 + 0.5 * (b.x - a.x) / k, 0.0, 1.0);
  vec4 m = mix(b, a, h);
  m.x -= k * h * (1.0 - h);
  return m;
}

vec4 circle(vec2 p, vec2 c, float r) {
  vec2 d = p - c; float l = max(length(d), 0.001);
  return vec4(l - r, d / l, max(r, 1.0));
}

/** The red liquid: the main drop and every loose one, as a single surface. */
vec4 liquid(vec2 p) {
  vec4 field = vec4(1e4, 0.0, 1.0, 1.0);
  if (shape.x > 0.5) {
    vec2 d = p - mark.xy;
    float a = atan(d.y, d.x);
    float soft = 0.022 * sin(a * 2.0 + time * 0.5) + 0.014 * sin(a * 3.0 - time * 0.7) + 0.007 * sin(a * 5.0 + time * 0.9);
    field = circle(p, mark.xy, shape.x * (1.0 + soft));
  }
  for (int i = 0; i < dropCount; i++) {
    vec4 drop = drops[i];
    if (drop.z < 0.5) continue;
    field = join(field, circle(p, drop.xy, drop.z), drop.z * drop.w + 1.0);
  }
  field.yz /= max(length(field.yz), 0.001);
  return field;
}

/** Slow folds in the white surface. */
float folds(vec2 v) {
  v += 0.42 * vec2(sin(v.y * 1.5 + time * 0.16), cos(v.x * 1.2 - time * 0.13));
  v += 0.22 * vec2(sin(v.y * 3.0 - time * 0.11), sin(v.x * 2.6 + time * 0.14));
  return sin(v.x * 1.5 + v.y * 1.2 + time * 0.08) * 0.6 + sin(v.x * 2.7 - v.y * 2.2) * 0.22;
}

/** Glossy lacquer under a studio light. slope is the surface normal seen from above. */
vec3 lacquer(vec3 base, vec3 deep, vec2 slope, vec3 bounce) {
  float l = min(length(slope), 1.0);
  vec3 n = vec3(slope, sqrt(max(1.0 - l * l, 0.0)));
  vec3 c = mix(deep, base, smoothstep(-0.55, 0.75, dot(n, normalize(vec3(-0.45, -0.7, 0.55)))));
  // Light coming back up from the white surface.
  c += bounce * smoothstep(0.55, 1.0, l) * max(dot(slope, vec2(0.55, 0.83)), 0.0);
  // A window high on the left and a long strip light above it.
  vec2 w = rot(0.5) * (slope - vec2(-0.38, -0.5));
  float window = smoothstep(0.20, 0.15, abs(w.x)) * smoothstep(0.125, 0.085, abs(w.y));
  float strip = smoothstep(0.05, 0.0, abs(slope.y + 0.80 - slope.x * slope.x * 0.25)) * smoothstep(0.5, 0.2, abs(slope.x - 0.12));
  float kick = exp(-dot(slope - vec2(0.45, 0.55), slope - vec2(0.45, 0.55)) * 26.0);
  return c + vec3(window * 0.92 + strip * 0.5 + kick * 0.13);
}

void over(inout vec3 c, vec4 premultiplied, float alpha) {
  c = c * (1.0 - premultiplied.a * alpha) + premultiplied.rgb * alpha;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * density - gl_FragCoord.y) / density;
  vec2 uv = p / size, texel = 1.0 / grid;
  vec2 wave = vec2(
    texture(water, uv + vec2(texel.x, 0)).x - texture(water, uv - vec2(texel.x, 0)).x,
    texture(water, uv + vec2(0, texel.y)).x - texture(water, uv - vec2(0, texel.y)).x
  );

  // The white surface.
  float scale = min(size.x, size.y * 1.5);
  vec2 v = p / scale * 3.1;
  float f = folds(v), e = 0.03;
  vec2 fold = vec2(folds(v + vec2(e, 0)) - f, folds(v + vec2(0, e)) - f) / e;
  vec3 n = normalize(vec3(-fold * 0.34 - wave * 2.3, 1.0));
  float light = dot(n, normalize(vec3(-0.5, -0.62, 0.72)));
  vec3 c = mix(vec3(0.735, 0.745, 0.77), vec3(0.965, 0.968, 0.975), smoothstep(0.30, 0.95, light));
  c += pow(max(dot(n, normalize(vec3(-0.28, -0.36, 0.92))), 0.0), 60.0) * 0.07;
  float crest = max(dot(normalize(wave + 0.0001), vec2(0.6, 0.75)), 0.0);
  c += smoothstep(0.12, 0.7, length(wave)) * crest * 0.16;
  // Black liquid: nearly all reflection. Soft studio light on the folds, silver on every crest.
  vec3 oil = vec3(0.030, 0.030, 0.033) + vec3(0.185, 0.190, 0.210) * pow(smoothstep(0.35, 1.0, light), 2.0);
  // A second, weaker light from the right picks out the far side of each fold.
  oil += vec3(0.050, 0.052, 0.060) * smoothstep(0.17, 0.0, abs(dot(n.xy, vec2(0.80, -0.45)) - 0.16));
  oil += vec3(0.20, 0.21, 0.235) * pow(max(dot(n, normalize(vec3(-0.30, -0.40, 0.86))), 0.0), 90.0);
  oil += vec3(0.72, 0.74, 0.80) * smoothstep(0.01, 0.40, length(wave)) * crest * crest;
  c = mix(c, oil, dark);

  // The red liquid glows on the surface around it. This goes under the type, so red words keep their colour.
  vec2 wobble = p + wave * 12.0;
  float reach = mark.z * 0.05;
  vec4 red = liquid(wobble);
  c += mix(vec3(0.10, -0.015, -0.008), vec3(0.30, 0.018, 0.045), dark) * exp(-max(red.x, 0.0) / (reach * mix(1.4, 2.0, dark)));

  // Type printed on the surface, so ripples bend it.
  vec2 bent = p + wave * 34.0;
  float reveal = smoothstep(0.0, 90.0, inkState.y - length(p - mark.xy));
  over(c, texture(ink, (bent - inkBox.xy) / inkBox.zw), inkState.x * reveal);
  bool printed = inkState.z < 0.001;

  // Shadows of the red liquid, then the liquid.
  float caster = liquid(wobble - vec2(reach * 0.75, reach * 1.25)).x;
  float shadow = 1.0 - smoothstep(-reach * 0.8, reach * 1.7, caster);
  c *= mix(vec3(1.0), vec3(0.60, 0.50, 0.53), shadow * 0.62);
  c *= 1.0 - 0.30 * exp(-max(red.x, 0.0) / 7.0);
  float cover = smoothstep(0.75, -0.75, red.x * density);
  if (cover > 0.0) {
    // Small drops are round, the big one is flat on top so the logo keeps its true colour.
    float steep = pow(1.0 - clamp(-red.x / red.w, 0.0, 1.0), mix(1.0, 3.0, smoothstep(0.06, 0.35, red.w / mark.z)));
    vec2 slope = red.yz * steep - wave * 0.22;
    vec3 paint = lacquer(RED, vec3(0.40, 0.01, 0.07), slope, vec3(0.75, 0.16, 0.18));
    // The logo is the original artwork, in white, and never bends.
    vec2 q = (p - mark.xy) / (mark.z * 0.52) + 0.5;
    if (shape.y > 0.0 && all(greaterThan(q, vec2(0.0))) && all(lessThan(q, vec2(1.0))))
      paint = mix(paint, vec3(1.0), texture(markMap, q).a * shape.y);
    c = mix(c, paint, cover);
  }

  // Black stones orbit the statement: the far ones pass behind it, the near ones in front.
  for (int i = 0; i < stoneCount; i++) {
    vec4 stone = stones[i]; vec2 info = stoneInfo[i];
    if (!printed && info.x >= 0.0) { over(c, texture(statement, (bent - statementBox.xy) / statementBox.zw), inkState.z); printed = true; }
    float r = stone.z * stone.w;
    vec2 d = p - stone.xy;
    if (r < 0.5 || dot(d, d) > stone.z * stone.z * 5.0) continue;
    float near = info.x * 0.5 + 0.5;
    float under = length(d - stone.z * vec2(0.20, 0.34) * (0.5 + near)) - r;
    c *= 1.0 - (0.42 * stone.w) * (1.0 - smoothstep(-stone.z * 0.55, stone.z * 0.5, under));
    float l = length(d), alpha = smoothstep(0.75, -0.75, (l - r) * density);
    if (alpha <= 0.0) continue;
    // Flattened on top like a river stone, so logos stay readable.
    vec2 slope = d / max(l, 0.001) * pow(min(l / r, 1.0), 2.4);
    vec3 s = lacquer(mix(vec3(0.085, 0.086, 0.095), vec3(0.150, 0.152, 0.165), dark), mix(vec3(0.012), vec3(0.040), dark), slope, mix(vec3(0.34, 0.35, 0.38), vec3(0.62, 0.64, 0.70), dark));
    vec2 q = d / (stone.z * 1.42) + 0.5;
    if (all(greaterThan(q, vec2(0.0))) && all(lessThan(q, vec2(1.0)))) {
      vec2 cell = vec2(mod(info.y, ${ATLAS.columns}.0), floor(info.y / ${ATLAS.columns}.0));
      float lod = max(0.0, log2(${ATLAS.cell}.0 / (stone.z * 1.42 * density)) - 0.4);
      float logo = textureLod(logos, (cell + q) / vec2(${ATLAS.columns}.0, ${ATLAS.rows}.0), lod).a;
      s = mix(s, vec3(0.97), logo * smoothstep(0.75, 1.0, stone.w));
    }
    s = mix(s, mix(vec3(0.78, 0.79, 0.81), vec3(0.035), dark), (1.0 - near) * 0.34);
    c = mix(c, s, alpha);
  }
  if (!printed) over(c, texture(statement, (bent - statementBox.xy) / statementBox.zw), inkState.z);

  result = vec4(c + (hash(gl_FragCoord.xy + fract(time) * 37.0) - 0.5) * 0.012, 1.0);
}
`
