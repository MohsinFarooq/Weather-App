// GLSL for the sky. Positions are in CSS pixels with y pointing down unless a name says otherwise.

const HEAD = `#version 300 es
precision highp float;
`;

export const SCREEN_VERT = `${HEAD}
out vec2 vUv;
void main() {
  vUv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(vUv * 2. - 1., 0., 1.);
}`;

const NOISE = `
uniform sampler2D uNoise;
// 3D noise from one 2D fetch: the green channel holds the next slice up.
float noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3. - 2. * f);
  vec2 t = textureLod(uNoise, (i.xy + vec2(37., 239.) * i.z + f.xy + .5) / 256., 0.).rg;
  return mix(t.r, t.g, f.z);
}
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
`;

// Marches a slab of cloud overhead. Drawn small and scaled up: clouds are soft anyway.
export const CLOUD_FRAG = `${HEAD}
in vec2 vUv;
out vec4 color;
${NOISE}
uniform vec2 uRes;
uniform float uHorizon;
uniform vec3 uDrift;
uniform float uCover;
uniform vec2 uDisc;
uniform vec3 uLit;
uniform vec3 uShade;
uniform vec3 uHaze;
uniform vec3 uPointer; // x, y, strength
uniform vec2 uFlash;   // x, strength
uniform float uPan;

const float BASE = 1.5;
const float THICK = 1.5;

vec3 ray(vec2 px) {
  float up = (uHorizon - px.y) / uHorizon;
  return normalize(vec3((px.x - uRes.x * .5) / uHorizon * .95 + uPan, up * 1.05 + .1, 1.));
}

float density(vec3 p, float cut) {
  float h = (p.y - BASE) / THICK;
  vec3 q = p * .85 + uDrift;
  float n = .5 * noise(q) + .27 * noise(q * 2.13 + 7.) + .15 * noise(q * 4.4) + .08 * noise(q * 9.1);
  n = (n - .5) * 1.55 + .5;
  // Rounded tops, flatter bases.
  float shape = smoothstep(0., .12, h) * smoothstep(1., .25, h + (n - .5) * .35);
  return max(0., n - cut) * shape;
}

void main() {
  vec2 px = vec2(vUv.x, 1. - vUv.y) * uRes;
  if (px.y > uHorizon + 4. || uCover < .015) { color = vec4(0.); return; }

  vec3 rd = ray(px);
  vec3 sun = ray(uDisc);
  sun = normalize(vec3(sun.x, max(sun.y, .3), sun.z));

  // The cursor parts the cloud.
  float d = length(px - uPointer.xy) / 130.;
  float cut = mix(.88, .2, pow(uCover, .6)) + uPointer.z * .3 * exp(-d * d);

  float from = BASE / rd.y;
  float len = min((BASE + THICK) / rd.y - from, 7.);
  const int STEPS = 22;
  float stride = len / float(STEPS);
  float t = from + stride * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  float through = 1.;
  vec3 sum = vec3(0.);
  float glow = pow(max(dot(rd, normalize(ray(uDisc))), 0.), 24.);
  float bolt = uFlash.y * exp(-pow((px.x - uFlash.x) / (uRes.y * .55), 2.));

  for (int i = 0; i < STEPS; i++) {
    vec3 p = rd * t;
    float here = density(p, cut);
    if (here > .002) {
      float toward = density(p + sun * .32, cut) + density(p + sun * .75, cut) * .6;
      float light = exp(-toward * 5.2);
      float h = (p.y - BASE) / THICK;
      vec3 c = mix(uShade * mix(.62, 1.2, h), uLit, light * mix(.55, 1., h));
      c += uLit * glow * light * .7 * (1. - uCover * .7);
      c += vec3(.62, .72, .95) * bolt * (.5 + h);
      c = mix(c, uHaze, 1. - exp(-max(0., t - 4.) * .06));
      float a = 1. - exp(-here * stride * 11.);
      sum += through * a * c;
      through *= 1. - a;
      if (through < .03) break;
    }
    t += stride;
  }
  color = vec4(sum, 1. - through);
}`;

export const SKY_FRAG = `${HEAD}
in vec2 vUv;
out vec4 color;
${NOISE}
uniform sampler2D uClouds;
uniform vec2 uRes;
uniform float uTime;
uniform float uHorizon;
uniform vec3 uTop;
uniform vec3 uLow;
uniform vec3 uHaze;
uniform vec3 uGround;
uniform vec4 uDisc;   // x, y, radius, visibility
uniform vec3 uSunColor;
uniform float uDay;   // 1 sun, 0 moon
uniform vec2 uPhase;  // moonlight direction
uniform float uStars;
uniform float uCover;
uniform float uFog;
uniform float uFogDrift;
uniform float uSnow;
uniform vec3 uPointer;
uniform vec2 uFlash;
uniform float uPan;
uniform vec4 uText;   // left, top, right, bottom

float fbm(vec3 p) {
  return .55 * noise(p) + .28 * noise(p * 2.1) + .17 * noise(p * 4.3);
}

float ridge(float x, float seed, float scale) {
  return noise(vec3(x * scale, seed, 0.)) * .62 + noise(vec3(x * scale * 2.7, seed + 9., 0.)) * .27
    + noise(vec3(x * scale * 9., seed + 4., 0.)) * .11;
}

vec3 stars(vec2 px) {
  vec3 sum = vec3(0.);
  for (float k = 0.; k < 2.; k++) {
    float cell = mix(34., 19., k);
    vec2 g = floor(px / cell);
    vec2 at = vec2(hash(g + k * 31.), hash(g + 71. + k * 13.));
    float size = hash(g + 17. + k * 7.);
    if (size > .55) {
      float r = length((fract(px / cell) - .15 - at * .7) * cell);
      float twinkle = .7 + .3 * sin(uTime * (1. + at.x * 2.) + at.y * 40.);
      sum += exp(-r * r * mix(2.6, .9, pow(size, 9.))) * (size - .5) * 2. * twinkle * mix(1., .5, k);
    }
  }
  return sum * vec3(.86, .92, 1.);
}

void main() {
  vec2 px = vec2(vUv.x, 1. - vUv.y) * uRes;
  float up = clamp((uHorizon - px.y) / uHorizon, 0., 1.);
  vec3 sky = mix(uLow, uTop, pow(up, .62));

  vec2 toDisc = px - uDisc.xy;
  float dist = length(toDisc) / uDisc.z;
  vec4 cloud = texture(uClouds, vUv);
  float clear = 1. - cloud.a;

  if (uStars > .01) {
    float band = fbm(vec3(px * .004 + vec2(px.y * .003, 0.), 3.));
    sky += (stars(px) + vec3(.05, .06, .09) * smoothstep(.45, .8, band)) * uStars * smoothstep(0., .35, up) * step(1.02, dist);
  }

  float glow = uDisc.w * mix(1., .28, uCover);
  if (uDay > .5) {
    sky += uSunColor * (exp(-dist * .9) * .55 + exp(-dist * .23) * .3) * glow;
    sky = mix(sky, uSunColor * 1.25, smoothstep(1.02, .94, dist) * uDisc.w);
  } else {
    sky += vec3(.5, .6, .75) * exp(-dist * .55) * .28 * glow;
    if (dist < 1.03) {
      vec2 q = toDisc / uDisc.z;
      vec3 n = vec3(q, sqrt(max(0., 1. - dot(q, q))));
      float lit = smoothstep(-.06, .22, n.x * uPhase.x + n.z * uPhase.y);
      float seas = smoothstep(.42, .66, fbm(vec3(q * 1.7 + 5., 1.)));
      vec3 moon = mix(uTop * 1.3 + .02, vec3(.9, .91, .88) * (1. - seas * .27), lit);
      sky = mix(sky, moon, smoothstep(1.03, .96, dist) * uDisc.w);
    }
  }

  // Cloud is lit from behind where the sun is, so an overcast sky still shows where it stands.
  sky = sky * clear + cloud.rgb;
  sky += uSunColor * exp(-dist * .42) * cloud.a * .2 * uDisc.w * uDay;
  sky += vec3(.55, .65, .9) * uFlash.y * .16;

  // Two ridgelines carry the sky down into the page.
  float tall = min(uRes.y * .26, 150.);
  float x = px.x + 400.;
  float far = uRes.y - tall * (.58 + ridge(x + uPan * 60., 2., .0042) * .75);
  float near = uRes.y - tall * (.14 + ridge(x + uPan * 130., 6., .0068) * .72);
  float light = dot(uLow, vec3(.33));
  vec3 farColor = mix(uHaze * .55, uGround, .25) + uSnow * light * vec3(.62, .67, .74) * smoothstep(46., 0., px.y - far);
  vec3 nearColor = mix(uGround, uHaze * .3, .45) + uSnow * light * vec3(.5, .55, .62) * smoothstep(60., 0., px.y - near);
  sky = mix(sky, farColor, smoothstep(-.7, .7, px.y - far));
  sky = mix(sky, nearColor, smoothstep(-.7, .7, px.y - near));

  if (uFog > .01) {
    vec2 p = vec2(px.x + uPan * 90., px.y * 2.6) * .0032;
    float bank = fbm(vec3(p.x - uFogDrift, p.y, uTime * .035));
    float bank2 = fbm(vec3(p.x * .6 - uFogDrift * 1.9 + 11., p.y * .8, uTime * .025 + 5.));
    float depth = mix(.42, 1., smoothstep(0., uHorizon * 1.05, px.y));
    float amount = clamp(smoothstep(.3, .68, bank) * .55 + smoothstep(.32, .7, bank2) * .5 + .22, 0., 1.) * depth;
    float d = length(px - uPointer.xy) / 150.;
    amount *= 1. - clamp(uPointer.z, 0., 1.) * .85 * exp(-d * d);
    sky = mix(sky, uHaze * 1.12, clamp(amount * uFog, 0., .96));
  }

  // Shade behind the reading keeps white type readable on any sky.
  vec2 half_ = max((uText.zw - uText.xy) * .5, vec2(1.));
  vec2 off = max(abs(px - (uText.xy + uText.zw) * .5) - half_, 0.);
  float bright = uDisc.w * exp(-max(0., dist - 1.) * .9); // but never dull the sun or moon
  sky *= 1. - .46 * exp(-dot(off, off) / 34000.) * (1. - bright);
  sky *= 1. - .3 * smoothstep(110., 0., px.y);

  sky = mix(sky, uGround, smoothstep(uRes.y - tall * .55, uRes.y - 2., px.y));
  sky += (hash(gl_FragCoord.xy) - .5) / 200.; // hides banding in the gradients
  color = vec4(sky, 1.);
}`;

// Rain, snow and wind streaks. Every particle is worked out from its seed, so nothing is uploaded.
export const FALL_VERT = `${HEAD}
layout(location = 0) in vec4 aSeed;
uniform vec2 uRes;
uniform vec2 uFallen; // distance travelled so far
uniform vec2 uSlant;
uniform float uTime;
uniform float uKind;  // 0 rain, 1 snow, 2 wind
uniform float uAmount;
uniform float uFine;
uniform vec3 uPointer;
out vec2 vP;
out float vAlpha;
out float vSoft;

void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  float depth = pow(aSeed.z, 1.6); // 0 far, 1 close
  vec2 room = uRes + 160.;
  float speed = uKind > .5 && uKind < 1.5 ? mix(.45, 1.5, depth) : mix(.62, 1.35, depth);
  vec2 at = mod(aSeed.xy * room + uFallen * speed, room) - 80.;
  vec2 dir = normalize(uSlant);
  float len;
  float wide;
  vAlpha = 1.;
  vSoft = 0.;

  if (uKind < .5) {
    // Hold the cursor over the rain and it shelters what is below.
    float under = at.y - uPointer.y;
    float side = (at.x - uPointer.x) - under * dir.x / dir.y;
    float roof = smoothstep(-40., 30., under) * uPointer.z;
    float cover = smoothstep(74., 40., abs(side)) * roof;
    vAlpha = mix(.17, .58, depth) * (1. - cover);
    at.x += sign(side) * smoothstep(100., 50., abs(side)) * smoothstep(60., 0., abs(under)) * uPointer.z * 22.;
    len = mix(15., 62., depth) * mix(1., .42, uFine);
    wide = mix(.8, 1.9, depth) * mix(1., .75, uFine);
  } else if (uKind < 1.5) {
    at.x += sin(uTime * mix(.5, 1.3, aSeed.w) + aSeed.w * 40.) * mix(6., 26., depth);
    vec2 away = at - uPointer.xy;
    float push = exp(-dot(away, away) / 11000.) * uPointer.z;
    at += normalize(away + .01) * push * 62. + vec2(-away.y, away.x) * push * .5;
    wide = len = mix(2.4, 7., depth) + step(.965, aSeed.z) * 11.;
    vSoft = smoothstep(.8, 1., aSeed.z);
    vAlpha = mix(.5, .95, depth) * mix(1., .4, step(.965, aSeed.z));
    dir = vec2(0., 1.);
  } else {
    at.y += sin(at.x * .008 + aSeed.w * 9.) * 16.;
    dir = normalize(vec2(uSlant.x, cos(at.x * .008 + aSeed.w * 9.) * .12 * abs(uSlant.x)));
    len = mix(90., 260., aSeed.w);
    wide = 1.1;
    vAlpha = .2 * depth + .05;
  }

  vAlpha *= step(aSeed.w * .999, uAmount) * smoothstep(uRes.y, uRes.y - 90., at.y);
  vP = corner * 2. - 1.;
  vec2 across = vec2(-dir.y, dir.x);
  vec2 px = at + dir * (corner.y - 1.) * len + across * vP.x * wide * (uKind > .5 && uKind < 1.5 ? .5 : 1.);
  gl_Position = vec4(px.x / uRes.x * 2. - 1., 1. - px.y / uRes.y * 2., 0., 1.);
}`;

export const FALL_FRAG = `${HEAD}
in vec2 vP;
in float vAlpha;
in float vSoft;
uniform float uKind;
uniform vec3 uTint;
out vec4 color;
void main() {
  float a;
  if (uKind > .5 && uKind < 1.5) a = smoothstep(1., mix(.45, 0., vSoft), length(vP));
  else if (uKind < .5) a = (1. - vP.x * vP.x) * smoothstep(-1., .7, vP.y);
  else a = (1. - vP.x * vP.x) * (1. - vP.y * vP.y);
  color = vec4(uTint, a * vAlpha);
}`;

// Water on the glass: each drop is a lens that shows the sky behind it upside down.
export const DROP_VERT = `${HEAD}
layout(location = 0) in vec4 aDrop; // x, y, radius, stretch
uniform vec2 uRes;
out vec2 vP;
flat out vec4 vDrop;
void main() {
  vP = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  vDrop = aDrop;
  vec2 px = aDrop.xy + vP * aDrop.z * vec2(1., 1. + aDrop.w);
  gl_Position = vec4(px.x / uRes.x * 2. - 1., 1. - px.y / uRes.y * 2., 0., 1.);
}`;

export const DROP_FRAG = `${HEAD}
in vec2 vP;
flat in vec4 vDrop;
uniform sampler2D uScene;
uniform vec2 uRes;
out vec4 color;
void main() {
  vec2 p = vP;
  p.x *= 1. + max(0., -p.y) * vDrop.w * .55; // a running drop tapers behind
  float d = dot(p, p);
  if (d > 1.) discard;
  vec2 px = clamp(vDrop.xy - p * (24. + vDrop.z * 7.) * (.4 + d), vec2(2.), uRes - 2.);
  vec3 c = texture(uScene, vec2(px.x, uRes.y - px.y) / uRes).rgb * 1.55 + .035;
  c *= mix(1., .42, smoothstep(.3, 1., d) * (.6 - p.y * .4));
  c += .55 * smoothstep(.34, .05, length(p - vec2(-.34, -.42)));
  c += .1 * smoothstep(.3, .9, p.y) * smoothstep(1., .6, d);
  float bottom = smoothstep(uRes.y - 10., uRes.y - 90., vDrop.y);
  color = vec4(c, smoothstep(1., .72, d) * bottom);
}`;

export const BOLT_VERT = `${HEAD}
layout(location = 0) in vec4 aPoint; // x, y, across, strength
uniform vec2 uRes;
out vec2 vP;
void main() {
  vP = aPoint.zw;
  gl_Position = vec4(aPoint.x / uRes.x * 2. - 1., 1. - aPoint.y / uRes.y * 2., 0., 1.);
}`;

export const BOLT_FRAG = `${HEAD}
in vec2 vP;
uniform float uPower;
out vec4 color;
void main() {
  float r = abs(vP.x);
  float core = smoothstep(.16, .05, r);
  float halo = pow(1. - r, 3.) * .4;
  color = vec4(mix(vec3(.6, .72, 1.), vec3(1.), core), (core + halo) * vP.y * uPower);
}`;

export const COPY_FRAG = `${HEAD}
in vec2 vUv;
uniform sampler2D uScene;
out vec4 color;
void main() { color = vec4(texture(uScene, vUv).rgb, 1.); }`;
