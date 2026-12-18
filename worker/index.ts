import 'dotenv/config';
import { Worker } from 'bullmq';
import { IMPORT_QUEUE_NAME, getRedisConnection, type ImportQueuePayload } from '../lib/queue';
import { runAnimeImportJob } from '../lib/importer';
import { logError, logInfo } from '../lib/logger';

const connection = getRedisConnection();

if (!connection) {
  logInfo('worker.skipped', { reason: 'REDIS_URL is not configured. Inline import mode is active in API.' });
  process.exit(0);
}

const worker = new Worker<ImportQueuePayload>(
  IMPORT_QUEUE_NAME,
  async (job) => {
    logInfo('worker.job_started', { jobId: job.id, data: job.data });
    await runAnimeImportJob({
      mode: job.data.mode === 'characters_enrich' || job.data.mode === 'mal_sync' ? 'full_2026' : job.data.mode,
      season: job.data.season,
      format: job.data.format,
      maxPages: job.data.maxPages,
      existingJobId: job.data.importJobId,
      includeRichDetails: true,
    });
    logInfo('worker.job_finished', { jobId: job.id });
  },
  { connection }
);

worker.on('failed', (job, err) => {
  logError('worker.job_failed', err, { jobId: job?.id });
});

logInfo('worker.listening', { queue: IMPORT_QUEUE_NAME });
