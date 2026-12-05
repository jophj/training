import { chakra } from '@chakra-ui/react';
import { SPARKLINE_HEIGHT, SPARKLINE_WIDTH, sparklineLayout } from './lineGeometry';

const Svg = chakra('svg');
const Path = chakra('path');
const Circle = chakra('circle');

export interface SparklineProps {
  /** Oldest first; one value per session, in the same unit. At least one. */
  values: readonly number[];
  /** The accessible name of the image (the full series is on the exercise page). */
  name: string;
}

/**
 * One lift's trend in 72 x 28 (D-31): a 2px `fg.muted` line scaled to the lift's own minimum and
 * maximum, and a dot of radius 3 on the latest point. One value is a single centred dot.
 */
export function Sparkline({ values, name }: SparklineProps) {
  if (values.length === 0) return null;
  const { path, dots } = sparklineLayout(values);
  return (
    <Svg
      viewBox={`0 0 ${SPARKLINE_WIDTH} ${SPARKLINE_HEIGHT}`}
      w={`${SPARKLINE_WIDTH}px`}
      h={`${SPARKLINE_HEIGHT}px`}
      flexShrink="0"
      role="img"
      aria-label={name}
    >
      <Path
        d={path}
        fill="none"
        stroke="fg.muted"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {dots.map((dot) => (
        <Circle key={`${dot.cx}-${dot.cy}`} cx={dot.cx} cy={dot.cy} r="3" fill="fg" />
      ))}
    </Svg>
  );
}
