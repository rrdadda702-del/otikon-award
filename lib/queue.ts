import { Queue } from 'bullmq';
import Redis from 'ioredis';
import { logInfo, logWarn } from './logger';

export const IMPORT_QUEUE_NAME = 'otikon-import-jobs';

export type ImportQueuePayload = {
  importJobId?: string;
  mode: 'seasonal' | 'movies' | 'ova_ona' | 'specials' | 'continuing' | 'full_2026' | 'characters_enrich' | 'mal_sync';
  season?: string;
  format?: string;
  maxPages?: number;
  adminId?: string;
};

let connection: Redis | null = null;
let queueInstance: Queue<ImportQueuePayload> | null = null;

export function getRedisConnection(): Redis | null {
  if (!process.env.REDIS_URL) return null;
  if (!connection) {
    connection = new Redis(process.env.REDIS_URL, {
      maxRetriesPerRequest: null,
      lazyConnect: true,
    });
    connection.on('error', (err) => {
      logWarn('redis.connection_error', { message: err.message });
    });
  }
  return connection;
}

export function getImportQueue(): Queue<ImportQueuePayload> | null {
  const redis = getRedisConnection();
  if (!redis) return null;
  if (!queueInstance) {
    queueInstance = new Queue<ImportQueuePayload>(IMPORT_QUEUE_NAME, { connection: redis });
  }
  return queueInstance;
}

export async function enqueueImportJob(payload: ImportQueuePayload): Promise<{ queued: boolean; driver: 'bullmq' | 'inline'; jobId?: string }> {
  const queue = getImportQueue();
  if (queue) {
    try {
      const job = await queue.add('import-run', payload, {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 50,
        removeOnFail: 50,
      });
      logInfo('queue.enqueued', { jobId: job.id, mode: payload.mode });
      return { queued: true, driver: 'bullmq', jobId: String(job.id) };
    } catch (err) {
      logWarn('queue.fallback_inline', { reason: err instanceof Error ? err.message : 'unknown' });
    }
  }
  return { queued: false, driver: 'inline' };
}
