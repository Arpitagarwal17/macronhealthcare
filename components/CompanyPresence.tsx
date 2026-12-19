import styles from "./CompanyPresence.module.css";

// Sample district centres, projected into the same 680 x 456 frame as india-dotted.svg.
// Source geometry: Survey of India via DataMeet, https://github.com/ramSeraph/indian_admin_boundaries/releases/tag/districts
type Region = {
  name: string;
  label: [number, number];
  line: string;
  points: [string, number, number][];
};

const regions: Region[] = [
  {
    name: "Jammu & Kashmir", label: [202, 58], line: "M214 58H277",
    points: [["Srinagar", 277.3, 58.2], ["Jammu", 274.9, 76.2]],
  },
  {
    name: "Rajasthan", label: [133, 125], line: "M145 125H177L204 152.7H217.4",
    points: [
      ["Ajmer", 268.6, 166.4], ["Alwar", 294, 148.4], ["Barmer", 223.4, 171.6],
      ["Bharatpur", 303.2, 156.6], ["Bikaner", 249.2, 139.1], ["Churu", 269.6, 137.6],
      ["Sri Ganganagar", 255.8, 122.5], ["Jaipur", 282.1, 156.9], ["Jaisalmer", 217.4, 152.7],
      ["Jalore", 232.7, 180.9], ["Jodhpur", 242.4, 158.5], ["Kota", 285.9, 182.8],
      ["Nagaur", 261.4, 155], ["Pali", 251.2, 173.3], ["Pratapgarh", 265.1, 197.1],
      ["Sawai Madhopur", 291.6, 167.7], ["Udaipur", 252.2, 191.2],
    ],
  },
  {
    name: "Uttar Pradesh", label: [493, 53], line: "M481 53H439L352 160",
    points: [
      ["Bareilly", 332.6, 137.7], ["Gorakhpur", 384.9, 162.8], ["Lucknow", 351.9, 160.2],
      ["Meerut", 311, 129.3], ["Varanasi", 379, 180.3],
    ],
  },
  {
    name: "Bihar", label: [544, 97], line: "M532 97H504L440 173.6",
    points: [
      ["Darbhanga", 421.6, 170.3], ["Gopalganj", 398.7, 165.6], ["Kaimur", 388.5, 185.7],
      ["Patna", 407.3, 178.5], ["Purnia", 440, 173.6],
    ],
  },
  {
    name: "Maharashtra", label: [150, 266], line: "M162 266H235.5",
    points: [
      ["Mumbai City", 235.5, 265.5], ["Nagpur", 325.3, 238], ["Nanded", 303.8, 266],
      ["Nashik", 254, 248.7], ["Pune", 252.7, 272],
    ],
  },
  {
    name: "Goa", label: [161, 332], line: "M173 332H206L230 313.6H249.5",
    points: [["North Goa", 249.5, 313.6]],
  },
];

export default function CompanyPresence() {
  return (
    <div className={styles.art} role="img"
      aria-label="Illustrative map of India highlighting Jammu & Kashmir, Rajasthan, Uttar Pradesh, Bihar, Maharashtra and Goa">
      <picture>
        <source media="(max-width: 1050px)" srcSet="/company/india-dotted-small.svg" />
        <img src="/company/india-dotted.svg" alt="" width={680} height={456} />
      </picture>
      <svg aria-hidden="true" viewBox="0 0 680 456" fill="none" focusable="false">
        {regions.map(({ name, label: [x, y], line, points }) => (
          <g key={name}>
            <path d={line} className={styles.leader} />
            <text x={x} y={y} textAnchor={x < 340 ? "end" : "start"}
              dy=".32em" className={styles.area}>{name}</text>
            {points.map(([place, cx, cy]) => (
              <g key={place} transform={`translate(${cx} ${cy})`}>
                <circle r="7" fill="#01264b" fillOpacity=".38" />
                <circle r="4.25" fill="#ffdb77" stroke="#704821" strokeWidth="1.1" />
                <circle r="2.45" fill="#fffae9" />
              </g>
            ))}
          </g>
        ))}
      </svg>
    </div>
  );
}
