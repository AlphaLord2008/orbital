import type { Evidence } from './tiers';

const Check = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
    <path
      d="M3.5 8.5l3 3 6-7"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
/** Design-system tier marks: check in a circle (validated), ring and dot (tested), triangle (none). */
const CheckCircle = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
    <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.4" />
    <path
      d="M5.2 8.2l1.9 1.9 3.7-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
const RingDot = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
    <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.4" />
    <circle cx="8" cy="8" r="2.4" fill="currentColor" />
  </svg>
);
const Triangle = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
    <path
      d="M8 2.6l5.9 10.4H2.1z"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </svg>
);

export function TierBadge({ ev }: { ev: Evidence }) {
  const cls = ev.tier === 1 ? 'validated' : ev.tier === 2 ? 'tested' : 'unvalidated';
  return (
    <span className={`orb-tier orb-tier--${cls}`} data-tier={ev.tier}>
      {ev.tier === 1 ? <CheckCircle /> : ev.tier === 2 ? <RingDot /> : <Triangle />}
      {ev.label}
      {ev.id ? <span className="orb-tier__id">{ev.id}</span> : null}
    </span>
  );
}

export function StatusDone({ text }: { text: string }) {
  return (
    <span className="orb-status orb-status--done">
      <Check />
      {text}
    </span>
  );
}
