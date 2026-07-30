import {
  escapeHtml,
  escapeTelegramMarkdownV2,
} from '../../../../src/platform/utils/escaping.util';
import {
  calculateExponentialBackoffMs,
  calculateRetryAt,
} from '../../../../src/platform/utils/retry-backoff.util';
import {
  localDateTimeToUtc,
  TimezoneConversionError,
  utcToZonedIso,
} from '../../../../src/platform/utils/timezone.util';

describe('platform utilities', () => {
  describe('UTC and IANA timezone conversion', () => {
    it('converts a local IANA wall-clock time to a UTC instant', () => {
      expect(
        localDateTimeToUtc('2026-07-29T18:00:00', 'Asia/Dhaka').toISOString(),
      ).toBe('2026-07-29T12:00:00.000Z');
    });

    it('converts a UTC instant to an offset-bearing zoned ISO value', () => {
      expect(
        utcToZonedIso(new Date('2026-07-29T12:00:00.000Z'), 'Asia/Dhaka'),
      ).toBe('2026-07-29T18:00:00.000+06:00');
    });

    it('rejects nonexistent and ambiguous DST wall-clock values by default', () => {
      expect(() =>
        localDateTimeToUtc('2026-03-08T02:30:00', 'America/New_York'),
      ).toThrow(TimezoneConversionError);
      expect(() =>
        localDateTimeToUtc('2026-11-01T01:30:00', 'America/New_York'),
      ).toThrow(/ambiguous/u);
    });

    it('resolves an ambiguous DST value deterministically when instructed', () => {
      expect(
        localDateTimeToUtc(
          '2026-11-01T01:30:00',
          'America/New_York',
          'earlier',
        ).toISOString(),
      ).toBe('2026-11-01T05:30:00.000Z');
      expect(
        localDateTimeToUtc(
          '2026-11-01T01:30:00',
          'America/New_York',
          'later',
        ).toISOString(),
      ).toBe('2026-11-01T06:30:00.000Z');
    });

    it('rejects invalid timezone names without reflecting unsafe input', () => {
      const unsafeTimezone = 'Mars/<script>alert(1)</script>';

      expect(() =>
        localDateTimeToUtc('2026-07-29T18:00:00', unsafeTimezone),
      ).toThrow('A valid IANA timezone name is required.');

      try {
        localDateTimeToUtc('2026-07-29T18:00:00', unsafeTimezone);
      } catch (error: unknown) {
        expect((error as Error).message).not.toContain(unsafeTimezone);
      }
    });
  });

  describe('exponential retry backoff', () => {
    it('doubles the delay and caps it at the configured maximum', () => {
      expect(
        [0, 1, 2, 3, 4].map((retryCount) =>
          calculateExponentialBackoffMs(retryCount, 1_000, 10_000),
        ),
      ).toEqual([1_000, 2_000, 4_000, 8_000, 10_000]);
    });

    it('calculates retry instants from a supplied deterministic clock', () => {
      const now = new Date('2026-07-29T12:00:00.000Z');

      expect(calculateRetryAt(now, 2, 60_000, 600_000).toISOString()).toBe(
        '2026-07-29T12:04:00.000Z',
      );
    });

    it('rejects unsafe retry configuration', () => {
      expect(() => calculateExponentialBackoffMs(0, 2_000, 1_000)).toThrow(
        /must not exceed/u,
      );
      expect(() => calculateExponentialBackoffMs(-1, 1_000, 10_000)).toThrow(
        /non-negative/u,
      );
    });
  });

  describe('output escaping', () => {
    it('escapes all HTML-sensitive characters without double omission', () => {
      expect(escapeHtml(`<a title="Tom & Jerry's">`)).toBe(
        '&lt;a title=&quot;Tom &amp; Jerry&#39;s&quot;&gt;',
      );
    });

    it('escapes every Telegram MarkdownV2 control character', () => {
      expect(escapeTelegramMarkdownV2('_*[]()~`>#+-=|{}.!\\')).toBe(
        '\\_\\*\\[\\]\\(\\)\\~\\`\\>\\#\\+\\-\\=\\|\\{\\}\\.\\!\\\\',
      );
    });
  });
});
