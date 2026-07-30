import { DateTime, IANAZone } from 'luxon';

export type AmbiguousTimeResolution = 'earlier' | 'later' | 'reject';

const LOCAL_ISO_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/u;

export class TimezoneConversionError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = 'TimezoneConversionError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export function isValidIanaTimezone(timezone: string): boolean {
  return IANAZone.isValidZone(timezone);
}

export function assertValidIanaTimezone(timezone: string): void {
  if (!isValidIanaTimezone(timezone)) {
    throw new TimezoneConversionError(
      'A valid IANA timezone name is required.',
    );
  }
}

function assertValidInstant(instant: Date): void {
  if (Number.isNaN(instant.getTime())) {
    throw new TimezoneConversionError('A valid UTC instant is required.');
  }
}

function chooseAmbiguousInstant(
  possibleTimes: readonly DateTime[],
  resolution: AmbiguousTimeResolution,
): DateTime {
  if (possibleTimes.length <= 1) {
    const onlyTime = possibleTimes[0];

    if (onlyTime === undefined) {
      throw new TimezoneConversionError(
        'The local date-time does not exist in the requested timezone.',
      );
    }

    return onlyTime;
  }

  if (resolution === 'reject') {
    throw new TimezoneConversionError(
      'The local date-time is ambiguous in the requested timezone.',
    );
  }

  const sortedTimes = [...possibleTimes].sort(
    (left, right) => left.toMillis() - right.toMillis(),
  );
  const selected =
    resolution === 'earlier'
      ? sortedTimes[0]
      : sortedTimes[sortedTimes.length - 1];

  if (selected === undefined) {
    throw new TimezoneConversionError(
      'The local date-time could not be resolved.',
    );
  }

  return selected;
}

export function localDateTimeToUtc(
  localIsoDateTime: string,
  timezone: string,
  ambiguousTimeResolution: AmbiguousTimeResolution = 'reject',
): Date {
  assertValidIanaTimezone(timezone);

  if (!LOCAL_ISO_PATTERN.test(localIsoDateTime)) {
    throw new TimezoneConversionError(
      'A local ISO date-time without an offset is required.',
    );
  }

  const wallClock = DateTime.fromISO(localIsoDateTime, {
    zone: 'UTC',
    setZone: true,
  });

  if (!wallClock.isValid) {
    throw new TimezoneConversionError(
      'A valid local ISO date-time is required.',
    );
  }

  const zonedDateTime = DateTime.fromObject(
    {
      year: wallClock.year,
      month: wallClock.month,
      day: wallClock.day,
      hour: wallClock.hour,
      minute: wallClock.minute,
      second: wallClock.second,
      millisecond: wallClock.millisecond,
    },
    { zone: timezone },
  );

  const wallClockWasPreserved =
    zonedDateTime.year === wallClock.year &&
    zonedDateTime.month === wallClock.month &&
    zonedDateTime.day === wallClock.day &&
    zonedDateTime.hour === wallClock.hour &&
    zonedDateTime.minute === wallClock.minute &&
    zonedDateTime.second === wallClock.second &&
    zonedDateTime.millisecond === wallClock.millisecond;

  if (!zonedDateTime.isValid || !wallClockWasPreserved) {
    throw new TimezoneConversionError(
      'The local date-time does not exist in the requested timezone.',
    );
  }

  const selected = chooseAmbiguousInstant(
    zonedDateTime.getPossibleOffsets(),
    ambiguousTimeResolution,
  );

  return selected.toUTC().toJSDate();
}

export function utcToZonedIso(instant: Date, timezone: string): string {
  assertValidInstant(instant);
  assertValidIanaTimezone(timezone);

  const value = DateTime.fromJSDate(instant, {
    zone: 'UTC',
  })
    .setZone(timezone)
    .toISO({
      includeOffset: true,
      suppressMilliseconds: false,
    });

  if (value === null) {
    throw new TimezoneConversionError(
      'The UTC instant could not be converted.',
    );
  }

  return value;
}
