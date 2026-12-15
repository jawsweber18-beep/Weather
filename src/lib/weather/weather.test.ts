import assert from "node:assert/strict";
import { test } from "node:test";
import { buildChart, buildDays } from "./consensus.ts";
import { formatRate, intensityFor } from "./format.ts";
import type { HourPoint, SourceForecast } from "./types.ts";

function hour(time: string, rateMmH: number | null): HourPoint {
  return {
    time,
    tempC: 10,
    tempMinC: 10,
    tempMaxC: 10,
    precipMm: rateMmH,
    precipProb: 50,
    rateMmH,
    windKmh: 5,
    condition: "rain",
  };
}

function source(id: string, rates: (number | null)[]): SourceForecast {
  const hours = rates.map((r, i) => hour(`2026-12-14T${String(i).padStart(2, "0")}`, r));
  return {
    id,
    label: id,
    agency: id,
    status: "ok",
    days: [
      {
        date: "2026-12-14",
        highC: 10,
        lowC: 5,
        highMinC: 10,
        highMaxC: 10,
        precipMm: 1,
        precipProb: 50,
        windKmh: 5,
        condition: "rain",
      },
    ],
    hours,
  } as SourceForecast;
}

test("rain rates map to the standard intensity classes", () => {
  assert.equal(intensityFor(null), null);
  assert.equal(intensityFor(0), "none");
  assert.equal(intensityFor(1), "light");
  assert.equal(intensityFor(2.5), "moderate");
  assert.equal(intensityFor(7.6), "heavy");
  assert.equal(intensityFor(60), "violent");
});

test("rates format per unit system", () => {
  assert.equal(formatRate(3.2, "c"), "3.2 mm/h");
  assert.equal(formatRate(25.4, "f"), "1.00 in/h");
});

test("a day's peak is the heaviest hour of the offices' median", () => {
  const sources = [source("a", [0, 2, 9]), source("b", [0, 4, 1]), source("c", [null, 3, 5])];
  const enabled = new Set(["a", "b", "c"]);
  const [day] = buildDays(sources, enabled);
  assert.equal(day?.peakRateMmH, 5);
  const points = buildChart(sources, enabled, ["2026-12-14T01"], "c", String, String);
  assert.equal(points[0]?.rate, 3);
});

test("HRRR frames start at the next 15-minute step and run six hours", async () => {
  const { hrrrFrames } = await import("./briefing.server.ts");
  const init = Date.parse("2026-12-14T22:00:00Z");
  const now = Date.parse("2026-12-15T00:07:00Z");
  const frames = hrrrFrames(init, now);
  assert.equal(new Date(frames[0]!.time * 1000).toISOString(), "2026-12-15T00:15:00.000Z");
  assert.match(frames[0]!.tile, /hrrr::REFD-F0135-202612142200\/\{z\}\/\{x\}\/\{y\}\.png$/);
  assert.equal(new Date(frames.at(-1)!.time * 1000).toISOString(), "2026-12-15T06:00:00.000Z");
  assert.ok(frames.every((f) => f.kind === "forecast"));
  // Never past the run's 18-hour end.
  const late = hrrrFrames(init, Date.parse("2026-12-15T14:00:00Z"));
  assert.match(late.at(-1)!.tile, /F1080-/);
});

test("US observed radar runs two hours back in 10-minute steps", async () => {
  const { nexradFrames } = await import("./briefing.server.ts");
  const frames = nexradFrames(Date.parse("2026-12-15T00:07:00Z"));
  assert.equal(frames.length, 13);
  assert.match(frames.at(-1)!.tile, /ridge::USCOMP-N0Q-202612142355\//);
  assert.match(frames[0]!.tile, /ridge::USCOMP-N0Q-202612142155\//);
  assert.ok(frames.every((f) => f.kind === "past"));
});
