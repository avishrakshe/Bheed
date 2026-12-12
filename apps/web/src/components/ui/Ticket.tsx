import type { ReactNode } from 'react';
import styles from './ui.module.css';

/** A railway-ticket card with a perforated stub. */
export function Ticket({
  eyebrow,
  title,
  rows,
  stub,
  tone = 'paper',
  footer,
}: {
  eyebrow: string;
  title: ReactNode;
  rows: { label: string; value: ReactNode }[];
  stub?: ReactNode;
  tone?: 'paper' | 'yellow' | 'red' | 'ink';
  footer?: ReactNode;
}) {
  return (
    <article className={`${styles.ticket} ${styles[`ticket_${tone}`]}`}>
      <div className={styles.ticketMain}>
        <p className={styles.ticketEyebrow}>{eyebrow}</p>
        <div className={styles.ticketTitle}>{title}</div>
        <dl className={styles.ticketRows}>
          {rows.map((row) => (
            <div key={row.label} className={styles.ticketRow}>
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
        {footer}
      </div>
      {stub ? (
        <div className={styles.ticketStub} aria-hidden="true">
          {stub}
        </div>
      ) : null}
    </article>
  );
}
