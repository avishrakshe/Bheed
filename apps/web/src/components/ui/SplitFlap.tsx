import styles from './ui.module.css';

/**
 * Railway departure-board digits. Each character sits on its own tile; changing the text
 * re-mounts the tile so it flips in (CSS only, disabled for reduced motion).
 */
export function SplitFlap({
  text,
  label,
  size = 'md',
}: {
  text: string;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  return (
    <span
      className={`${styles.flap} ${styles[`flap_${size}`]}`}
      role="img"
      aria-label={label ?? text}
    >
      {[...text].map((char, i) =>
        char === ' ' ? (
          <span key={`gap-${i}`} className={styles.flapGap} aria-hidden="true" />
        ) : (
          <span key={`${i}-${char}`} className={styles.flapTile} aria-hidden="true">
            {char}
          </span>
        ),
      )}
    </span>
  );
}
