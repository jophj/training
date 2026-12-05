import { Box, Grid, Text, VisuallyHidden } from '@chakra-ui/react';
import type { CalendarDay, CalendarWeek } from '../../../domain/stats/attendance';
import { formatWeekDay, statsCopy } from '../../copy/stats';

/** Weeks that carry the Monday as a row label: rows 1, 5 and 9 (D-34). */
const LABEL_EVERY = 4;

export interface TrainingCalendarProps {
  /** The 12 weeks ending with the current week, oldest first. */
  weeks: CalendarWeek[];
  /** The display today (names the year of the row labels). */
  today: string;
}

function cellStyle(day: CalendarDay) {
  switch (day.state) {
    case 'trained':
      return { bg: 'accent.solid' };
    case 'rest':
      return { bg: 'bg.muted' };
    case 'future':
      return { bg: 'transparent', borderWidth: '1px', borderStyle: 'dashed' } as const;
  }
}

/**
 * The 12 x 7 training-day grid (STAT-07, D-34): a day with at least one finished session is filled
 * once, whatever the count; today carries an extra outline. The grid is one image with the totals
 * as its name, and the same facts sit next to it as a visually hidden table.
 */
export function TrainingCalendar({ weeks, today }: TrainingCalendarProps) {
  const copy = statsCopy.attendance;
  const year = Number(today.slice(0, 4));
  const trainedDays = weeks.reduce(
    (sum, week) => sum + week.days.filter((day) => day.state === 'trained').length,
    0,
  );

  return (
    <Box>
      <Grid
        role="img"
        aria-label={copy.calendarName(trainedDays)}
        templateColumns="48px repeat(7, minmax(0, 1fr))"
        columnGap="1"
        rowGap="1"
        alignItems="center"
      >
        <Box data-part="header" aria-hidden="true" />
        {copy.weekdayLetters.map((letter, index) => (
          <Text
            // The letters repeat (T, S), so the position is the identity.
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed seven weekday columns
            key={index}
            data-part="header"
            aria-hidden="true"
            fontSize="13px"
            color="fg.muted"
            textAlign="center"
          >
            {letter}
          </Text>
        ))}
        {weeks.flatMap((week, row) => [
          <Text
            key={`${week.week}-label`}
            data-part="label"
            fontSize="13px"
            color="fg.muted"
            whiteSpace="nowrap"
          >
            {row % LABEL_EVERY === 0 ? formatWeekDay(week.week, year) : ''}
          </Text>,
          ...week.days.map((day) => (
            <Box
              key={day.date}
              data-date={day.date}
              data-state={day.state}
              data-today={day.today ? 'true' : undefined}
              h="20px"
              borderRadius="4px"
              borderColor="border.emphasized"
              outline={day.today ? '2px solid' : undefined}
              outlineColor={day.today ? 'fg' : undefined}
              outlineOffset={day.today ? '1px' : undefined}
              {...cellStyle(day)}
            />
          )),
        ])}
      </Grid>
      {/* A table never shrinks below its content, so the hidden one (position absolute, 1px wide)
          still lays out about 346px wide and made the Stats scroller scroll sideways at 360px.
          The 1px clipping box keeps its overflow out of every ancestor. */}
      <Box position="absolute" w="1px" h="1px" overflow="hidden">
        <VisuallyHidden asChild>
          <table>
            <caption>{copy.tableCaption}</caption>
            <thead>
              <tr>
                <th>{copy.tableWeek}</th>
                <th>{copy.tableDays}</th>
                <th>{copy.tableSessions}</th>
              </tr>
            </thead>
            <tbody>
              {weeks.map((week) => (
                <tr key={week.week}>
                  <td>{formatWeekDay(week.week, year)}</td>
                  <td>
                    {week.days
                      .flatMap((day, index) =>
                        day.state === 'trained' ? [copy.weekdayNames[index]] : [],
                      )
                      .join(', ')}
                  </td>
                  <td>{week.sessionCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </VisuallyHidden>
      </Box>
    </Box>
  );
}
