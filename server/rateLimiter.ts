import type { Request } from 'express';

/**
 * Free-tier in-memory API usage & concurrency guard for POST /api/chat.
 *
 * IMPORTANT ARCHITECTURAL NOTE:
 * Because this project stays strictly on the free tier without Redis or paid
 * external stores, counters live in process memory per server instance.
 * On Cloud Run with multiple autoscaled instances, this protects each instance
 * independently and is NOT a globally shared counter across all instances.
 */

export interface RateLimiterConfig {
  maxRequestsPerMinutePerIp: number;
  windowMs: number;
  maxConcurrentPerIp: number;
  maxGlobalConcurrent: number;
  duplicateWindowMs: number;
  maxIdenticalMessagesInWindow: number;
}

export const DEFAULT_CHAT_RATE_LIMITER_CONFIG: RateLimiterConfig = {
  maxRequestsPerMinutePerIp: 15, // ~10 to 20 messages/min per IP (NAT-friendly)
  windowMs: 60_000,
  maxConcurrentPerIp: 2,
  maxGlobalConcurrent: 8,
  duplicateWindowMs: 15_000,
  maxIdenticalMessagesInWindow: 3,
};

export type RateLimitBlockReason =
  | 'rate_limit_ip'
  | 'duplicate_burst'
  | 'concurrency_ip'
  | 'concurrency_global';

export type RateLimitAcquireResult =
  | { ok: true; release: () => void }
  | {
      ok: false;
      reason: RateLimitBlockReason;
      retryAfterSeconds: number;
    };

function isPrivateOrLoopbackIp(ip: string): boolean {
  const cleaned = ip.replace(/^::ffff:/, '').trim();
  if (!cleaned) return true;
  if (cleaned === '::1' || cleaned === '127.0.0.1' || cleaned.startsWith('127.')) return true;
  if (cleaned.startsWith('10.') || cleaned.startsWith('192.168.')) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(cleaned)) return true;
  if (cleaned.startsWith('fc') || cleaned.startsWith('fd') || cleaned.startsWith('fe80:')) {
    return true;
  }
  return false;
}

/**
 * Carefully resolves the client IP without blindly trusting client-spoofed
 * leftmost X-Forwarded-For entries:
 * - If the direct TCP peer (socket.remoteAddress) is NOT a private/loopback proxy,
 *   use socket.remoteAddress directly and ignore X-Forwarded-For completely.
 * - When running behind a reverse proxy (e.g. Cloud Run / GFE), read from the RIGHT
 *   side of X-Forwarded-For (appended by the trusted platform edge, not the client).
 */
export function extractClientIp(
  req: Pick<Request, 'headers' | 'socket'>
): string {
  const remote = String(req.socket?.remoteAddress ?? '').replace(/^::ffff:/, '').trim();

  if (remote && !isPrivateOrLoopbackIp(remote)) {
    return remote;
  }

  const forwardedHeader = req.headers?.['x-forwarded-for'];
  const rawForwarded = Array.isArray(forwardedHeader)
    ? forwardedHeader.join(',')
    : typeof forwardedHeader === 'string'
    ? forwardedHeader
    : '';

  if (rawForwarded) {
    const hops = rawForwarded
      .split(',')
      .map((part) => part.trim().replace(/^::ffff:/, ''))
      .filter((part) => part.length > 0 && part.length <= 64);

    // Walk from right to left to pick the rightmost non-private hop appended by the trusted proxy
    for (let i = hops.length - 1; i >= 0; i -= 1) {
      if (!isPrivateOrLoopbackIp(hops[i])) {
        return hops[i];
      }
    }
    if (hops.length > 0) {
      return hops[hops.length - 1];
    }
  }

  return remote || 'unknown';
}

interface IpBucket {
  timestamps: number[];
  recentMessages: Array<{ normalized: string; at: number }>;
  inFlight: number;
}

export class ChatRateLimiter {
  private readonly config: RateLimiterConfig;
  private readonly buckets = new Map<string, IpBucket>();
  private globalInFlight = 0;
  private lastPruneAt = 0;

  constructor(config: Partial<RateLimiterConfig> = {}) {
    this.config = { ...DEFAULT_CHAT_RATE_LIMITER_CONFIG, ...config };
  }

  private pruneExpired(now: number): void {
    if (now - this.lastPruneAt < this.config.windowMs) return;
    this.lastPruneAt = now;
    const cutoff = now - this.config.windowMs;

    for (const [ip, bucket] of this.buckets.entries()) {
      bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);
      bucket.recentMessages = bucket.recentMessages.filter(
        (entry) => now - entry.at < this.config.duplicateWindowMs
      );
      if (
        bucket.timestamps.length === 0 &&
        bucket.recentMessages.length === 0 &&
        bucket.inFlight === 0
      ) {
        this.buckets.delete(ip);
      }
    }
  }

  tryAcquire(
    clientIp: string,
    messageText: string = '',
    now: number = Date.now()
  ): RateLimitAcquireResult {
    this.pruneExpired(now);

    const key = clientIp.trim() || 'unknown';
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { timestamps: [], recentMessages: [], inFlight: 0 };
      this.buckets.set(key, bucket);
    }

    const windowCutoff = now - this.config.windowMs;
    bucket.timestamps = bucket.timestamps.filter((t) => t > windowCutoff);

    const dupCutoff = now - this.config.duplicateWindowMs;
    bucket.recentMessages = bucket.recentMessages.filter((e) => e.at > dupCutoff);

    // 1. Concurrency guard per IP
    if (bucket.inFlight >= this.config.maxConcurrentPerIp) {
      return {
        ok: false,
        reason: 'concurrency_ip',
        retryAfterSeconds: 5,
      };
    }

    // 2. Global instance concurrency guard
    if (this.globalInFlight >= this.config.maxGlobalConcurrent) {
      return {
        ok: false,
        reason: 'concurrency_global',
        retryAfterSeconds: 8,
      };
    }

    // 3. Per-IP sliding-window rate limit
    if (bucket.timestamps.length >= this.config.maxRequestsPerMinutePerIp) {
      const oldest = bucket.timestamps[0] ?? now;
      const waitMs = Math.max(1_000, this.config.windowMs - (now - oldest));
      return {
        ok: false,
        reason: 'rate_limit_ip',
        retryAfterSeconds: Math.ceil(waitMs / 1000),
      };
    }

    // 4. Rapid duplicate spam protection
    const normalizedMsg = messageText.trim().toLowerCase().replace(/\s+/g, ' ');
    if (normalizedMsg.length > 0) {
      const sameCount = bucket.recentMessages.filter(
        (e) => e.normalized === normalizedMsg
      ).length;
      if (sameCount >= this.config.maxIdenticalMessagesInWindow) {
        return {
          ok: false,
          reason: 'duplicate_burst',
          retryAfterSeconds: Math.ceil(this.config.duplicateWindowMs / 1000),
        };
      }
      bucket.recentMessages.push({ normalized: normalizedMsg, at: now });
    }

    bucket.timestamps.push(now);
    bucket.inFlight += 1;
    this.globalInFlight += 1;

    let released = false;
    return {
      ok: true,
      release: () => {
        if (released) return;
        released = true;
        bucket!.inFlight = Math.max(0, bucket!.inFlight - 1);
        this.globalInFlight = Math.max(0, this.globalInFlight - 1);
      },
    };
  }

  getStats(): { trackedIps: number; globalInFlight: number } {
    return {
      trackedIps: this.buckets.size,
      globalInFlight: this.globalInFlight,
    };
  }
}
