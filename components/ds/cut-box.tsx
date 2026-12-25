import React, { useState } from "react";
import { StyleSheet, View, type ViewProps } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { cut as cuts } from "@/design/tokens";
import { cutBoxPath, type Corner } from "./cut-box-path";
import { useSvgId } from "./use-svg-id";

export interface CutBoxProps extends ViewProps {
  /** How far the cut corners reach in. */
  cut?: number;
  /** Which corners are cut. The rest are slightly rounded. */
  corners?: readonly Corner[];
  /** One colour, or several for a left-to-right gradient. */
  fill?: string | readonly string[];
  stroke?: string;
  strokeWidth?: number;
}

/** Below everything inside the box. Browsers otherwise paint it over text inputs. */
const styles = StyleSheet.create({ backdrop: { ...StyleSheet.absoluteFillObject, zIndex: -1 } });

/**
 * Android paints a drawing into one picture the size of the box, and closes the
 * app when that picture is too large. So behind a long list only the two ends,
 * with their corners, are drawn. Plain colour fills the space between.
 */
const TALLEST_DRAWING = 800;
const END = 40;

/** The cut-corner shape behind buttons, cards, chips and icon tiles. */
export function CutBox({
  cut = cuts.card,
  corners = ["tl", "br"],
  fill,
  stroke,
  strokeWidth = 1,
  onLayout,
  children,
  ...rest
}: CutBoxProps) {
  const [box, setBox] = useState({ width: 0, height: 0 });
  const gradientId = useSvgId("cut");
  const gradient = Array.isArray(fill) ? (fill as readonly string[]) : null;
  const tall = box.height > TALLEST_DRAWING;
  const line = stroke ? strokeWidth : 0;
  const colour = gradient ? gradient[0] : (fill as string | undefined);
  const paint = { stroke: stroke ?? "none", strokeWidth: line, strokeLinejoin: "round" as const };
  return (
    <View
      {...rest}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        if (width !== box.width || height !== box.height) setBox({ width, height });
        onLayout?.(event);
      }}
    >
      {box.width > 0 && tall ? (
        <View style={styles.backdrop} pointerEvents="none">
          {[0, END].map((from) => (
            <View key={from} style={{ position: "absolute", left: 0, right: 0, height: END, ...(from === 0 ? { top: 0 } : { bottom: 0 }) }}>
              <Svg width={box.width} height={END} viewBox={`0 ${from} ${box.width} ${END}`}>
                <Path d={cutBoxPath(box.width, 2 * END, cut, corners, line / 2)} fill={colour ?? "none"} {...paint} />
              </Svg>
            </View>
          ))}
          <View style={{ position: "absolute", top: END, right: 0, bottom: END, left: 0, backgroundColor: colour, borderLeftWidth: line, borderRightWidth: line, borderColor: stroke }} />
        </View>
      ) : box.width > 0 && box.height > 0 ? (
        <View style={styles.backdrop} pointerEvents="none">
          <Svg width={box.width} height={box.height}>
            {gradient ? (
              <Defs>
                <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0.35">
                  {gradient.map((color, i) => (
                    <Stop key={i} offset={i / (gradient.length - 1)} stopColor={color} />
                  ))}
                </LinearGradient>
              </Defs>
            ) : null}
            <Path
              d={cutBoxPath(box.width, box.height, cut, corners, line / 2)}
              fill={gradient ? `url(#${gradientId})` : (colour ?? "none")}
              {...paint}
            />
          </Svg>
        </View>
      ) : null}
      {children}
    </View>
  );
}
