type Bucket = {
  timestamps: number[]
}

const globalForRateLimit = globalThis as unknown as {
  __ppdRateLimitBuckets?: Map<string, Bucket>
}

const buckets = globalForRateLimit.__ppdRateLimitBuckets ?? new Map<string, Bucket>()
globalForRateLimit.__ppdRateLimitBuckets = buckets

export type RateLimitResult = {
  allowed: boolean
  remaining: number
  retryAfterSec: number
}

export function checkRateLimit(key: string, maxRequests: number, windowMs: number): RateLimitResult {
  const now = Date.now()
  const cutoff = now - windowMs
  const existing = buckets.get(key)
  const recent = existing ? existing.timestamps.filter((ts) => ts > cutoff) : []

  if (recent.length >= maxRequests) {
    const oldest = recent[0] ?? now
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000))
    buckets.set(key, { timestamps: recent })
    return { allowed: false, remaining: 0, retryAfterSec }
  }

  recent.push(now)
  buckets.set(key, { timestamps: recent })

  if (buckets.size > 5000) {
    for (const [k, value] of buckets.entries()) {
      const alive = value.timestamps.filter((ts) => ts > cutoff)
      if (alive.length === 0) buckets.delete(k)
      else buckets.set(k, { timestamps: alive })
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - recent.length),
    retryAfterSec: 0,
  }
}

export function clientIpFromRequest(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
  if (forwarded) return forwarded
  const realIp = request.headers.get("x-real-ip")?.trim()
  if (realIp) return realIp
  return "unknown"
}
