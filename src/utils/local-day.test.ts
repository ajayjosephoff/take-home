import { localDayBounds } from '@/utils/local-day';

test('uses consecutive local midnights across a year boundary', () => {
  expect(localDayBounds(new Date(2026, 11, 31, 23, 59))).toEqual({
    startInclusive: new Date(2026, 11, 31).getTime(),
    endExclusive: new Date(2027, 0, 1).getTime(),
  });
});
