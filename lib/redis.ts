import { Redis } from '@upstash/redis';

let cachedClient: Redis | null = null;

/**
 * Checks whether Upstash Redis REST credentials are configured in the environment.
 */
export function isUpstashRedisConfigured(): boolean {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  return Boolean(url && token);
}

/**
 * Returns a singleton `@upstash/redis` HTTP/REST client configured from environment variables,
 * or `null` when `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` are not yet set.
 */
export function getUpstashRedis(): Redis | null {
  if (!isUpstashRedisConfigured()) return null;
  if (!cachedClient) {
    cachedClient = Redis.fromEnv({
      enableAutoPipelining: true,
    });
  }
  return cachedClient;
}

export const redis = getUpstashRedis();
export { Redis };
