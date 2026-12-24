import React, { useState } from "react";
import { View, type GestureResponderEvent } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";
import { Text } from "@/components/ds";
import { UI } from "@/constants/ui-colors";
import { space } from "@/design/tokens";
import { amountText, describeChange, ticksFor, type Reading } from "@/lib/progress/trend";
import { useThemeScheme } from "@/lib/theme-provider";

const HEIGHT = 168;
/** Room for the dots at both ends of the line. */
const EDGE = 10;
/** Room for the numbers at the right. */
const NUMBERS = 44;
/** With more readings than this, only the chosen one gets a dot. */
const MOST_DOTS = 40;

export function dayText(at: number): string {
  const date = new Date(at);
  const thisYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", ...(thisYear ? {} : { year: "numeric" }) });
}

export interface TrendChartProps {
  title: string;
  unit: string;
  /** Oldest first, at least one. */
  readings: Reading[];
}

/** One measurement over time. Touching the chart shows the nearest reading above it. */
export function TrendChart({ title, unit, readings }: TrendChartProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const last = readings.length - 1;
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState(last);

  const ticks = ticksFor(readings.map(({ value }) => value));
  const [low, high] = [ticks[0], ticks[ticks.length - 1]];
  const start = readings[0].at;
  const time = readings[last].at - start;
  const plot = Math.max(width - NUMBERS - EDGE * 2, 1);
  const y = (value: number) => EDGE + ((high - value) / (high - low)) * (HEIGHT - EDGE * 2);
  const points = readings.map(({ at, value }) => ({ x: EDGE + (time > 0 ? ((at - start) / time) * plot : plot / 2), y: y(value) }));
  const pick = ({ nativeEvent }: GestureResponderEvent) =>
    setPicked(points.reduce((best, { x }, i) => (Math.abs(x - nativeEvent.locationX) < Math.abs(points[best].x - nativeEvent.locationX) ? i : best), 0));

  return (
    <View style={{ gap: space.md }}>
      <View>
        <Text variant="label" tone="muted">{`${title}, ${dayText(readings[picked].at)}`}</Text>
        <Text variant="section">{amountText(readings[picked].value, unit)}</Text>
        {last > 0 ? <Text variant="label" tone="muted">{describeChange(readings, picked, unit, dayText)}</Text> : null}
      </View>
      <View
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={pick}
        onResponderMove={pick}
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${title} over time. ${readings.length === 1 ? "One reading" : `${readings.length} readings`}, the latest ${amountText(readings[last].value, unit)}. All of them are listed below.`}
        style={{ height: HEIGHT }}
      >
        <Svg width={width} height={HEIGHT} pointerEvents="none">
          {ticks.map((tick) => (
            <Line key={tick} x1={0} x2={width - NUMBERS} y1={y(tick)} y2={y(tick)} stroke={UI.borderDecorative} strokeWidth={1} />
          ))}
          <Path d={points.map(({ x, y: top }, i) => `${i === 0 ? "M" : "L"}${x} ${top}`).join(" ")} stroke={UI.selected} strokeWidth={2} strokeLinejoin="round" fill="none" />
          {points.map(({ x, y: top }, i) =>
            i === picked || points.length <= MOST_DOTS ? (
              <Circle key={readings[i].at} cx={x} cy={top} r={i === picked ? 7 : 5} fill={UI.selected} stroke={UI.surface} strokeWidth={2} />
            ) : null,
          )}
        </Svg>
        {ticks.map((tick) => (
          <Text key={tick} variant="caption" tone="muted" maxFontSizeMultiplier={1.2} pointerEvents="none" style={{ position: "absolute", right: 0, top: y(tick) - 9 }}>
            {Number(tick.toFixed(1))}
          </Text>
        ))}
      </View>
    </View>
  );
}
