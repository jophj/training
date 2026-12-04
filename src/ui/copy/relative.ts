// Relative-day wording for the done-before column and the stale-session dialog. Neutral only.
export const relativeCopy = {
  today: 'today',
  yesterday: 'yesterday',
  daysAgo: (n: number) => `${n} days ago`,
  weeksAgo: (n: number) => `${n} weeks ago`,
  monthsAgo: (n: number) => `${n} months ago`,
};

/** Words for a whole number of local calendar days (see localDaysBetween in domain/time). */
export function relativeDay(days: number): string {
  if (days < 1) return relativeCopy.today;
  if (days === 1) return relativeCopy.yesterday;
  if (days < 14) return relativeCopy.daysAgo(days);
  if (days < 60) return relativeCopy.weeksAgo(Math.floor(days / 7));
  return relativeCopy.monthsAgo(Math.floor(days / 30));
}
