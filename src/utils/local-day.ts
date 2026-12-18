export function localDayBounds(date: Date) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();
  return {
    startInclusive: new Date(year, month, day).getTime(),
    endExclusive: new Date(year, month, day + 1).getTime(),
  };
}
