import type { Site } from "@/lib/content";
import styles from "./CompanyPresence.module.css";

type Coverage = Site["presence"]["coverage"];
type Layout = {
  labels: {name: string; x: number; y: number; line: string}[];
  list: boolean;
  points: [number, number][];
  shape: string;
};
const atlas: typeof import("@/data/indiaPresence.json") = require("../data/indiaPresence.json");
const { presenceLayout }: {
  presenceLayout: (regions: typeof atlas, coverage: Coverage) => Layout;
} = require("../admin/presence.js");

// Match the two dot grids on the underlying map. State paths use quarter units.
function DotGrid({ small = false }: { small?: boolean }) {
  const [w, h, r] = small ? [5.65, 10, 1.62] : [4.75, 8.3, 1.32];
  return (
    <pattern id={small ? "map-small" : "map-large"} width={w} height={h}
      patternUnits="userSpaceOnUse" patternTransform="scale(4)">
      <rect width={w} height={h} fill="#104453" />
      <circle cx={w / 2} cy={h / 4} r={r} fill="#53f1d8" />
      <circle cx={0} cy={h * .75} r={r} fill="#53f1d8" />
      <circle cx={w} cy={h * .75} r={r} fill="#53f1d8" />
    </pattern>
  );
}

export default function CompanyPresence({ settings, coverage, loading = "eager" }: {
  settings: { showStates: boolean; showPoints: boolean };
  coverage: Coverage;
  loading?: "eager" | "lazy";
}) {
  const { labels, list, points, shape } = presenceLayout(atlas, coverage);
  const names = settings.showStates && labels.length && !list
    ? " highlighting " + labels.map(label => label.name).join(", ") : "";
  const radius = points.length > 150 ? 2.5 : points.length > 60 ? 3.4 : 4.25;
  return (
    <figure className={styles.art}>
      <div className={styles.canvas}>
        <picture>
          <source media="(max-width: 1050px)" srcSet="/company/india-dotted-small.svg" />
          <img src="/company/india-dotted.svg" width={680} height={456}
            loading={loading} decoding="async" fetchPriority={loading === "lazy" ? "low" : "high"}
            alt={`Illustrative map of India${names}`} />
        </picture>
        <svg aria-hidden="true" viewBox="0 0 680 456" fill="none" focusable="false">
          <defs>
            <DotGrid />
            <DotGrid small />
            <g id="map-pin">
              <circle r={radius * 1.6} fill="#01264b" fillOpacity=".38" />
              <circle r={radius} fill="#ffdb77" stroke="#704821" strokeWidth="1.1" />
              <circle r={radius * .58} fill="#fffae9" />
            </g>
          </defs>
          {shape && <path className={styles.active} transform="scale(.25)" d={shape} />}
          {settings.showStates && !list && labels.map(({ name, x, y, line }) => (
            <g key={name}>
              <path d={line} className={styles.leader} />
              <text x={x} y={y} textAnchor={x < 340 ? "end" : "start"} dy=".32em"
                className={styles.area}>{name}</text>
            </g>
          ))}
          {settings.showPoints && points.map(([x, y], i) => (
            <use key={i} href="#map-pin" x={x} y={y} />
          ))}
        </svg>
      </div>
      {settings.showStates && list && (
        <ul className={styles.names}>
          {labels.map(({name}) => <li key={name}>{name}</li>)}
        </ul>
      )}
    </figure>
  );
}
