import { DAY, isWet } from "./forecastAggregator.js";

const lerp = (a, b, f) => a + (b - a) * f;

/** Monotone cubic through the forecast temperatures: smooth, and never overshoots a reading. */
function monotoneCurve(points) {
  const n = points.length;
  const x = points.map((p) => p.dt);
  const y = points.map((p) => p.tempC);
  if (n === 1) return () => y[0];

  const slope = [];
  for (let i = 0; i < n - 1; i++) slope.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  const tangent = [slope[0]];
  for (let i = 1; i < n - 1; i++) {
    const [a, b] = [slope[i - 1], slope[i]];
    tangent.push(a * b <= 0 ? 0 : (2 * a * b) / (a + b));
  }
  tangent.push(slope[n - 2]);

  return (t, i) => {
    const h = x[i + 1] - x[i];
    const s = (t - x[i]) / h;
    const s2 = s * s;
    const s3 = s2 * s;
    return (
      (2 * s3 - 3 * s2 + 1) * y[i] +
      (s3 - 2 * s2 + s) * h * tangent[i] +
      (-2 * s3 + 3 * s2) * y[i + 1] +
      (s3 - s2) * h * tangent[i + 1]
    );
  };
}

/** Turns the 3-hourly forecast into weather you can read at any moment in its range. */
export function createSampler({ points, sunrise, sunset }) {
  const curve = monotoneCurve(points);
  const start = points[0].dt;
  const end = points[points.length - 1].dt;

  function segment(t) {
    let i = 0;
    while (i < points.length - 2 && points[i + 1].dt <= t) i++;
    return i;
  }

  /** Where the sun or moon is on its way across the sky at `t`, or null when it never rises or sets. */
  function sky(t) {
    if (!sunrise || !sunset) return null;
    const dayLength = (((sunset - sunrise) % DAY) + DAY) % DAY;
    const rise = sunrise + Math.floor((t - sunrise) / DAY) * DAY;
    const set = rise + dayLength;
    return t < set
      ? { isDay: true, from: rise, to: set, progress: (t - rise) / dayLength }
      : { isDay: false, from: set, to: rise + DAY, progress: (t - set) / (DAY - dayLength) };
  }

  function temperature(t) {
    const time = Math.min(end, Math.max(start, t));
    return points.length > 1 ? curve(time, segment(time)) : points[0].tempC;
  }

  function at(t) {
    const time = Math.min(end, Math.max(start, t));
    if (points.length === 1) return { ...points[0], sky: sky(time), isDay: points[0].iconCode.endsWith("d") };

    const i = segment(time);
    const a = points[i];
    const b = points[i + 1];
    const f = (time - a.dt) / (b.dt - a.dt);
    const near = f < 0.5 ? a : b;
    const between = (key) => lerp(a[key], b[key], f);

    // Average the wind as a vector, so 350° to 10° passes through north.
    const vector = (p) => {
      const r = (p.windDeg * Math.PI) / 180;
      return [Math.sin(r), Math.cos(r)];
    };
    const [ax, ay] = vector(a);
    const [bx, by] = vector(b);
    const windDeg = ((Math.atan2(lerp(ax, bx, f), lerp(ay, by, f)) * 180) / Math.PI + 360) % 360;

    const position = sky(time);
    return {
      dt: time,
      tempC: curve(time, i),
      feelsLikeC: between("feelsLikeC"),
      humidity: between("humidity"),
      pressure: between("pressure"),
      windSpeedMs: between("windSpeedMs"),
      windDeg,
      clouds: between("clouds"),
      precipitation: between("precipitation"),
      pop: between("pop"),
      conditionMain: near.conditionMain,
      description: near.description,
      iconCode: near.iconCode,
      sky: position,
      isDay: position ? position.isDay : near.iconCode.endsWith("d"),
    };
  }

  /** The next change between wet and dry, for the "Rain at 6 PM" shortcut. */
  function nextChange() {
    const wetNow = isWet(points[0]);
    const change = points.slice(1).find((p) => (wetNow ? !isWet(p) : isWet(p) && p.pop >= 30));
    return { wetNow, change: change || null };
  }

  return { start, end, at, sky, temperature, nextChange };
}
