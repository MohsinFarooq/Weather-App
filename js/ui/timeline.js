import { DAY } from "../forecastAggregator.js";
import { formatDay, formatHour, formatTemperature } from "../units.js";
import { byId, el, setText } from "./dom.js";
import { icon, weatherIconName } from "./icons.js";

const SVG = "http://www.w3.org/2000/svg";
const HOUR = 3600;
const RAIN_WORTH_SHOWING = 30; // percent

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function shape(tag, attributes, ...children) {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

/**
 * A scrubber for the whole forecast. Each day gets an equal column under its own button, so today's
 * column holds only the hours that are left. The line fills up to the moment being shown.
 */
export function initTimeline({ onScrub, onJump }) {
  const root = byId("timeline");
  const days = byId("days");
  const chart = byId("chart");
  const svg = byId("chart-svg");
  const head = byId("playhead");
  const tag = byId("playhead-tag");
  const dot = byId("playhead-dot");
  const played = shape("rect", { x: 0, y: 0, width: 0, height: "100%" });

  let view = null; // { weather, sampler, unit }
  let columns = []; // { day, from, to }, left to right
  let time = 0;
  let columnWidth = 0;
  let toY = () => 0;

  const start = () => columns[0].from;
  const end = () => columns[columns.length - 1].to;

  function toX(t) {
    const at = columns.findLastIndex((c) => c.from <= t);
    const i = Math.max(0, at);
    const { from, to } = columns[i];
    return (i + clamp((t - from) / (to - from), 0, 1)) * columnWidth;
  }

  function toTime(x) {
    const i = clamp(Math.floor(x / columnWidth), 0, columns.length - 1);
    const { from, to } = columns[i];
    return from + clamp(x / columnWidth - i, 0, 1) * (to - from);
  }

  function render(next, { reveal = false } = {}) {
    view = next;
    const { weather, sampler } = view;
    columns = weather.daily
      .map((day) => ({ day, from: Math.max(day.start, sampler.start), to: Math.min(day.start + DAY, sampler.end) }))
      // The forecast can end just after midnight, which leaves a last day with nothing in it.
      .filter(({ from, to }, i) => i === 0 || to - from >= 3 * HOUR);
    if (columns[0].to <= columns[0].from) columns[0].to = columns[0].from + 1;

    renderDays();
    layout();
    if (reveal) {
      chart.classList.remove("is-revealing");
      void chart.offsetWidth;
      chart.classList.add("is-revealing");
    }
  }

  function renderDays() {
    const { weather, unit } = view;
    const tz = weather.location.tzOffsetSec;
    const now = weather.points[0].dt;
    root.style.setProperty("--days", columns.length);
    days.replaceChildren(
      ...columns.map(({ day }, i) => {
        const name = formatDay(day.start + DAY / 2, tz, now);
        const high = formatTemperature(day.maxTempC, unit);
        const low = formatTemperature(day.minTempC, unit);
        const falls = day.conditionMain === "Snow" ? "snow" : "rain";
        const rain = el("span", { class: "day__rain" });
        if (day.pop >= RAIN_WORTH_SHOWING) rain.append(icon("drop"), `${day.pop}%`);
        return el(
          "button",
          {
            type: "button",
            class: "day",
            "aria-label": `${name}: ${day.description}, high ${high}, low ${low}, ${day.pop}% chance of ${falls}`,
            onclick: () => onJump(i === 0 ? "now" : day.middayDt),
          },
          icon(weatherIconName(day.iconCode), "icon day__icon"),
          el("span", { class: "day__name" }, name),
          el("span", { class: "day__temps" }, el("b", {}, high), el("span", {}, low)),
          rain
        );
      })
    );
  }

  /** Samples a reading across the full width as an SVG path. */
  function trace(width, value) {
    let d = "";
    for (let x = 0; x <= width; x += 3) d += `${d ? "L" : "M"}${x} ${value(toTime(x)).toFixed(1)}`;
    return `${d}L${width} ${value(end()).toFixed(1)}`;
  }

  function layout() {
    if (!view || !chart.clientWidth) return;
    const { weather, sampler } = view;
    const width = chart.clientWidth;
    const height = chart.clientHeight;
    columnWidth = width / columns.length;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);

    // Two lanes that never overlap: temperature above, chance of rain below.
    const temps = weather.points.map((p) => p.tempC);
    const min = Math.min(...temps);
    const range = Math.max(4, Math.max(...temps) - min);
    const top = 50;
    const low = height * 0.68;
    toY = (temp) => low - ((temp - min) / range) * (low - top);
    const rainTop = height * 0.78;
    const rain = (t) => height - (sampler.at(t).pop / 100) * (height - rainTop);

    const line = trace(width, (t) => toY(sampler.temperature(t)));
    svg.replaceChildren(
      shape("clipPath", { id: "played" }, played),
      shape("path", { class: "rain", d: `${trace(width, rain)}L${width} ${height}L0 ${height}Z` }),
      shape("path", { class: "line", d: line }),
      shape("path", { class: "line line--played", d: line, "clip-path": "url(#played)" })
    );
    setTime(clamp(time, start(), end()));
  }

  function setTime(t) {
    time = t;
    if (!view || !columnWidth) return;
    const { weather, sampler, unit } = view;
    const tz = weather.location.tzOffsetSec;
    const x = toX(t);
    const temp = sampler.temperature(t);
    const isNow = t - sampler.start < 60;
    const label = isNow ? "Now" : formatHour(t, tz);

    played.setAttribute("width", x);
    head.style.transform = `translateX(${x}px)`;
    dot.style.transform = `translateY(${toY(temp)}px)`;
    setText(tag, label);
    // Keep the tag inside the chart at either end.
    const half = tag.offsetWidth / 2;
    tag.style.transform = `translateX(${clamp(x, half, chart.clientWidth - half) - x - half}px)`;

    const active = Math.max(0, columns.findLastIndex((c) => c.from <= t));
    root.style.setProperty("--active", active);
    [...days.children].forEach((button, i) => {
      if (i === active) button.setAttribute("aria-current", "date");
      else button.removeAttribute("aria-current");
    });

    const sample = sampler.at(t);
    chart.setAttribute("aria-valuemin", 0);
    chart.setAttribute("aria-valuemax", Math.round((end() - start()) / HOUR));
    chart.setAttribute("aria-valuenow", Math.round((t - start()) / HOUR));
    chart.setAttribute(
      "aria-valuetext",
      `${isNow ? "Now" : `${formatDay(t, tz, sampler.start, "long")} ${label}`}, ${formatTemperature(temp, unit)}, ${sample.description}, ${Math.round(sample.pop)}% chance of ${sample.conditionMain === "Snow" ? "snow" : "rain"}`
    );
  }

  // --- Input ------------------------------------------------------------------------------------

  let dragging = false;
  const scrub = (event) => onScrub(toTime(event.clientX - chart.getBoundingClientRect().left));

  chart.addEventListener("pointerdown", (event) => {
    if (!view || event.button !== 0) return;
    dragging = true;
    chart.setPointerCapture(event.pointerId);
    scrub(event);
  });
  chart.addEventListener("pointermove", (event) => {
    if (dragging) scrub(event);
  });
  const release = () => {
    dragging = false;
  };
  chart.addEventListener("pointerup", release);
  chart.addEventListener("pointercancel", release);

  chart.addEventListener("keydown", (event) => {
    if (!view) return;
    const steps = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 24, PageDown: -24 };
    let to;
    if (event.key in steps) to = time + steps[event.key] * (event.shiftKey ? 24 : 1) * HOUR;
    else if (event.key === "Home") to = start();
    else if (event.key === "End") to = end();
    else return;
    event.preventDefault();
    onScrub(clamp(to, start(), end()));
  });

  new ResizeObserver(layout).observe(chart);

  return { render, setTime };
}
