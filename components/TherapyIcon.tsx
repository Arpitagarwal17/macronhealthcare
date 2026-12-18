import type { TherapeuticArea } from "@/data/productMeta";

// Each illustration shares a 48-unit artboard and a single accent colour.
const accent = "var(--macron-teal)";
const drawings = {
  "Pain & Inflammation": (
    <>
      <path d="M7 7l11 10c2 2 1 5 4 7a5 5 0 0 0 8-4c5-1 6-8 1-10-3-1-5 1-7 0l-7-6M17 44l4-9c2-4 5-1 7-3 4-4-1-10-5-7-3-4-10-2-9 3 1 3 2 3 0 6l-5 7" />
      <path stroke={accent} d="M36 20l6-3m-7 9 7 1m-9 4 4 5M12 19l-5-1m8-3-3-4" />
    </>
  ),
  Antibiotics: (
    <>
      <g transform="rotate(-43 24 24)">
        <rect x="4" y="15" width="40" height="18" rx="9" />
        <path d="M24 15v18" />
        <path stroke={accent} d="M10 22c1-2 2-3 5-3h4M30 21h.1m3.9 4h.1m-4 2h.1m7-6h.1" strokeWidth="2.6" />
      </g>
    </>
  ),
  "Gastro & Liver": (
    <>
      <path d="M17 4v8c0 5 7 7 7 12 0 9-16 0-16 15v4m7 0v-3c0-4 5-4 9-3 10 2 19-7 19-18C43 8 34 4 28 9c-3 3-5 3-5-1V4" />
      <path d="M24 30c7 2 14-2 14-11m-3-5 2 1" stroke={accent} />
    </>
  ),
  "Neuro-Psychiatry": (
    <>
      <path d="M24 11a6 6 0 0 0-12 0v2c-5 0-8 5-6 10-5 5-1 13 4 13a7.1 7.1 0 0 0 14 1V11Zm0 0a6 6 0 0 1 12 0v2c5 0 8 5 6 10 5 5 1 13-4 13a7.1 7.1 0 0 1-14 1" />
      <path stroke={accent} d="M12 13c0 4 2 6 5 6M10 36c0-5 3-8 7-8m7-4c6 0 9-4 9-8m9 7c-4 0-6 2-6 5m-12 4c4 0 7 2 7 6" />
    </>
  ),
  "Vitamins & Supplements": (
    <>
      <rect x="12" y="4" width="24" height="8" rx="2" />
      <path d="M15 12v4l-4 3a5 5 0 0 0-2 4v16a4 4 0 0 0 4 4h22a4 4 0 0 0 4-4V23a5 5 0 0 0-2-4l-4-3v-4" />
      <path d="M24 22v13m-6.5-6.5h13" stroke={accent} strokeWidth="3.4" />
    </>
  ),
  Ayurvedic: (
    <>
      <path d="M6 42c8-13 15-19 27-26m-21 9C9 9 29 12 41 4c4 28-7 37-23 31" />
      <path stroke={accent} d="M21 26c4 1 7 1 11-1m-5-5v-4M9 35C4 30 3 24 5 18l6 3" />
    </>
  ),
  "Respiratory & Allergy": (
    <>
      <path d="M19 21V12c0-7-8 4-11 10C3 32 2 43 9 42l9-3c2-1 3-3 3-6v-6m8-6v-9c0-7 8 4 11 10 5 10 6 21-1 20l-9-3c-2-1-3-3-3-6v-6" />
      <path stroke={accent} d="M24 4v14l-10 9m10-9 10 9M17 24l-1 7m15-7 1 7" />
    </>
  ),
  Cardiovascular: (
    <>
      <path d="M7 27C-3 11 14-1 24 12 34-1 51 11 41 27c-3 5-9 11-17 16-5-3-9-7-12-10" />
      <path stroke={accent} d="M4 26h12l4-8 6 15 4-10 2 3h12" />
    </>
  ),
} satisfies Record<TherapeuticArea, React.ReactNode>;

export default function TherapyIcon({ area }: { area: TherapeuticArea }) {
  return (
    <svg
      aria-hidden="true"
      width="46"
      height="46"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {drawings[area]}
    </svg>
  );
}
