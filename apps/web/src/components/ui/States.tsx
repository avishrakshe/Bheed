import styles from './ui.module.css';

export function Loading({ label, lines = 3 }: { label: string; lines?: number }) {
  return (
    <div className={styles.loading} role="status" aria-live="polite">
      <span className="visually-hidden">{label}</span>
      {Array.from({ length: lines }, (_, i) => (
        <span
          key={i}
          className={styles.skeleton}
          style={{ width: `${92 - i * 18}%` }}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

export function ErrorState({
  message,
  retryLabel,
  onRetry,
}: {
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
}) {
  return (
    <div className={styles.error} role="alert">
      <p>{message}</p>
      {onRetry && retryLabel ? (
        <button type="button" className="btn" onClick={onRetry}>
          {retryLabel}
        </button>
      ) : null}
    </div>
  );
}

export function Empty({ message }: { message: string }) {
  return <p className={styles.empty}>{message}</p>;
}
