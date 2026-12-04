import type { SVGProps } from 'react';

const base = (p: SVGProps<SVGSVGElement>) => ({
  viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, ...p,
});

export const I = {
  lane: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M4 3v18M20 3v18M12 4v3M12 10.5v3M12 17v3" /></svg>,
  plus: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M12 5v14M5 12h14" /></svg>,
  cash: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><rect x="2.5" y="6" width="19" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6 9.5v.01M18 14.5v.01" /></svg>,
  drop: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M12 3c3.5 4.6 6 7.9 6 11a6 6 0 0 1-12 0c0-3.1 2.5-6.4 6-11z" /></svg>,
  chart: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>,
  list: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" /></svg>,
  users: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" /></svg>,
  tag: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z" /><circle cx="7.5" cy="7.5" r="1.5" /></svg>,
  gift: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><rect x="3" y="8" width="18" height="4" /><path d="M5 12v9h14v-9M12 8v13M12 8S10.5 3 8 3.5 7 8 12 8zM12 8s1.5-5 4-4.5S17 8 12 8z" /></svg>,
  gear: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z" /></svg>,
  whatsapp: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4z" /><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-2-2l.8-1-1-2z" /></svg>,
  check: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M4 12.5l5 5L20 6.5" /></svg>,
  x: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M6 6l12 12M18 6L6 18" /></svg>,
  print: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2" /><rect x="6" y="14" width="12" height="7" /></svg>,
  key: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><circle cx="7.5" cy="15.5" r="4.5" /><path d="M10.7 12.3L21 2M17 6l3 3M14.5 8.5l2.5 2.5" /></svg>,
  menu: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M3 6h18M3 12h18M3 18h18" /></svg>,
  search: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>,
  star: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.5 2.9 1-6.1L3.2 9.5l6.1-.9z" /></svg>,
  clock: (p: SVGProps<SVGSVGElement>) => <svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>,
};

/** Siluetas laterales dibujadas a mano para cada tipo de unidad. */
export function VehicleIcon({ kind, ...p }: { kind: string } & SVGProps<SVGSVGElement>) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  const wheels = (a: number, b: number) => (
    <>
      <circle cx={a} cy="25" r="4" {...common} fill="var(--card)" />
      <circle cx={b} cy="25" r="4" {...common} fill="var(--card)" />
    </>
  );
  const paths: Record<string, JSX.Element> = {
    moto: (<><path d="M14 25h12l5-9h6M26 25l-4-9h-5M33 12h5" {...common} />{wheels(14, 40)}</>),
    compact: (<><path d="M9 25H6v-6l4-6h17l7 6h6v6h-3M18 25h12" {...common} /><path d="M12 13l-2 6h22" {...common} />{wheels(14, 34)}</>),
    sedan: (<><path d="M8 25H4v-5l5-2 6-6h14l8 6 7 1v6h-4M18 25h14" {...common} /><path d="M15 12l-2 6h22" {...common} />{wheels(13, 36)}</>),
    suv: (<><path d="M8 25H4v-8l3-7h22l7 7 7 1v7h-3M18 25h14" {...common} /><path d="M10 10l-1 7h27" {...common} />{wheels(13, 36)}</>),
    pickup: (<><path d="M8 25H3v-7h21v-8h9l6 8h5v7h-3M18 25h15" {...common} /><path d="M24 18h20" {...common} />{wheels(13, 37)}</>),
    van: (<><path d="M8 25H4V9h29l8 8h3v8h-3M18 25h15" {...common} /><path d="M33 9v8h8M12 9v8M22 9v8" {...common} />{wheels(13, 37)}</>),
  };
  return (
    <svg viewBox="0 0 48 32" {...p}>
      <path d="M2 29.5h44" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 3" opacity=".45" />
      {paths[kind] ?? paths.sedan}
    </svg>
  );
}
