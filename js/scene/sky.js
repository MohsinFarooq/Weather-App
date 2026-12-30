// The sky behind the reading, drawn with WebGL from the forecast: cloud cover, wind, rain, snow, fog,
// lightning, and the sun or moon where it really is. The cursor touches whatever is up there.

import {
  SCREEN_VERT, CLOUD_FRAG, SKY_FRAG, FALL_VERT, FALL_FRAG, DROP_VERT, DROP_FRAG, BOLT_VERT, BOLT_FRAG, COPY_FRAG,
} from "./shaders.js";
import { createGlass } from "./glass.js";

const PARTICLES = 900;
const CLOUD_PIXELS = 190000;
const GROUND = [0.051, 0.059, 0.067]; // --ground
const FOGGY = new Set(["Mist", "Fog", "Haze", "Smoke", "Dust", "Sand", "Ash", "Squall"]);

const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, f) => a + (b - a) * f;
const mix = (a, b, f) => a.map((v, i) => lerp(v, b[i], f));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// [overhead, horizon]
const SKIES = {
  day: [[0.035, 0.165, 0.34], [0.27, 0.49, 0.65]],
  dusk: [[0.085, 0.12, 0.27], [0.8, 0.41, 0.27]],
  night: [[0.012, 0.026, 0.066], [0.075, 0.13, 0.215]],
  overcast: [[0.17, 0.2, 0.235], [0.36, 0.4, 0.44]],
  storm: [[0.07, 0.092, 0.125], [0.235, 0.29, 0.335]],
  snow: [[0.24, 0.28, 0.335], [0.52, 0.57, 0.625]],
  fog: [[0.25, 0.27, 0.285], [0.47, 0.49, 0.5]],
};

/** Before there is a forecast, show the sky for this time of day. */
function idleWeather() {
  const now = new Date();
  const hour = now.getHours() + now.getMinutes() / 60;
  const isDay = hour >= 6 && hour < 18;
  const progress = isDay ? (hour - 6) / 12 : ((hour + 6) % 24) / 12;
  return {
    dt: now / 1000, windSpeedMs: 4, windDeg: 260, clouds: 42, precipitation: 0, conditionMain: "Clouds",
    isDay, sky: { isDay, progress },
  };
}

/** Fraction of the moon's cycle, 0 = new, 0.5 = full. */
function moonPhase(dtSeconds) {
  const cycles = (dtSeconds - 947182440) / (29.530588 * 86400);
  return cycles - Math.floor(cycles);
}

function buildRenderer(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;

  function program(vert, frag) {
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
        throw new Error(gl.getShaderInfoLog(shader));
      }
      gl.attachShader(p, shader);
    }
    gl.linkProgram(p);
    const at = {};
    const total = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < total; i++) {
      const { name } = gl.getActiveUniform(p, i);
      at[name] = gl.getUniformLocation(p, name);
    }
    return {
      use(values) {
        gl.useProgram(p);
        for (const [name, value] of Object.entries(values)) {
          if (at[name] === undefined) continue;
          if (typeof value === "number") gl.uniform1f(at[name], value);
          else gl[`uniform${value.length}fv`](at[name], value);
        }
        // Texture units are fixed: 0 noise, 1 clouds, 2 finished scene.
        if (at.uNoise) gl.uniform1i(at.uNoise, 0);
        if (at.uClouds) gl.uniform1i(at.uClouds, 1);
        if (at.uScene) gl.uniform1i(at.uScene, 2);
      },
    };
  }

  function texture(unit, wrap) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return t;
  }

  // Noise: green is red shifted by the slice offset used in the shader.
  const N = 256;
  const base = Uint8Array.from({ length: N * N }, () => Math.random() * 256);
  const pixels = new Uint8Array(N * N * 2);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      pixels[(y * N + x) * 2] = base[y * N + x];
      pixels[(y * N + x) * 2 + 1] = base[((y + 239) % N) * N + ((x + 37) % N)];
    }
  }
  texture(0, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, N, N, 0, gl.RG, gl.UNSIGNED_BYTE, pixels);

  function target(unit) {
    const t = texture(unit, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer();
    const size = [1, 1];
    return {
      size,
      resize(w, h) {
        size[0] = w;
        size[1] = h;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      },
      bind() {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.viewport(0, 0, size[0], size[1]);
      },
    };
  }

  function buffer(data, usage, instanced) {
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    if (instanced) gl.vertexAttribDivisor(0, 1);
    return {
      bind(update) {
        gl.bindVertexArray(vao);
        if (!update) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        gl.bufferData(gl.ARRAY_BUFFER, update, gl.DYNAMIC_DRAW);
      },
    };
  }

  const programs = {
    clouds: program(SCREEN_VERT, CLOUD_FRAG),
    sky: program(SCREEN_VERT, SKY_FRAG),
    fall: program(FALL_VERT, FALL_FRAG),
    drops: program(DROP_VERT, DROP_FRAG),
    bolt: program(BOLT_VERT, BOLT_FRAG),
    copy: program(SCREEN_VERT, COPY_FRAG),
  };
  const empty = gl.createVertexArray();
  const seeds = buffer(Float32Array.from({ length: PARTICLES * 4 }, Math.random), gl.STATIC_DRAW, true);
  const dropBuffer = buffer(new Float32Array(4), gl.DYNAMIC_DRAW, true);
  const boltBuffer = buffer(new Float32Array(4), gl.DYNAMIC_DRAW, false);
  const clouds = target(1);
  const scene = target(2);

  const fullScreen = () => {
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  return {
    resize(width, height, dpr, quality) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const scale = Math.min(0.62, Math.sqrt(CLOUD_PIXELS / (width * height))) * quality;
      clouds.resize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
      scene.resize(canvas.width, canvas.height);
    },
    drawClouds(values) {
      gl.disable(gl.BLEND);
      clouds.bind();
      programs.clouds.use(values);
      fullScreen();
    },
    draw(values, { falls, bolt, glass }) {
      gl.disable(gl.BLEND);
      scene.bind();
      programs.sky.use(values);
      fullScreen();

      gl.enable(gl.BLEND);
      if (bolt) {
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        programs.bolt.use({ ...values, uPower: bolt.power });
        boltBuffer.bind(bolt.data);
        gl.drawArrays(gl.TRIANGLES, 0, bolt.data.length / 4);
      }
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      for (const { count, ...fall } of falls) {
        programs.fall.use({ ...values, ...fall });
        seeds.bind();
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      }

      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      programs.copy.use(values);
      fullScreen();
      if (glass.count) {
        gl.enable(gl.BLEND);
        programs.drops.use(values);
        dropBuffer.bind(glass.data);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, glass.count);
      }
    },
  };
}

/** A forked bolt as triangles: x, y, position across the stroke, brightness. */
function makeBolt(x, y0, y1) {
  const out = [];
  function stroke(points, width, strength) {
    for (let i = 0; i < points.length - 1; i++) {
      const [ax, ay] = points[i];
      const [bx, by] = points[i + 1];
      const l = Math.hypot(bx - ax, by - ay) || 1;
      const nx = (-(by - ay) / l) * width;
      const ny = ((bx - ax) / l) * width;
      const s0 = strength * (1 - (i / points.length) * 0.35);
      const s1 = strength * (1 - ((i + 1) / points.length) * 0.35);
      out.push(
        ax + nx, ay + ny, 1, s0, ax - nx, ay - ny, -1, s0, bx + nx, by + ny, 1, s1,
        bx + nx, by + ny, 1, s1, ax - nx, ay - ny, -1, s0, bx - nx, by - ny, -1, s1
      );
    }
  }
  function path(px, py, toY, lean, width, strength, forks) {
    const points = [[px, py]];
    while (py < toY) {
      const drop = 9 + Math.random() * 17;
      px += (Math.random() - 0.5) * 30 + lean * drop;
      py += drop;
      points.push([px, py]);
      if (forks && Math.random() < 0.2) {
        const side = Math.random() < 0.5 ? -1 : 1;
        path(px, py, py + (toY - py) * (0.25 + Math.random() * 0.4), side * (0.5 + Math.random() * 0.7), width * 0.55, strength * 0.5, false);
      }
    }
    stroke(points, width, strength);
  }
  path(x, y0, y1, (Math.random() - 0.5) * 0.4, 11, 1, true);
  return new Float32Array(out);
}

export function createSky({ canvas, skyEl, textEl, quietEls, onSunMove }) {
  const scene = canvas.parentElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const glass = createGlass();

  let renderer = null;
  try {
    renderer = buildRenderer(canvas);
  } catch (error) {
    console.warn("Sky animation is unavailable:", error);
  }
  canvas.hidden = !renderer; // the page still has a plain sky, painted by paintFallback()

  let width = 0;
  let height = 0;
  let quality = 1;
  let path = { x: 0, y: 0, w: 1, h: 1 };
  let discSize = 30;
  let rects = [];
  let textBox = [0, 0, 0, 0];

  let goal = idleWeather();
  let seeking = false;
  let time = 0;
  let frames = 0;
  // Eased copy of the weather, so moving through the days rolls one sky into the next.
  const now = { windX: 0, windZ: 0, cover: 0.4, rain: 0, drizzle: 0, snow: 0, fog: 0, storm: 0, height: 0.5 };
  const drift = [Math.random() * 60, 0, Math.random() * 60];
  const fallen = { rain: [0, 0], snow: [0, 0], wind: [0, 0], fog: 0 };
  const disc = { x: 0, y: 0, alpha: 0 };
  const pointer = { x: -999, y: -999, power: 0, hover: false, pan: 0, panTo: 0 };
  let bolt = null;
  let flash = 0;
  let nextBolt = 1.2;

  function setWeather(weather) {
    const next = weather || idleWeather();
    // Scrubbing runs the clouds like a time-lapse.
    const hours = clamp((next.dt - goal.dt) / 3600, -6, 6);
    if (weather && !reduced.matches) {
      const push = 0.09 * hours;
      drift[0] -= push * (now.windX >= 0 ? 1 : -1);
      fallen.fog += push * 0.4;
    }
    goal = next;
    if (!renderer) paintFallback();
    else if (reduced.matches) drawStill();
  }

  function ease(f) {
    const a = ((goal.windDeg + 180) * Math.PI) / 180;
    const sky = goal.conditionMain;
    const heavy = 0.35 + clamp(goal.precipitation / 4) * 0.65;
    const fog = FOGGY.has(sky) ? 1 : 0;
    const wet = sky === "Rain" || sky === "Thunderstorm";
    const up = goal.sky ? Math.sin(goal.sky.progress * Math.PI) : 0.6;
    const targets = {
      windX: Math.sin(a) * goal.windSpeedMs,
      windZ: Math.cos(a) * goal.windSpeedMs,
      cover: fog ? 0.35 : clamp(goal.clouds / 100),
      rain: wet ? heavy : sky === "Drizzle" ? 0.4 : 0,
      drizzle: sky === "Drizzle" ? 1 : 0,
      snow: sky === "Snow" ? heavy : 0,
      fog,
      storm: sky === "Thunderstorm" ? 1 : 0,
      height: goal.isDay ? up : -up, // above or below the horizon
    };
    for (const key in targets) now[key] = lerp(now[key], targets[key], f);
  }

  function colors() {
    const day = smooth(-0.22, 0.42, now.height);
    const dusk = Math.exp(-((now.height / 0.27) ** 2));
    let [top, low] = SKIES.night.map((c, i) => mix(c, SKIES.day[i], day));
    top = mix(top, SKIES.dusk[0], dusk * 0.7);
    low = mix(low, SKIES.dusk[1], dusk * 0.8);

    const light = lerp(0.6, 1, day);
    const settle = (pair, amount) => {
      top = mix(top, pair[0].map((v) => v * light), amount);
      low = mix(low, pair[1].map((v) => v * light), amount);
    };
    settle(SKIES.overcast, smooth(0.45, 1, now.cover) * 0.92);
    settle(SKIES.storm, clamp(now.rain * 0.42 + now.storm * 0.75) * (1 - now.drizzle * 0.6));
    settle(SKIES.snow, clamp(now.snow * 1.4) * 0.9);
    settle(SKIES.fog, now.fog * 0.95);

    const warm = [1, 0.95, 0.86];
    const sunColor = mix(warm, [1, 0.6, 0.34], dusk);
    // Under full cover the light comes from the whole sky, so thick cloud takes the sky's own tone.
    const thick = smooth(0.5, 1, now.cover);
    const lit = mix(mix([0.31, 0.38, 0.5], [0.9, 0.93, 0.96], day), [0.93, 0.62, 0.48], dusk * 0.6);
    const shade = mix([0.052, 0.074, 0.115], [0.24, 0.31, 0.39], day);
    return {
      top,
      low,
      sunColor,
      lit: mix(lit, low.map((v) => v * 1.75), thick * 0.85),
      shade: mix(shade, mix(top, low, 0.55), thick * 0.92),
      haze: mix(low, top, 0.25),
      stars: smooth(0.05, -0.35, now.height) * (1 - now.fog) * (1 - now.cover * 0.95),
    };
  }

  function paintFallback() {
    ease(1);
    const css = (c) => `rgb(${c.map((v) => Math.round(clamp(v) * 255))})`;
    const { top, low } = colors();
    scene.style.background = `linear-gradient(${css(top.map((v) => v * 0.7))}, ${css(low.map((v) => v * 0.55))} 75%, ${css(GROUND)})`;
  }

  function placeDisc() {
    if (!goal.sky) {
      disc.alpha = 0;
      return;
    }
    const { progress } = goal.sky;
    disc.x = path.x + discSize + progress * (path.w - discSize * 2);
    disc.y = path.y + discSize + (1 - Math.sin(progress * Math.PI)) * (path.h - discSize * 2);
    disc.alpha = smooth(0, 0.05, Math.min(progress, 1 - progress)) * (1 - now.fog * 0.45) * (1 - smooth(0.6, 1, now.cover) * 0.6);
  }

  const horizon = () => height - Math.min(height * 0.26, 150) * 0.56; // hidden behind the hills

  function uniforms() {
    const c = colors();
    const size = goal.isDay ? discSize * 0.74 : discSize * 0.8;
    const angle = moonPhase(goal.dt) * Math.PI * 2;
    return {
      uRes: [width, height],
      uTime: time,
      uHorizon: horizon(),
      uDrift: drift,
      uCover: now.cover,
      uDisc: [disc.x, disc.y, size, disc.alpha],
      uTop: c.top,
      uLow: c.low,
      uHaze: c.haze,
      uLit: c.lit,
      uShade: c.shade,
      uSunColor: c.sunColor,
      uGround: GROUND,
      uDay: goal.isDay ? 1 : 0,
      uPhase: [Math.sin(angle), -Math.cos(angle)],
      uStars: c.stars,
      uFog: now.fog,
      uFogDrift: fallen.fog,
      uSnow: clamp(now.snow * 1.6),
      uPointer: [pointer.x, pointer.y, pointer.power],
      uFlash: [bolt ? bolt.x : width / 2, flash],
      uPan: pointer.pan,
      uText: textBox,
    };
  }

  function render(cloudsToo = true) {
    const u = uniforms();
    // The cloud pass has its own two-part disc uniform.
    if (cloudsToo) renderer.drawClouds({ ...u, uDisc: [disc.x, disc.y] });

    const area = clamp((width * height) / 620000, 0.4, 1.5);
    const falls = [];
    if (now.rain > 0.02) {
      falls.push({
        uKind: 0, uFallen: fallen.rain, uSlant: [now.windX * 24, 760], uAmount: clamp(now.rain * lerp(1, 0.9, now.drizzle)),
        uFine: now.drizzle, uTint: [0.78, 0.86, 0.95], count: Math.round(Math.min(PARTICLES, 620 * area)),
      });
    }
    if (now.snow > 0.02) {
      falls.push({
        uKind: 1, uFallen: fallen.snow, uSlant: [0, 1], uAmount: clamp(now.snow * 1.25), uFine: 0,
        uTint: [0.95, 0.97, 1], count: Math.round(Math.min(PARTICLES, 760 * area)),
      });
    }
    const speed = Math.hypot(now.windX, now.windZ);
    if (speed > 7) {
      falls.push({
        uKind: 2, uFallen: fallen.wind, uSlant: [speed * (Math.sign(now.windX) || 1), 0.01], uAmount: smooth(7, 16, speed), uFine: 0,
        uTint: [0.86, 0.92, 1], count: Math.round(44 * area),
      });
    }
    renderer.draw(u, {
      falls,
      bolt: bolt && bolt.life > 0 ? { data: bolt.data, power: bolt.power } : null,
      glass: { data: glass.data, count: glass.write() },
    });
  }

  function strike(x, y) {
    // Bright once, one softer return stroke, then dark: never fast enough to strobe.
    bolt = { x, data: makeBolt(x, 0, y), life: 1, power: 1 };
    nextBolt = 5 + Math.random() * 6;
  }

  function step(dt) {
    time += dt;
    ease(1 - Math.exp(-dt * 4.5));

    const rush = seeking ? 9 : 1;
    const lean = Math.sign(now.windX) || 1;
    drift[0] -= dt * rush * (now.windX * 0.012 + lean * 0.012);
    drift[1] += dt * 0.012;
    drift[2] += dt * rush * now.windZ * 0.008;
    fallen.fog += dt * rush * (0.02 + now.windX * 0.012);
    fallen.rain[0] += dt * now.windX * 24;
    fallen.rain[1] += dt * lerp(760, 430, now.drizzle);
    fallen.snow[0] += dt * now.windX * 9;
    fallen.snow[1] += dt * 58;
    fallen.wind[0] += dt * Math.hypot(now.windX, now.windZ) * lean * 46;

    // Once the cursor stops, the sky closes over again.
    pointer.power *= Math.exp(-dt * (pointer.hover ? 0.55 : 2.6));
    pointer.pan = lerp(pointer.pan, pointer.panTo, 1 - Math.exp(-dt * 2.2));

    glass.step(dt, { width, height, rects, amount: now.rain * lerp(1, 0.55, now.drizzle), wind: now.windX, pointer });

    if (now.storm > 0.6 && !seeking) {
      nextBolt -= dt;
      if (nextBolt <= 0) strike(width * (0.45 + Math.random() * 0.48), horizon() + 20);
    }
    if (bolt) {
      bolt.life -= dt * 1.5;
      const l = Math.max(0, bolt.life);
      bolt.power = Math.max(smooth(0.72, 1, l), smooth(0.2, 0.42, l) * smooth(0.6, 0.42, l) * 0.55);
      flash = Math.max(smooth(0.5, 1, l), smooth(0.12, 0.42, l) * smooth(0.66, 0.42, l) * 0.45);
      if (l === 0) bolt = null;
    }
  }

  function drawStill() {
    if (!renderer || !width) return;
    ease(1);
    placeDisc();
    pointer.power = 0;
    pointer.pan = 0;
    bolt = null;
    flash = 0;
    if (now.rain > 0) glass.fill(width, height, rects, now.rain * 0.8);
    else glass.clear();
    render();
  }

  function resize() {
    const box = canvas.hidden ? scene.getBoundingClientRect() : canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const changed = box.width !== width || box.height !== height;
    width = box.width;
    height = box.height;

    const s = skyEl.getBoundingClientRect();
    path = { x: s.left - box.left, y: s.top - box.top, w: s.width, h: s.height };
    discSize = clamp(Math.min(path.w * 0.09, path.h * 0.17), 18, 62);

    const local = (el) => {
      const r = el.getBoundingClientRect();
      return [r.left - box.left, r.top - box.top, r.right - box.left, r.bottom - box.top];
    };
    const seen = (el) => el.getClientRects().length > 0;
    rects = quietEls().filter(seen).map(local);
    const text = textEl().filter(seen).map(local);
    textBox = text.length
      ? [Math.min(...text.map((r) => r[0])), Math.min(...text.map((r) => r[1])), Math.max(...text.map((r) => r[2])), Math.max(...text.map((r) => r[3]))]
      : [-900, -900, -899, -899];

    if (!renderer) return;
    if (changed) renderer.resize(width, height, Math.min(window.devicePixelRatio || 1, 2) * quality, quality);
    placeDisc();
    if (reduced.matches) drawStill();
    else if (changed) render(); // resizing clears the canvas, so don't wait for the next frame
  }

  // --- Loop -------------------------------------------------------------------------------------

  let frame = 0;
  let last = 0;
  let visible = true;
  let slow = 0;

  function tick(stamp) {
    frame = requestAnimationFrame(tick);
    const gap = stamp - last;
    last = stamp;
    const elapsed = clamp(gap / 1000, 0.001, 0.05);

    // If the device can't keep up, draw fewer pixels rather than fewer frames.
    slow = lerp(slow, gap > 21 && gap < 200 ? 1 : 0, 0.03);
    if (slow > 0.5 && quality > 0.5) {
      quality -= 0.17;
      slow = 0;
      renderer.resize(width, height, Math.min(window.devicePixelRatio || 1, 2) * quality, quality);
      frames = 0;
    }

    step(elapsed);
    placeDisc();
    // Clouds drift slowly enough to redraw every other frame.
    render(frames++ % 2 === 0 || flash > 0);
  }

  function updateLoop() {
    const run = renderer && visible && !document.hidden && !reduced.matches;
    if (run && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    } else if (!run && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    if (reduced.matches) drawStill();
  }

  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    frame = 0;
    renderer = null;
  });
  canvas.addEventListener("webglcontextrestored", () => {
    renderer = buildRenderer(canvas);
    width = 0;
    resize();
    updateLoop();
  });

  // --- Input ------------------------------------------------------------------------------------

  let dragX = null;
  const isControl = (target) => target.closest("button, input, a, form");
  const overDisc = (x, y) => disc.alpha > 0.1 && Math.hypot(x - disc.x, y - disc.y) < discSize + 14;
  function local(event) {
    const box = scene.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  }

  scene.addEventListener("pointermove", (event) => {
    const [x, y] = local(event);
    if (dragX !== null) {
      const { from, to } = goal.sky;
      onSunMove(((x - dragX) / (path.w - discSize * 2)) * (to - from));
      dragX = x;
      return;
    }
    const moved = pointer.hover ? Math.hypot(x - pointer.x, y - pointer.y) : 0;
    pointer.power = Math.min(1, pointer.power + moved / 260);
    Object.assign(pointer, { x, y, hover: true, panTo: (x / width - 0.5) * 0.16 });
    scene.classList.toggle("is-over-sun", overDisc(x, y) && !isControl(event.target));
  });
  scene.addEventListener("pointerleave", () => {
    pointer.hover = false;
    pointer.panTo = 0;
    scene.classList.remove("is-over-sun");
  });

  scene.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || isControl(event.target)) return;
    const [x, y] = local(event);
    if (overDisc(x, y) && goal.sky.from) {
      dragX = x;
      scene.setPointerCapture(event.pointerId);
      scene.classList.add("is-dragging-sun");
      event.preventDefault();
    } else if (!reduced.matches) {
      if (now.storm > 0.6) {
        if (!bolt) strike(x, Math.max(y, 90));
      } else {
        Object.assign(pointer, { x, y, power: 1.5 });
      }
    }
  });
  const release = () => {
    dragX = null;
    scene.classList.remove("is-dragging-sun");
  };
  scene.addEventListener("pointerup", release);
  scene.addEventListener("pointercancel", release);
  // Dragging the sun must not scroll the page; a touch anywhere else still should.
  scene.addEventListener(
    "touchstart",
    (event) => {
      const [x, y] = local(event.touches[0]);
      if (overDisc(x, y) && !isControl(event.target)) event.preventDefault();
    },
    { passive: false }
  );

  new ResizeObserver(resize).observe(scene);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateLoop();
  }).observe(scene);
  document.addEventListener("visibilitychange", updateLoop);
  reduced.addEventListener("change", updateLoop);

  ease(1);
  resize();
  if (!renderer) paintFallback();
  updateLoop();

  return {
    setWeather,
    /** Re-measures the text the sky should stay calm behind. */
    refresh: resize,
    setSeeking(value) {
      seeking = value;
    },
  };
}
