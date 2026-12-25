import {
  addDaysToDateKey,
  addMonthsToDateKey,
  calendarDaysBetweenKeys,
  calendarMonthsBetweenKeys,
  farmDateKey,
  farmDateTimeFromKey,
  formatFarmDueDate,
} from '@/utils/farmDate';

describe('farmDate', () => {
  it('changes day exactly at IST midnight regardless of device timezone', () => {
    expect(farmDateKey('2026-08-21T18:29:59.999Z')).toBe('2026-08-21');
    expect(farmDateKey('2026-08-21T18:30:00.000Z')).toBe('2026-08-22');
  });

  it('builds the standard 18:00 farm due time as an absolute timestamp', () => {
    expect(farmDateTimeFromKey('2026-08-22', 18)?.toISOString()).toBe('2026-08-22T12:30:00.000Z');
  });

  it('crosses month and year boundaries without elapsed-hour arithmetic', () => {
    expect(addDaysToDateKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysToDateKey('2028-02-28', 1)).toBe('2028-02-29');
    expect(calendarDaysBetweenKeys('2026-12-31', '2027-01-02')).toBe(2);
  });

  it('adds calendar months, ending on the last day of a shorter one', () => {
    expect(addMonthsToDateKey('2024-12-25', 24)).toBe('2026-12-25');
    expect(addMonthsToDateKey('2026-12-25', 1)).toBe('2027-01-25');
    expect(addMonthsToDateKey('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonthsToDateKey('2028-02-29', 12)).toBe('2029-02-28');
    expect(addMonthsToDateKey('2027-01-15', -1)).toBe('2026-12-15');
    expect(addMonthsToDateKey('not-a-date', 1)).toBeNull();
  });

  it('counts whole calendar months, turning over on the day itself', () => {
    expect(calendarMonthsBetweenKeys('2024-12-25', '2026-12-24')).toBe(23);
    expect(calendarMonthsBetweenKeys('2024-12-25', '2026-12-25')).toBe(24);
    expect(calendarMonthsBetweenKeys('2027-01-31', '2027-02-27')).toBe(0);
    expect(calendarMonthsBetweenKeys('2027-01-31', '2027-02-28')).toBe(1);
    expect(calendarMonthsBetweenKeys('2026-12-25', '2026-12-24')).toBe(-1);
    expect(calendarMonthsBetweenKeys('', '2026-12-25')).toBeNull();
  });

  it('names the year of a due date only when it is not this one', () => {
    const now = new Date('2026-12-25T06:30:00.000Z');
    const options = { month: 'short', day: 'numeric' } as const;
    expect(formatFarmDueDate('2026-12-31T12:30:00.000Z', options, now)).toBe('31 Dec');
    expect(formatFarmDueDate('2031-12-26T12:30:00.000Z', options, now)).toBe('26 Dec 2031');
    // 31 December in UTC, but already the new year on the farm.
    expect(formatFarmDueDate('2026-12-31T20:00:00.000Z', options, now)).toBe('1 Jan 2027');
  });

  it('rejects malformed date keys', () => {
    expect(farmDateTimeFromKey('22-08-2026')).toBeNull();
    expect(calendarDaysBetweenKeys('bad', '2026-08-22')).toBeNull();
  });

  // farmDateKey caches its answers for string inputs, because the Care Plan
  // calls it several times per task on every filter change and the underlying
  // Intl formatting is comparatively expensive. These pin that the cache is
  // transparent — a cached call must be indistinguishable from a fresh one.
  describe('farmDateKey caching', () => {
    it('returns the same key on repeated calls with the same string', () => {
      const iso = '2026-08-21T18:30:00.000Z';
      const first = farmDateKey(iso);
      expect(farmDateKey(iso)).toBe(first);
      expect(farmDateKey(iso)).toBe('2026-08-22');
    });

    it('agrees with the equivalent Date, which bypasses the cache', () => {
      const iso = '2026-03-15T06:30:00.000Z';
      expect(farmDateKey(iso)).toBe(farmDateKey(new Date(iso)));
    });

    it('keeps returning null for a malformed string, not just the first time', () => {
      // A cached null must be recognised as a real answer rather than a miss.
      expect(farmDateKey('not-a-date')).toBeNull();
      expect(farmDateKey('not-a-date')).toBeNull();
    });

    it('stays correct across enough distinct inputs to trip the cache limit', () => {
      // The cache clears wholesale when full; keys resolved before and after
      // that point must be identical.
      const probe = '2026-01-15T06:30:00.000Z';
      expect(farmDateKey(probe)).toBe('2026-01-15');
      for (let i = 0; i < 5000; i++) {
        farmDateKey(new Date(Date.UTC(2020, 0, 1, 0, 0, i)).toISOString());
      }
      expect(farmDateKey(probe)).toBe('2026-01-15');
    });

    it('still resolves midnight-boundary instants correctly once warm', () => {
      expect(farmDateKey('2026-08-21T18:29:59.999Z')).toBe('2026-08-21');
      expect(farmDateKey('2026-08-21T18:30:00.000Z')).toBe('2026-08-22');
    });
  });

  // farmDateKey computes the key arithmetically (IST is a fixed +05:30) rather
  // than through Intl, because the schedule helpers call it with a fresh Date
  // for every task. These pin it to what the Intl formatter it replaced says.
  describe('farmDateKey arithmetic matches Intl Asia/Kolkata', () => {
    const reference = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });

    it('agrees across a multi-year sweep, Date and string inputs alike', () => {
      // An odd step (6 h 37 min) walks the time of day through every hour,
      // IST midnight included, rather than sampling the same few.
      const step = (6 * 60 + 37) * 60_000;
      const mismatches: string[] = [];
      for (let t = Date.UTC(2024, 0, 1); t < Date.UTC(2028, 0, 1); t += step) {
        const date = new Date(t);
        const expected = reference.format(date);
        if (farmDateKey(date) !== expected || farmDateKey(date.toISOString()) !== expected) {
          mismatches.push(date.toISOString());
        }
      }
      expect(mismatches).toEqual([]);
    });

    it.each([
      ['month end', '2026-01-31T18:29:59.999Z', '2026-01-31'],
      ['month start', '2026-01-31T18:30:00.000Z', '2026-02-01'],
      ['year end', '2026-12-31T18:29:59.999Z', '2026-12-31'],
      ['year start', '2026-12-31T18:30:00.000Z', '2027-01-01'],
      ['leap day', '2028-02-28T18:30:00.000Z', '2028-02-29'],
      ['after leap day', '2028-02-29T18:30:00.000Z', '2028-03-01'],
    ])('rolls the %s over at IST midnight', (_label, iso, expected) => {
      expect(farmDateKey(new Date(iso))).toBe(expected);
      expect(reference.format(new Date(iso))).toBe(expected);
    });

    it('falls back to Intl before IST settled at +05:30', () => {
      // Wartime India ran at +06:30, so this instant was already the 2nd there;
      // the fixed-offset arithmetic alone would say the 1st.
      const wartime = new Date('1943-06-01T18:00:00.000Z');
      expect(farmDateKey(wartime)).toBe(reference.format(wartime));
      expect(farmDateKey(wartime)).toBe('1943-06-02');
    });

    it('still rejects an invalid Date', () => {
      expect(farmDateKey(new Date(Number.NaN))).toBeNull();
    });
  });
});
