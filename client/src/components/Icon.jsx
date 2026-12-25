const paths = {
  bell: 'M18 9a6 6 0 0 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8ZM10 20a2.25 2.25 0 0 0 4 0',
  import: 'M12 3v12m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  plus: 'M12 5v14M5 12h14',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z',
  close: 'm6 6 12 12M6 18 18 6',
  copy: 'M9 9h11v11H9ZM5 15H4V4h11v1',
  edit: 'm4 16-1 5 5-1L21 7l-4-4L4 16Zm10-10 4 4',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  user: 'M15.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0ZM5 20a7 6 0 0 1 14 0',
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  external: 'M6 18 18 6M7 6h11v11',
  high: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 7v6m0 4v.1',
  medium: 'M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3ZM12 10v4m0 3v.1',
  low: 'M12 2q5 3 9 3c0 9-1 13-9 17C4 18 3 14 3 5q4 0 9-3Zm-4 10 3 3 5-6',
  payments: 'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM2 10h20M6 15h4',
  login: 'M7 10V7a5 5 0 0 1 10 0v3M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2Zm6 4v3',
  backups: 'M20 6c0 5-16 5-16 0s16-5 16 0Zm0 0v12c0 5-16 5-16 0V6m0 6c0 5 16 5 16 0',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
  'email alerts': 'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM2 7l10 7L22 7',
  deployments: 'M6 13C8 5 15 2 21 3c1 6-2 13-10 15ZM8 9 4 10l-2 4 5-1m8 3-1 4-4 2 1-5m6-9a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0ZM6 17l-3 4 4-2',
  flask: 'M8 3h8M10 3v7L4 19q-1 2 1.5 2h13q2.5 0 1.5-2l-6-9V3M7.5 14h9',
  code: 'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
  puzzle: 'M4 4h5a3 3 0 1 1 6 0h5v5a3 3 0 1 1 0 6v5h-5a3 3 0 1 0-6 0H4v-5a3 3 0 1 0 0-6Z',
  window: 'M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM2 10h20M6 7h.1M10 7h.1',
  server: 'M3 4h18v6H3ZM3 14h18v6H3ZM7 7h.1M7 17h.1M12 10v4',
  terminal: 'M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM6 9l3 3-3 3m6 0h5',
  database: 'M3 6a9 3.5 0 1 0 18 0 9 3.5 0 1 0-18 0Zm0 0v12a9 3.5 0 0 0 18 0V6M3 12a9 3.5 0 0 0 18 0M7 11.8h.1M7 17.8h.1',
  folder: 'M2 6q0-2 2-2h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2Z',
};

export default function Icon({ name, size = 18 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d={Object.hasOwn(paths, name) ? paths[name] : paths.folder} />
    </svg>
  );
}
