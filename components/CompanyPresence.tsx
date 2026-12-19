import regions from "@/data/indiaPresence.json";
import styles from "./CompanyPresence.module.css";

// The grid and the illustrative district centres use the same India NSF LCC projection.
// Source: https://github.com/ramSeraph/indian_admin_boundaries/releases/tag/districts
type MapSettings = { showStates: boolean; showPoints: boolean };

export default function CompanyPresence({ settings, loading = "eager" }: {
  settings: MapSettings;
  loading?: "eager" | "lazy";
}) {
  return (
    <figure className={styles.art}>
      <picture>
        <source media="(max-width: 1050px)" srcSet="/company/india-dotted-small.svg" />
        <img src="/company/india-dotted.svg" width={680} height={456}
          loading={loading} decoding="async" fetchPriority={loading === "lazy" ? "low" : "high"}
          alt={`Illustrative map of India highlighting ${regions.map(region => region.name).join(", ")}`} />
      </picture>
      <svg aria-hidden="true" viewBox="0 0 680 456" fill="none" focusable="false">
        {settings.showStates && regions.map(({ name, x, y, line }) => (
          <g key={name}>
            <path d={line} className={styles.leader} />
            <text x={x} y={y} textAnchor={x < 340 ? "end" : "start"} dy=".32em"
              className={styles.area}>{name}</text>
          </g>
        ))}
        {settings.showPoints && regions.flatMap(region => region.points).map(([cx, cy]) => (
          <g key={`${cx}-${cy}`} transform={`translate(${cx} ${cy})`}>
            <circle r="7" fill="#01264b" fillOpacity=".38" />
            <circle r="4.25" fill="#ffdb77" stroke="#704821" strokeWidth="1.1" />
            <circle r="2.45" fill="#fffae9" />
          </g>
        ))}
      </svg>
    </figure>
  );
}
