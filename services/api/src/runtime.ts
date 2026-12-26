import { reelsFromEnv } from './instagram';
import { liveRoadsFromEnv } from './liveRoads';
import { jsonLogger } from './log';
import { DynamoStore } from './store/dynamo';
import { amazonLocationTraffic, typicalTraffic } from './traffic';

/** Wiring for the deployed Lambdas, built once per container. */
export function awsRuntime() {
  const table = process.env.TABLE_NAME;
  if (!table) throw new Error('TABLE_NAME is not set');
  const now = () => new Date();
  const log = jsonLogger({ service: 'bheed-api' });
  const store = new DynamoStore(table);
  const traffic =
    process.env.TRAFFIC_PROVIDER === 'amazon'
      ? amazonLocationTraffic(store, log, now)
      : typicalTraffic;
  const reels = reelsFromEnv(process.env, { store, log, now });
  const liveRoads = liveRoadsFromEnv(process.env, { store, log, now });
  const analyticsKey = process.env.ANALYTICS_KEY?.trim() || undefined;
  return { store, log, now, traffic, reels, liveRoads, analyticsKey };
}
