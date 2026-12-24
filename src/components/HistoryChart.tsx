import { useState } from "react";
import clsx from "clsx";
import "./HistoryChart.scss";
import { dayKey, DayStats } from "../progress/progress";

const span = 30;

type Day = {
  key: string;
  date: Date;
  minutes: number;
  // Undefined on days without answers
  accuracy?: number;
  seconds?: number;
};

// The last 30 days, oldest first
function lastDays(
  history: Record<string, DayStats>,
  practiceMs: Record<string, number>,
  today = new Date(),
): Day[] {
  return Array.from({ length: span }, (_, i) => {
    const date = new Date(today);
    date.setDate(date.getDate() - (span - 1 - i));
    const key = dayKey(date);
    const h = history[key];
    return {
      key,
      date,
      minutes: (practiceMs[key] ?? 0) / 60000,
      accuracy: h && h.answers > 0 ? (h.correct / h.answers) * 100 : undefined,
      seconds:
        h && h.timeCount > 0 ? h.timeTotal / h.timeCount / 1000 : undefined,
    };
  });
}

const shortDate = (date: Date) =>
  date.toLocaleDateString(undefined, { month: "short", day: "numeric" });

const width = 300;
const height = 56;
const column = width / span;

// One measure over the 30 days: bars for minutes, a line for the others.
// Each has its own chart and scale; they share the hovered day.
const Panel = ({
  title,
  days,
  value,
  format,
  kind,
  max,
  min = 0,
  hovered,
  setHovered,
}: {
  title: string;
  days: Day[];
  value: (day: Day) => number | undefined;
  format: (v: number) => string;
  kind: "bars" | "line";
  max: number;
  min?: number;
  hovered: number | undefined;
  setHovered: (i: number | undefined) => void;
}) => {
  const y = (v: number) =>
    height -
    2 -
    ((Math.min(Math.max(v, min), max) - min) / (max - min)) * (height - 6);
  const shown = hovered !== undefined ? value(days[hovered]) : undefined;
  const latest = [...days]
    .reverse()
    .map(value)
    .find((v) => v !== undefined);

  // One line through the days with practice; days off are skipped over
  const points = days
    .map((day, i) => ({ i, v: value(day) }))
    .filter((p): p is { i: number; v: number } => p.v !== undefined);
  const path = points
    .map(
      ({ i, v }, n) =>
        `${n ? "L" : "M"}${(i * column + column / 2).toFixed(1)},${y(v).toFixed(1)}`,
    )
    .join("");
  // A dot for the hovered day, or the latest one
  const marked =
    hovered !== undefined
      ? points.find((p) => p.i === hovered)
      : points[points.length - 1];

  return (
    <div className="history-panel">
      <div className="history-panel__head">
        <span>{title}</span>
        <b>
          {shown !== undefined
            ? format(shown)
            : hovered !== undefined
              ? "–"
              : latest !== undefined
                ? format(latest)
                : "–"}
        </b>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`${title}, last 30 days`}
        onPointerLeave={() => setHovered(undefined)}
      >
        <line
          className="history-panel__base"
          x1="0"
          x2={width}
          y1={height - 1}
          y2={height - 1}
        />
        {hovered !== undefined && (
          <line
            className="history-panel__cursor"
            x1={hovered * column + column / 2}
            x2={hovered * column + column / 2}
            y1="0"
            y2={height}
          />
        )}
        {kind === "bars" &&
          days.map((day, i) => {
            const v = value(day) ?? 0;
            if (v <= 0) return null;
            const top = y(v);
            return (
              <rect
                key={day.key}
                className={clsx(
                  "history-panel__bar",
                  hovered === i && "history-panel__bar--hovered",
                )}
                x={i * column + 1}
                y={top}
                width={column - 2}
                height={height - 1 - top}
                rx="1.5"
              />
            );
          })}
        {kind === "line" && path && (
          <path className="history-panel__line" d={path} />
        )}
        {/* A zero-length round-capped line stays round when stretched */}
        {kind === "line" && marked && (
          <line
            className="history-panel__dot"
            x1={marked.i * column + column / 2}
            x2={marked.i * column + column / 2}
            y1={y(marked.v)}
            y2={y(marked.v)}
          />
        )}
        {/* Hit areas wider than the marks, one per day */}
        {days.map((day, i) => (
          <rect
            key={day.key}
            className="history-panel__hit"
            x={i * column}
            y="0"
            width={column}
            height={height}
            onPointerEnter={() => setHovered(i)}
            onPointerDown={() => setHovered(i)}
          />
        ))}
      </svg>
    </div>
  );
};

// Practice over the last 30 days: time, accuracy and speed of answers
export const HistoryChart = ({
  history,
  practiceMs,
}: {
  history: Record<string, DayStats>;
  practiceMs: Record<string, number>;
}) => {
  const [hovered, setHovered] = useState<number | undefined>(undefined);
  const [table, setTable] = useState(false);
  const days = lastDays(history, practiceMs);
  const active = days.filter((d) => d.minutes > 0 || d.accuracy !== undefined);

  if (active.length === 0) return null;

  const maxMinutes = Math.max(10, ...days.map((d) => d.minutes));
  const maxSeconds = Math.max(3, ...days.map((d) => d.seconds ?? 0));
  // Accuracy mostly moves between 70% and 100%, so the scale starts lower
  // only when it needs to
  const minAccuracy = Math.max(
    0,
    Math.floor((Math.min(70, ...days.map((d) => d.accuracy ?? 100)) - 5) / 10) *
      10,
  );

  return (
    <section className="history" aria-label="Last 30 days">
      <div className="history__head">
        <span>Last 30 days</span>
        <span className="history__date">
          {hovered !== undefined ? shortDate(days[hovered].date) : "Latest"}
        </span>
        <button className="history__toggle" onClick={() => setTable(!table)}>
          {table ? "Chart" : "Table"}
        </button>
      </div>

      {table ? (
        <table className="history__table">
          <thead>
            <tr>
              <th>Day</th>
              <th>Minutes</th>
              <th>Accuracy</th>
              <th>Per answer</th>
            </tr>
          </thead>
          <tbody>
            {[...active].reverse().map((d) => (
              <tr key={d.key}>
                <td>{shortDate(d.date)}</td>
                <td>{Math.round(d.minutes)}</td>
                <td>
                  {d.accuracy !== undefined
                    ? `${Math.round(d.accuracy)}%`
                    : "–"}
                </td>
                <td>
                  {d.seconds !== undefined ? `${d.seconds.toFixed(1)}s` : "–"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="history__panels">
          <Panel
            title="Minutes"
            days={days}
            value={(d) => (d.minutes > 0 ? d.minutes : undefined)}
            format={(v) => `${Math.round(v)} min`}
            kind="bars"
            max={maxMinutes}
            hovered={hovered}
            setHovered={setHovered}
          />
          <Panel
            title="Accuracy"
            days={days}
            value={(d) => d.accuracy}
            format={(v) => `${Math.round(v)}%`}
            kind="line"
            max={100}
            min={minAccuracy}
            hovered={hovered}
            setHovered={setHovered}
          />
          <Panel
            title="Time per answer"
            days={days}
            value={(d) => d.seconds}
            format={(v) => `${v.toFixed(1)}s`}
            kind="line"
            max={maxSeconds}
            hovered={hovered}
            setHovered={setHovered}
          />
        </div>
      )}
    </section>
  );
};
