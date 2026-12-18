import Redis from 'ioredis';
import { Ratelimit } from '@upstash/ratelimit';
import { getUpstashRedis } from '@/lib/redis';

type Bucket = { count: number; resetAt: number };
const memoryStore = new Map<string, Bucket>();
const ephemeralCache = new Map();
const upstashLimiters = new Map<string, Ratelimit>();

function getUpstashLimiter(limit: number, windowMs: number): Ratelimit | null {
  const upstash = getUpstashRedis();
  if (!upstash) return null;

  const cacheKey = `${limit}:${windowMs}`;
  let limiter = upstashLimiters.get(cacheKey);
  if (!limiter) {
    const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
    limiter = new Ratelimit({
      redis: upstash,
      limiter: Ratelimit.slidingWindow(limit, `${windowSeconds} s`),
      prefix: 'otikon:rl',
      ephemeralCache,
      timeout: 2000,
    });
    upstashLimiters.set(cacheKey, limiter);
  }
  return limiter;
}

let redisClient: Redis | null = null;
function getRedis(): Redis | null {
  if (!process.env.REDIS_URL) return null;
  if (!redisClient) {
    try {
      redisClient = new Redis(process.env.REDIS_URL, {
        maxRetriesPerRequest: 1,
        lazyConnect: true,
      });
      redisClient.on('error', () => {});
    } catch {
      redisClient = null;
    }
  }
  return redisClient;
}

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  resetAt: number;
};

export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult> {
  const now = Date.now();
  const upstashLimiter = getUpstashLimiter(limit, windowMs);

  if (upstashLimiter) {
    try {
      const res = await upstashLimiter.limit(key);
      return {
        allowed: res.success,
        remaining: Math.max(0, res.remaining),
        resetAt: res.reset,
      };
    } catch {
      // Fall back to standard Redis or in-memory limiter if Upstash is temporarily unavailable
    }
  }

  const redis = getRedis();

  if (redis) {
    try {
      const redisKey = `rl:${key}`;
      const count = await redis.incr(redisKey);
      if (count === 1) {
        await redis.pexpire(redisKey, windowMs);
      }
      const ttl = await redis.pttl(redisKey);
      return {
        allowed: count <= limit,
        remaining: Math.max(0, limit - count),
        resetAt: now + (ttl > 0 ? ttl : windowMs),
      };
    } catch {
      // Fall back to in-memory limiter if Redis is unavailable
    }
  }

  // Prune expired buckets occasionally
  if (memoryStore.size > 5000) {
    for (const [k, v] of memoryStore.entries()) {
      if (v.resetAt <= now) memoryStore.delete(k);
    }
  }

  const existing = memoryStore.get(key);
  if (!existing || existing.resetAt <= now) {
    const bucket = { count: 1, resetAt: now + windowMs };
    memoryStore.set(key, bucket);
    return { allowed: true, remaining: Math.max(0, limit - 1), resetAt: bucket.resetAt };
  }

  existing.count += 1;
  return {
    allowed: existing.count <= limit,
    remaining: Math.max(0, limit - existing.count),
    resetAt: existing.resetAt,
  };
}

export function getClientIdentifier(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  return (forwarded?.split(',')[0] || realIp || 'unknown-client').trim();
}
