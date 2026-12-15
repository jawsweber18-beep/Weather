import { Area, Bar, CartesianGrid, Cell, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ChartPoint } from "@/lib/weather/consensus";
import { INTENSITY_LABEL, formatRate, intensityFor, type Intensity } from "@/lib/weather/format";
import type { Units } from "@/lib/weather/types";

/** Bar shading by how hard it falls; unknown/dry stay the neutral grey. */
const INTENSITY_FILL: Record<Intensity, { fill: string; opacity: number }> = {
  none: { fill: "var(--color-ink)", opacity: 0.12 },
  light: { fill: "var(--color-accent)", opacity: 0.22 },
  moderate: { fill: "var(--color-accent)", opacity: 0.5 },
  heavy: { fill: "var(--color-accent)", opacity: 1 },
  violent: { fill: "var(--color-warn)", opacity: 0.95 },
};

export function HourlyChart({ points, units }: { points: ChartPoint[]; units: Units }) {
  if (points.length < 2) {
    return <p className="py-10 text-sm text-muted">Not enough hours reported for a chart.</p>;
  }
  return (
    <div className="h-56 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={points} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--color-line)" />
          <XAxis
            dataKey="label"
            tick={{ fill: "var(--color-muted)", fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            interval={points.length > 12 ? 2 : 1}
          />
          <YAxis
            yAxisId="temp"
            tick={{ fill: "var(--color-muted)", fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            width={36}
            domain={["dataMin - 2", "dataMax + 2"]}
            unit="°"
          />
          <YAxis yAxisId="pop" orientation="right" domain={[0, 100]} hide />
          <Tooltip
            cursor={{ stroke: "var(--color-line)" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const row = payload[0]?.payload as ChartPoint | undefined;
              if (!row) return null;
              return (
                <div className="desk-card px-3 py-2 text-sm">
                  <p className="font-medium text-ink">{row.tip}</p>
                  <p className="tabular-nums text-ink">{row.temp == null ? "—" : `${row.temp}°${units === "f" ? "F" : "C"}`}</p>
                  <p className="text-muted">{row.pop == null ? "Precip chance unknown" : `${Math.round(row.pop)}% chance of precip`}</p>
                  <RateLine rate={row.rate} units={units} />
                </div>
              );
            }}
          />
          <Bar yAxisId="pop" dataKey="pop" radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {points.map((point) => {
              const style = INTENSITY_FILL[intensityFor(point.rate) ?? "none"];
              return <Cell key={point.key} fill={style.fill} fillOpacity={style.opacity} />;
            })}
          </Bar>
          <Area
            yAxisId="temp"
            dataKey="bandBase"
            stackId="spread"
            stroke="none"
            fill="transparent"
            isAnimationActive={false}
          />
          <Area
            yAxisId="temp"
            dataKey="band"
            stackId="spread"
            stroke="none"
            fill="var(--color-accent)"
            fillOpacity={0.18}
            isAnimationActive={false}
          />
          <Line
            yAxisId="temp"
            dataKey="temp"
            stroke="var(--color-accent)"
            strokeWidth={2.25}
            dot={false}
            isAnimationActive={false}
            connectNulls
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

function RateLine({ rate, units }: { rate: number | null; units: Units }) {
  const level = intensityFor(rate);
  if (level == null) return <p className="text-muted">Intensity unknown</p>;
  if (level === "none") return <p className="text-muted">Dry if anything</p>;
  return (
    <p className="text-muted">
      <span className="font-medium text-ink">{INTENSITY_LABEL[level]}</span> if it falls · {formatRate(rate, units)}
    </p>
  );
}

export function IntensityKey() {
  const levels: Intensity[] = ["light", "moderate", "heavy", "violent"];
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Bar colour shows intensity">
      {levels.map((level) => (
        <li key={level} className="flex items-center gap-1.5">
          <span
            className="inline-block size-2.5 rounded-sm"
            style={{ background: INTENSITY_FILL[level].fill, opacity: INTENSITY_FILL[level].opacity }}
            aria-hidden="true"
          />
          {INTENSITY_LABEL[level]}
        </li>
      ))}
    </ul>
  );
}
