/* One stroke style for every icon. Decorative: always pair with text or an aria-label. */
const PATHS = {
  search:   <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.800-3.800" /></>,
  arrow:    <path d="M5 12h14M13 6l6 6-6 6" />,
  left:     <path d="m15 6-6 6 6 6" />,
  right:    <path d="m9 6 6 6-6 6" />,
  check:    <path d="m5 12.500 4.500 4.500L19 7.500" />,
  close:    <path d="M6 6l12 12M18 6 6 18" />,
  clock:    <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  minus:    <><circle cx="12" cy="12" r="9" /><path d="M8 12h8" /></>,
  plus:     <path d="M12 5v14M5 12h14" />,
  card:     <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h3" /></>,
  phone:    <><rect x="7" y="2.500" width="10" height="19" rx="2" /><path d="M11 18h2" /></>,
  store:    <path d="M4 10v10h16V10M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM10 20v-5h4v5" />,
  home:     <path d="M4 11l8-7 8 7v9H4zM10 20v-6h4v6" />,
};

export default function Icon({ name, size = 20 }) {
  return (
    <svg
      className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
