function assertNonNegativeSafeInteger(value: number, name: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative safe integer`);
  }
}

function assertPositiveSafeInteger(value: number, name: string): void {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive safe integer`);
  }
}

export function calculateExponentialBackoffMs(
  retryCount: number,
  baseDelayMs: number,
  maximumDelayMs: number,
): number {
  assertNonNegativeSafeInteger(retryCount, 'retryCount');
  assertPositiveSafeInteger(baseDelayMs, 'baseDelayMs');
  assertPositiveSafeInteger(maximumDelayMs, 'maximumDelayMs');

  if (baseDelayMs > maximumDelayMs) {
    throw new RangeError('baseDelayMs must not exceed maximumDelayMs');
  }

  const maximumExponent = Math.ceil(Math.log2(maximumDelayMs / baseDelayMs));

  if (retryCount >= maximumExponent) {
    return maximumDelayMs;
  }

  return Math.min(maximumDelayMs, baseDelayMs * 2 ** retryCount);
}

export function calculateRetryAt(
  now: Date,
  retryCount: number,
  baseDelayMs: number,
  maximumDelayMs: number,
): Date {
  const nowInMilliseconds = now.getTime();

  if (Number.isNaN(nowInMilliseconds)) {
    throw new RangeError('now must be a valid Date');
  }

  const delay = calculateExponentialBackoffMs(
    retryCount,
    baseDelayMs,
    maximumDelayMs,
  );
  const retryAt = nowInMilliseconds + delay;

  if (!Number.isSafeInteger(retryAt)) {
    throw new RangeError('The calculated retry instant is out of range');
  }

  const result = new Date(retryAt);

  if (Number.isNaN(result.getTime())) {
    throw new RangeError('The calculated retry instant is out of range');
  }

  return result;
}
