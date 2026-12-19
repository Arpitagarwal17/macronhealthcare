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

// Draw the leaders behind the markers so each line ends at a highlighted point.
const regions = [
  { name: "Jammu & Kashmir", x: 213, y: 58, line: "M225 58H277.3" },
  { name: "Rajasthan", x: 138, y: 125, line: "M150 125H177L204 152.7H217.4" },
  { name: "Uttar Pradesh", x: 493, y: 53, line: "M481 53H439L351.9 160.2" },
  { name: "Bihar", x: 544, y: 97, line: "M532 97H504L440 173.6" },
  { name: "Madhya Pradesh", x: 478, y: 266, line: "M466 266H438L381.8 209.8H338.4" },
  { name: "Maharashtra", x: 154, y: 266, line: "M166 266H235.5" },
  { name: "Goa", x: 161, y: 332, line: "M173 332H206L230 313.6H249.5" },
];

export default function CompanyPresence({ loading = "eager" }: { loading?: "eager" | "lazy" }) {
  return (
    <figure className={styles.art}>
      <picture>
        <source media="(max-width: 1050px)" srcSet="/company/india-dotted-small.svg" />
        <img src="/company/india-dotted.svg" width={680} height={456}
          loading={loading} decoding="async" fetchPriority={loading === "lazy" ? "low" : "high"}
          alt={`Illustrative map of India highlighting ${regions.map(region => region.name).join(", ")}`} />
      </picture>
      <svg aria-hidden="true" viewBox="0 0 680 456" fill="none" focusable="false">
        {regions.map(({ name, x, y, line }) => (
          <g key={name}>
            <path d={line} className={styles.leader} />
            <text x={x} y={y} textAnchor={x < 340 ? "end" : "start"} dy=".32em"
              className={styles.area}>{name}</text>
          </g>
        ))}
        {points.map(([cx, cy]) => (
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
