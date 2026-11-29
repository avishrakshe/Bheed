import { awsRuntime } from './runtime';
import { refreshWeather } from './weather';

const runtime = awsRuntime();

/** EventBridge Scheduler target, every 30 minutes: rain forecast + holidays into DynamoDB. */
export async function handler(): Promise<{ updated: string[] }> {
  return { updated: await refreshWeather(runtime.store, runtime.log, runtime.now) };
}
