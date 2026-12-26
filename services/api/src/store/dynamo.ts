import { ConditionalCheckFailedException, DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
  type QueryCommandOutput,
} from '@aws-sdk/lib-dynamodb';
import {
  addSlots,
  EMPTY_COUNTERS,
  epochSeconds,
  slotsBetween,
  type Counters,
  type SlotKey,
  type TrafficEstimate,
} from '@bheed/core';
import type { Claim, Platform, Stats, Store, ViewDay, WeatherRecord } from './types';

const COUNTER_FIELDS = Object.keys(EMPTY_COUNTERS) as (keyof Counters)[];
const STAT_FIELDS: (keyof Stats)[] = ['reports', 'plans', 'journeys'];

/**
 * Single-table layout (PK, SK, ttl):
 *   P#<targetId>   S#<slot>              counters seat/standing/packed/plans/views/assigned
 *   SLOT#<slot>    <targetId>            read index: targets with counters in that slot
 *   D#<deviceId>   R|P|A#<id>#<slot>     once-per-device markers;  RL#<minute> rate limit
 *   ROUTE#<hash>   S#<slot>              cached road estimate (10 min)
 *   META           WEATHER#<cityId>      rain by hour + holidays
 *   META           STATS                 global counters
 *   VIEWS#<web|app> <date>#T             page views + distinct visitors that day (kept)
 *   VIEWS#<web|app> <date>#P#<page>      views of one page that day (kept)
 */
export class DynamoStore implements Store {
  private readonly doc: DynamoDBDocumentClient;

  constructor(
    private readonly table: string,
    client: DynamoDBClient = new DynamoDBClient({}),
    private readonly now: () => Date = () => new Date(),
  ) {
    this.doc = DynamoDBDocumentClient.from(client, {
      marshallOptions: { removeUndefinedValues: true },
    });
  }

  private nowEpoch(): number {
    return epochSeconds(this.now());
  }

  private async get(pk: string, sk: string): Promise<Record<string, unknown> | null> {
    const { Item } = await this.doc.send(
      new GetCommand({ TableName: this.table, Key: { PK: pk, SK: sk }, ConsistentRead: true }),
    );
    if (!Item) return null;
    if (typeof Item.ttl === 'number' && Item.ttl <= this.nowEpoch()) return null;
    return Item;
  }

  async slotCounters(
    targetId: string,
    from: SlotKey,
    to: SlotKey,
  ): Promise<Map<SlotKey, Counters>> {
    const result = new Map<SlotKey, Counters>();
    let start: QueryCommandOutput['LastEvaluatedKey'];
    do {
      const page: QueryCommandOutput = await this.doc.send(
        new QueryCommand({
          TableName: this.table,
          KeyConditionExpression: 'PK = :pk AND SK BETWEEN :from AND :to',
          FilterExpression: 'attribute_not_exists(#ttl) OR #ttl > :now',
          ExpressionAttributeNames: { '#ttl': 'ttl' },
          ExpressionAttributeValues: {
            ':pk': `P#${targetId}`,
            ':from': `S#${from}`,
            ':to': `S#${to}`,
            ':now': this.nowEpoch(),
          },
          ExclusiveStartKey: start,
        }),
      );
      for (const item of page.Items ?? []) {
        const counters = { ...EMPTY_COUNTERS };
        for (const field of COUNTER_FIELDS) counters[field] = Number(item[field] ?? 0);
        result.set(String(item.SK).slice(2), counters);
      }
      start = page.LastEvaluatedKey;
    } while (start);
    return result;
  }

  /**
   * A city has a couple of hundred places and lines, and most have no counters. The per-slot index
   * says which do, so a map costs one small query per slot instead of one per target.
   */
  async slotCountersMany(
    targetIds: readonly string[],
    from: SlotKey,
    to: SlotKey,
  ): Promise<Map<string, Map<SlotKey, Counters>>> {
    const result = new Map(targetIds.map((id) => [id, new Map<SlotKey, Counters>()]));
    const slots = Array.from({ length: Math.max(0, slotsBetween(from, to) + 1) }, (_, i) =>
      addSlots(from, i),
    );
    const active = new Set((await Promise.all(slots.map((s) => this.targetsIn(s)))).flat());
    await Promise.all(
      targetIds
        .filter((id) => active.has(id))
        .map(async (id) => result.set(id, await this.slotCounters(id, from, to))),
    );
    return result;
  }

  /** Ids of the targets that have counters in a slot, from the read index. */
  private async targetsIn(slot: SlotKey): Promise<string[]> {
    const ids: string[] = [];
    let start: QueryCommandOutput['LastEvaluatedKey'];
    do {
      const page: QueryCommandOutput = await this.doc.send(
        new QueryCommand({
          TableName: this.table,
          KeyConditionExpression: 'PK = :pk',
          ExpressionAttributeValues: { ':pk': `SLOT#${slot}` },
          ExclusiveStartKey: start,
        }),
      );
      for (const item of page.Items ?? []) ids.push(String(item.SK));
      start = page.LastEvaluatedKey;
    } while (start);
    return ids;
  }

  async addCounters(
    targetId: string,
    slot: SlotKey,
    delta: Partial<Counters>,
    ttl: number,
  ): Promise<void> {
    const fields = COUNTER_FIELDS.filter((f) => (delta[f] ?? 0) !== 0);
    if (fields.length === 0) return;
    // Index first: an indexed target without counters is harmless, the reverse would be hidden.
    await this.doc.send(
      new PutCommand({
        TableName: this.table,
        Item: { PK: `SLOT#${slot}`, SK: targetId, ttl },
      }),
    );
    await this.doc.send(
      new UpdateCommand({
        TableName: this.table,
        Key: { PK: `P#${targetId}`, SK: `S#${slot}` },
        UpdateExpression: `ADD ${fields.map((f) => `#${f} :${f}`).join(', ')} SET #ttl = :ttl`,
        ExpressionAttributeNames: {
          '#ttl': 'ttl',
          ...Object.fromEntries(fields.map((f) => [`#${f}`, f])),
        },
        ExpressionAttributeValues: {
          ':ttl': ttl,
          ...Object.fromEntries(fields.map((f) => [`:${f}`, delta[f]])),
        },
      }),
    );
  }

  async claim(deviceId: string, key: string, value: string, ttl: number): Promise<Claim> {
    try {
      await this.doc.send(
        new PutCommand({
          TableName: this.table,
          Item: { PK: `D#${deviceId}`, SK: key, value, ttl },
          ConditionExpression: 'attribute_not_exists(PK) OR #ttl <= :now',
          ExpressionAttributeNames: { '#ttl': 'ttl' },
          ExpressionAttributeValues: { ':now': this.nowEpoch() },
        }),
      );
      return { fresh: true, value };
    } catch (error) {
      if (!(error instanceof ConditionalCheckFailedException)) throw error;
      const existing = await this.get(`D#${deviceId}`, key);
      return { fresh: false, value: String(existing?.value ?? value) };
    }
  }

  async hit(deviceId: string, window: string, ttl: number): Promise<number> {
    const { Attributes } = await this.doc.send(
      new UpdateCommand({
        TableName: this.table,
        Key: { PK: `D#${deviceId}`, SK: `RL#${window}` },
        UpdateExpression: 'ADD #hits :one SET #ttl = :ttl',
        ExpressionAttributeNames: { '#hits': 'hits', '#ttl': 'ttl' },
        ExpressionAttributeValues: { ':one': 1, ':ttl': ttl },
        ReturnValues: 'UPDATED_NEW',
      }),
    );
    return Number(Attributes?.hits ?? 1);
  }

  async getRoute(hash: string, slot: SlotKey): Promise<TrafficEstimate | null> {
    const item = await this.get(`ROUTE#${hash}`, `S#${slot}`);
    return item ? (item.estimate as TrafficEstimate) : null;
  }

  async putRoute(
    hash: string,
    slot: SlotKey,
    estimate: TrafficEstimate,
    ttl: number,
  ): Promise<void> {
    await this.doc.send(
      new PutCommand({
        TableName: this.table,
        Item: { PK: `ROUTE#${hash}`, SK: `S#${slot}`, estimate, ttl },
      }),
    );
  }

  async getWeather(cityId: string): Promise<WeatherRecord | null> {
    const item = await this.get('META', `WEATHER#${cityId}`);
    return item ? (item.record as WeatherRecord) : null;
  }

  async putWeather(cityId: string, record: WeatherRecord, ttl: number): Promise<void> {
    await this.doc.send(
      new PutCommand({
        TableName: this.table,
        Item: { PK: 'META', SK: `WEATHER#${cityId}`, record, ttl },
      }),
    );
  }

  async getCache<T>(key: string): Promise<T | null> {
    const item = await this.get('META', `CACHE#${key}`);
    return item ? (item.value as T) : null;
  }

  async putCache<T>(key: string, value: T, ttl: number): Promise<void> {
    await this.doc.send(
      new PutCommand({
        TableName: this.table,
        Item: { PK: 'META', SK: `CACHE#${key}`, value, ttl },
      }),
    );
  }

  async getStats(): Promise<Stats> {
    const item = await this.get('META', 'STATS');
    return {
      reports: Number(item?.reports ?? 0),
      plans: Number(item?.plans ?? 0),
      journeys: Number(item?.journeys ?? 0),
    };
  }

  async addStats(delta: Partial<Stats>): Promise<void> {
    const fields = STAT_FIELDS.filter((f) => (delta[f] ?? 0) !== 0);
    if (fields.length === 0) return;
    await this.doc.send(
      new UpdateCommand({
        TableName: this.table,
        Key: { PK: 'META', SK: 'STATS' },
        UpdateExpression: `ADD ${fields.map((f) => `#${f} :${f}`).join(', ')}`,
        ExpressionAttributeNames: Object.fromEntries(fields.map((f) => [`#${f}`, f])),
        ExpressionAttributeValues: Object.fromEntries(fields.map((f) => [`:${f}`, delta[f]])),
      }),
    );
  }

  async addView(platform: Platform, date: string, page: string, visitors: number): Promise<void> {
    const pk = `VIEWS#${platform}`;
    await Promise.all([
      this.doc.send(
        new UpdateCommand({
          TableName: this.table,
          Key: { PK: pk, SK: `${date}#T` },
          UpdateExpression: 'ADD #views :one, #visitors :visitors',
          ExpressionAttributeNames: { '#views': 'views', '#visitors': 'visitors' },
          ExpressionAttributeValues: { ':one': 1, ':visitors': visitors },
        }),
      ),
      this.doc.send(
        new UpdateCommand({
          TableName: this.table,
          Key: { PK: pk, SK: `${date}#P#${page}` },
          UpdateExpression: 'ADD #views :one',
          ExpressionAttributeNames: { '#views': 'views' },
          ExpressionAttributeValues: { ':one': 1 },
        }),
      ),
    ]);
  }

  async viewDays(platform: Platform, from: string, to: string): Promise<ViewDay[]> {
    const days = new Map<string, ViewDay>();
    const day = (date: string): ViewDay => {
      let found = days.get(date);
      if (!found) days.set(date, (found = { date, views: 0, visitors: 0, pages: {} }));
      return found;
    };
    let start: QueryCommandOutput['LastEvaluatedKey'];
    do {
      const page: QueryCommandOutput = await this.doc.send(
        new QueryCommand({
          TableName: this.table,
          KeyConditionExpression: 'PK = :pk AND SK BETWEEN :from AND :to',
          ExpressionAttributeValues: {
            ':pk': `VIEWS#${platform}`,
            ':from': `${from}#`,
            ':to': `${to}#~`,
          },
          ExclusiveStartKey: start,
        }),
      );
      for (const item of page.Items ?? []) {
        const sk = String(item.SK);
        const entry = day(sk.slice(0, 10));
        if (sk.slice(10, 12) === '#T') {
          entry.views = Number(item.views ?? 0);
          entry.visitors = Number(item.visitors ?? 0);
        } else if (sk.slice(10, 13) === '#P#') {
          entry.pages[sk.slice(13)] = Number(item.views ?? 0);
        }
      }
      start = page.LastEvaluatedKey;
    } while (start);
    return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
  }
}
