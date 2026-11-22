import { refreshNoticeDetail } from '@/utils/refreshNoticeDetail';

/** 14 Nov 2026, 09:42 in the farm's time zone (UTC+5:30). */
const syncedMorning = Date.UTC(2026, 10, 14, 4, 12);

describe('refreshNoticeDetail', () => {
  it('says the data is saved when nothing was synced this session', () => {
    expect(refreshNoticeDetail(null, syncedMorning)).toBe('Showing saved data');
  });

  it('gives the time alone when the data is from the same farm day', () => {
    const evening = Date.UTC(2026, 10, 14, 13, 0); // 18:30 farm time
    const detail = refreshNoticeDetail(syncedMorning, evening);
    expect(detail).toMatch(/^Showing data from 9:42\s?am$/i);
  });

  it('adds the date once the farm day has turned', () => {
    const nextMorning = Date.UTC(2026, 10, 15, 1, 0); // 06:30 farm time
    const detail = refreshNoticeDetail(syncedMorning, nextMorning);
    expect(detail).toMatch(/^Showing data from 14 Nov,? 9:42\s?am$/i);
  });

  it('counts the day in farm time, not UTC', () => {
    // 19:00 UTC on the 14th is 00:30 on the 15th at the farm — a new day there
    // even though UTC has not turned over.
    const pastFarmMidnight = Date.UTC(2026, 10, 14, 19, 0);
    expect(refreshNoticeDetail(syncedMorning, pastFarmMidnight)).toContain('14 Nov');
  });
});
