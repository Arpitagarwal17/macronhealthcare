import styles from "./CompanyPresence.module.css";

// Illustrative points in the 680 x 456 viewBox shared by both dot grids.
// Geometry: Survey of India via DataMeet, https://github.com/ramSeraph/indian_admin_boundaries/releases/tag/districts
const points = [
  [277.3, 58.2], [274.9, 76.2], [268.6, 166.4], [294, 148.4], [223.4, 171.6],
  [303.2, 156.6], [249.2, 139.1], [269.6, 137.6], [255.8, 122.5], [282.1, 156.9],
  [217.4, 152.7], [232.7, 180.9], [242.4, 158.5], [285.9, 182.8], [261.4, 155],
  [251.2, 173.3], [265.1, 197.1], [291.6, 167.7], [252.2, 191.2], [332.6, 137.7],
  [384.9, 162.8], [351.9, 160.2], [311, 129.3], [379, 180.3], [421.6, 170.3],
  [398.7, 165.6], [388.5, 185.7], [407.3, 178.5], [440, 173.6], [235.5, 265.5],
  [325.3, 238], [303.8, 266], [254, 248.7], [252.7, 272], [249.5, 313.6],
  [302.6, 205.9], [314.3, 170.7], [279.8, 215.7], [338.4, 209.8],
] as const;

export default function CompanyPresence({ framed = false }: { framed?: boolean }) {
  return (
    <figure className={framed ? styles.panel : styles.art}>
      <picture>
        <source media="(max-width: 1050px)" srcSet="/company/india-dotted-small.svg" />
        <img src="/company/india-dotted.svg" width={680} height={456}
          loading={framed ? "lazy" : "eager"} decoding="async" fetchPriority={framed ? "low" : "high"}
          alt="Illustrative dotted map of India with highlighted locations" />
      </picture>
      <svg aria-hidden="true" viewBox="0 0 680 456" fill="none" focusable="false">
        {points.map(([cx, cy]) => (
          <g key={`${cx}-${cy}`} transform={`translate(${cx} ${cy})`}>
            <circle r="7" fill="#01264b" fillOpacity=".38" />
            <circle r="4.25" fill="#ffdb77" stroke="#704821" strokeWidth="1.1" />
            <circle r="2.45" fill="#fffae9" />
          </g>
        ))}
      </svg>
      <figcaption className={styles.label}>Our presence</figcaption>
    </figure>
  );
}
