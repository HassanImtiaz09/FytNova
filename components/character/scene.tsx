/** A mountain view drawn in code, lit for the moment of the day. Decorative only. */
import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { STAR_PATH, useSvgId } from "@/components/ds";
import type { Moment } from "@/lib/home/home-view";
import { UI } from "@/constants/ui-colors";
import { useThemeScheme } from "@/lib/theme-provider";

export type { Moment } from "@/lib/home/home-view";

interface Light {
  sky: [string, string, string];
  /** Sun or moon. */
  orb: { x: number; y: number; r: number; color: string };
  far: string;
  mid: string;
  near: string;
  ground: string;
  stars: boolean;
}

const LIGHTS: Record<Moment, Light> = {
  morning: { sky: ["#4B4A8F", "#E9857A", "#FFD79A"], orb: { x: 92, y: 118, r: 20, color: "#FFF1C9" }, far: "#8E7FB0", mid: "#4D5F93", near: "#25406B", ground: "#152A49", stars: false },
  training: { sky: ["#1660AC", "#4FAEE6", "#CDEFFA"], orb: { x: 308, y: 62, r: 18, color: "#FFFFFF" }, far: "#7DB4D6", mid: "#3A7CA8", near: "#1C4F78", ground: "#14314F", stars: false },
  fuel: { sky: ["#23608F", "#79BFCF", "#FFE2AE"], orb: { x: 300, y: 104, r: 19, color: "#FFF4D6" }, far: "#8FB6B8", mid: "#4A8290", near: "#24566A", ground: "#163548", stars: false },
  recovery: { sky: ["#0D1236", "#2B2A66", "#76508F"], orb: { x: 304, y: 66, r: 17, color: "#F1ECFF" }, far: "#4A4785", mid: "#2B3166", near: "#18214A", ground: "#101A38", stars: true },
};

const STARS = [[40, 40, 7], [88, 74, 4], [132, 28, 5], [196, 58, 4], [240, 26, 6], [352, 34, 5], [268, 92, 4], [28, 104, 4]];

export function Scene({ moment, style }: { moment: Moment; style?: object }) {
  "use no memo"; // the fade reads the mutable palette
  useThemeScheme();
  const light = LIGHTS[moment];
  const sky = useSvgId("sky");
  const fade = useSvgId("fade");
  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 390 300" preserveAspectRatio="xMidYMax slice">
        <Defs>
          <LinearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={light.sky[0]} />
            <Stop offset="0.55" stopColor={light.sky[1]} />
            <Stop offset="0.85" stopColor={light.sky[2]} />
          </LinearGradient>
          <LinearGradient id={fade} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={UI.canvas} stopOpacity="0" />
            <Stop offset="1" stopColor={UI.canvas} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Rect x="-200" width="800" height="300" fill={`url(#${sky})`} />
        {light.stars ? STARS.map(([x, y, s]) => (
          <G key={`${x}-${y}`} transform={`translate(${x - s} ${y - s}) scale(${s / 12})`}>
            <Path d={STAR_PATH} fill="#E9E4FF" opacity={0.85} />
          </G>
        )) : null}
        <Circle cx={light.orb.x} cy={light.orb.y} r={light.orb.r * 2.4} fill={light.orb.color} opacity={0.14} />
        <Circle cx={light.orb.x} cy={light.orb.y} r={light.orb.r * 1.6} fill={light.orb.color} opacity={0.2} />
        <Circle cx={light.orb.x} cy={light.orb.y} r={light.orb.r} fill={light.orb.color} />
        <Path d="M-200 214 L-60 150 L-6 176 L44 118 L78 146 L112 102 L160 158 L204 128 L246 168 L292 112 L334 154 L372 124 L430 176 L600 140 L600 300 L-200 300 Z" fill={light.far} />
        <Path d="M112 102 L130 124 L118 130 L108 122 L98 128 L96 122 Z M292 112 L308 130 L296 136 L286 128 L278 132 Z" fill="#FFFFFF" opacity={0.55} />
        <Path d="M-200 240 L-40 196 L30 168 L82 204 L126 176 L180 214 L240 184 L286 212 L344 172 L398 208 L600 180 L600 300 L-200 300 Z" fill={light.mid} />
        <Path d="M-200 262 L0 232 L46 214 L70 226 L96 210 L138 238 L200 230 L262 240 L300 212 L324 226 L352 206 L400 232 L600 220 L600 300 L-200 300 Z" fill={light.near} />
        <Path d="M-200 252 Q195 236 600 252 L600 300 L-200 300 Z" fill={light.ground} />
        <Rect x="-200" y="216" width="800" height="85" fill={`url(#${fade})`} />
      </Svg>
    </View>
  );
}
