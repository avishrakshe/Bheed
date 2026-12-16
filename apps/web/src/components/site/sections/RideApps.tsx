import { ArrowUpRight, Bike, Bus, Car, TrainFront, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import styles from '../site.module.css';
import ride from '../rides.module.css';

interface RideApp {
  app: string;
  /** Which of Bheed's suggestions shows the button. */
  when: string;
  body: string;
  /** The button as it appears on the app's ticket. */
  action: string;
  sub: string;
  icon: LucideIcon;
  tone: 'red' | 'uber' | 'rapido';
  where: string;
}

const APPS: RideApp[] = [
  {
    app: 'Where Is My Train',
    when: 'Local train',
    body: 'Bheed picks the hour and the station. Where Is My Train shows the next locals from it, with live running status, even offline.',
    action: 'Live trains from Dadar',
    sub: 'Where Is My Train',
    icon: TrainFront,
    tone: 'red',
    where: 'Every Mumbai local line',
  },
  {
    app: 'Chalo',
    when: 'City bus',
    body: 'Board at the stop Bheed names, and see where your BEST bus is right now before you walk out of the door.',
    action: 'Live BEST buses from Andheri Stn (E)',
    sub: 'Chalo',
    icon: Bus,
    tone: 'red',
    where: 'BEST buses, Mumbai',
  },
  {
    app: 'Uber',
    when: 'Cab or auto',
    body: 'One tap opens Uber with your pickup and drop already filled in, at the quiet time Bheed found. Just confirm.',
    action: 'Book this ride',
    sub: 'Uber · pickup and drop filled in',
    icon: Car,
    tone: 'uber',
    where: 'Every city in Bheed',
  },
  {
    app: 'Rapido',
    when: 'Bike, scooter or auto',
    body: 'No scooter of your own? Take the same ride as a Rapido bike taxi, or book an auto when the roads are clear.',
    action: 'No scooter? Book a bike taxi',
    sub: 'Rapido',
    icon: Bike,
    tone: 'rapido',
    where: 'Every city in Bheed',
  },
];

/** The hand-offs from a Bheed suggestion to the apps people already ride with (new in 1.3). */
export function RideApps() {
  return (
    <section
      id="rides"
      className={`${styles.section} ${styles.light} ${ride.rides}`}
      aria-labelledby="rides-title"
    >
      <div className={ride.head}>
        <p className={ride.kicker}>New in version 1.3</p>
        <h2 id="rides-title" className={styles.title}>
          Ride it with the apps you already use.
        </h2>
        <p className={styles.lede}>
          Bheed tells you when to go and which way. Then one tap on the ticket hands the trip to the
          app that runs it: live trains, live buses, or a cab and bike taxi ready to book.
        </p>
      </div>

      <ul className={ride.grid}>
        {APPS.map(({ app, when, body, action, sub, icon: Icon, tone, where }) => (
          <li key={app} className={ride.card}>
            <p className={ride.when}>
              <Icon size={18} strokeWidth={2} aria-hidden="true" />
              {when}
            </p>
            <h3 className={ride.app}>{app}</h3>
            <p className={ride.body}>{body}</p>
            {/* The button exactly as the ticket in the app shows it. */}
            <div className={ride.button} aria-hidden="true">
              <span className={ride.icon} data-tone={tone}>
                <Icon size={18} strokeWidth={2} />
              </span>
              <span className={ride.text}>
                <b>{action}</b>
                <small>{sub}</small>
              </span>
              <ArrowUpRight size={18} strokeWidth={2} />
            </div>
            <p className={ride.where}>{where}</p>
          </li>
        ))}
      </ul>

      <div className={ride.foot}>
        <p>
          <b>Now across the Mumbai region:</b> Thane, Navi Mumbai, Vasai–Virar, Kalyan, Powai and
          IIT Bombay, from Virar to Churchgate and Kalyan to Panvel. Bheed only opens these apps; it
          never books or pays for you.
        </p>
        <Link href="/app/" className={`${styles.btn} ${styles.btnRed}`}>
          Plan a trip <span aria-hidden="true">→</span>
        </Link>
      </div>
    </section>
  );
}
