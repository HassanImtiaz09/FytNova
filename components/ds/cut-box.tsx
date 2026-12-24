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
  return (
    <View
      {...rest}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        if (width !== box.width || height !== box.height) setBox({ width, height });
        onLayout?.(event);
      }}
    >
      {box.width > 0 && box.height > 0 ? (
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
              d={cutBoxPath(box.width, box.height, cut, corners, stroke ? strokeWidth / 2 : 0)}
              fill={gradient ? `url(#${gradientId})` : ((fill as string | undefined) ?? "none")}
              stroke={stroke ?? "none"}
              strokeWidth={stroke ? strokeWidth : 0}
              strokeLinejoin="round"
            />
          </Svg>
        </View>
      ) : null}
      {children}
    </View>
  );
}
