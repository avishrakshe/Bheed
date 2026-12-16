import { DEMO_URL, REPO_URL } from '@/lib/links';
import add from '../addons.module.css';
import { DownloadPanel } from '../Download';
import styles from '../site.module.css';

/** Get the Android app: the APK, how to install it, and a QR code for people on a computer. */
export function DownloadSection() {
  return (
    <section
      id="download"
      className={`${styles.section} ${styles.light} ${add.download}`}
      aria-labelledby="download-title"
    >
      <div className={add.downloadMain}>
        <p className={add.kicker}>Android app</p>
        <h2 id="download-title" className={styles.title}>
          Download the APK.
        </h2>
        <p className={styles.lede}>
          Put Bheed on your Android phone. Every forecast, plan and map, in your pocket.
        </p>
        <DownloadPanel />
      </div>
      <dl className={add.facts}>
        <div>
          <dt>New in 1.3</dt>
          <dd>
            The Mumbai region, from Virar to Panvel, and <a href="#rides">one-tap hand-offs</a> to
            Where Is My Train, Chalo, Uber and Rapido
          </dd>
        </div>
        <div>
          <dt>Price</dt>
          <dd>Free, with no ads</dd>
        </div>
        <div>
          <dt>Account</dt>
          <dd>None. No login, no phone number.</dd>
        </div>
        <div>
          <dt>Languages</dt>
          <dd>English, हिन्दी, मराठी, ગુજરાતી</dd>
        </div>
        <div>
          <dt>Where it comes from</dt>
          <dd>
            <a href={`${REPO_URL}/releases`}>GitHub releases</a>, built from the{' '}
            <a href={REPO_URL}>open source code</a>
          </dd>
        </div>
        <div>
          <dt>See it first</dt>
          <dd>
            <a href={DEMO_URL}>Watch the demo video</a>
          </dd>
        </div>
      </dl>
    </section>
  );
}
