/** Which muscles an exercise or a session works, drawn on a plain figure. */
import React, { useState } from "react";
import { View } from "react-native";
import Body, { type ExtendedBodyPart, type Slug } from "react-native-body-highlighter";
import type { MuscleGroup } from "@/components/body-diagram";
import { Chip, CutBox, PressableScale, Text } from "@/components/ds";
import { UI } from "@/constants/ui-colors";
import { cut, size, space, withAlpha } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";
import { listMuscles, muscleName, type MuscleTargets } from "@/lib/training/muscles";

type Side = "front" | "back";

const WHERE: Record<MuscleGroup, Partial<Record<Side, Slug[]>>> = {
  chest: { front: ["chest"] },
  back: { back: ["upper-back"] },
  shoulders: { front: ["deltoids"], back: ["deltoids"] },
  biceps: { front: ["biceps"] },
  triceps: { back: ["triceps"] },
  forearms: { front: ["forearm"], back: ["forearm"] },
  abs: { front: ["abs"] },
  obliques: { front: ["obliques"] },
  quads: { front: ["quadriceps"] },
  hamstrings: { back: ["hamstring"] },
  glutes: { back: ["gluteal"] },
  calves: { back: ["calves"] },
  traps: { back: ["trapezius"] },
  lats: { back: ["upper-back"] },
  lower_back: { back: ["lower-back"] },
  hip_flexors: { front: ["adductors"] },
  full_body: {
    front: ["chest", "biceps", "abs", "obliques", "quadriceps", "deltoids", "forearm"],
    back: ["upper-back", "lower-back", "hamstring", "gluteal", "trapezius", "triceps", "calves", "deltoids"],
  },
};

/** The library gives these a fixed dark grey, so every part has to be coloured by name. */
const ALL_PARTS: Slug[] = [
  "abs", "adductors", "ankles", "biceps", "calves", "chest", "deltoids", "feet", "forearm", "gluteal", "hair", "hamstring",
  "hands", "head", "knees", "lower-back", "neck", "obliques", "quadriceps", "tibialis", "trapezius", "triceps", "upper-back",
];

const slugs = (muscles: MuscleGroup[], side: Side) => new Set(muscles.flatMap((muscle) => WHERE[muscle]?.[side] ?? []));

/** Muscles that can be seen from a side, in the order of `WHERE`. */
const seenFrom = (side: Side) => (Object.keys(WHERE) as MuscleGroup[]).filter((muscle) => muscle !== "full_body" && WHERE[muscle][side]);

/** The side that shows more of what is trained. */
function bestSide({ primary }: MuscleTargets): Side {
  const shown = (side: Side) => primary.filter((muscle) => WHERE[muscle]?.[side]).length;
  return shown("back") > shown("front") ? "back" : "front";
}

function Figure({ muscles, side, height, onPick }: { muscles: MuscleTargets; side: Side; height: number; onPick?: (muscle: MuscleGroup) => void }) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const primary = slugs(muscles.primary, side);
  const secondary = slugs(muscles.secondary, side);
  const atRest = withAlpha(UI.textSecondary, 0.35);
  const data = ALL_PARTS.map((slug): ExtendedBodyPart => ({ slug, color: primary.has(slug) ? UI.selected : secondary.has(slug) ? UI.secondaryAction : atRest }));
  const pick = (part: ExtendedBodyPart) => {
    const muscle = seenFrom(side).find((name) => part.slug && WHERE[name][side]?.includes(part.slug));
    if (muscle) onPick?.(muscle);
  };
  return (
    // The drawing names itself "male body front". What it shows is said by the element around it.
    <View accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden pointerEvents={onPick ? "auto" : "none"}>
      <Body data={data} side={side} scale={height / 400} border="none" onBodyPartPress={pick} />
    </View>
  );
}

/** A small figure beside an exercise's name. */
export function MuscleThumb({ muscles, side: box = 52 }: { muscles: MuscleTargets; side?: number }) {
  "use no memo";
  useThemeScheme();
  return (
    <CutBox cut={cut.chip} fill={UI.canvas} stroke={UI.borderDecorative} style={{ width: box, height: box, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
      <Figure muscles={muscles} side={bestSide(muscles)} height={box - 6} />
    </CutBox>
  );
}

/** The figure with a front and back switch, and the muscles in words. */
export function MuscleMap({ muscles, height = 200 }: { muscles: MuscleTargets; height?: number }) {
  "use no memo";
  useThemeScheme();
  const [chosen, setChosen] = useState<Side | null>(null);
  if (muscles.primary.length === 0) return null;
  const side = chosen ?? bestSide(muscles);
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.lg }}>
      <Figure muscles={muscles} side={side} height={height} />
      <View style={{ flex: 1, minWidth: 150, gap: space.md }}>
        <View accessible accessibilityLabel={`Works ${listMuscles(muscles.primary)}.${muscles.secondary.length > 0 ? ` Helped by ${listMuscles(muscles.secondary)}.` : ""}`} style={{ gap: space.md }}>
          <Legend color={UI.selected} label="Main" value={listMuscles(muscles.primary)} />
          {muscles.secondary.length > 0 ? <Legend color={UI.secondaryAction} label="Helping" value={listMuscles(muscles.secondary)} /> : null}
        </View>
        <SideSwitch side={side} onChange={setChosen} />
      </View>
    </View>
  );
}

/** The figure as a way to choose a muscle. The names beside it do the same, so nobody has to hit the drawing. */
export function MusclePicker({ value, onChange }: { value: MuscleGroup | null; onChange: (muscle: MuscleGroup) => void }) {
  const [side, setSide] = useState<Side>("front");
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.lg }}>
      <Figure muscles={{ primary: value ? [value] : [], secondary: [] }} side={side} height={300} onPick={onChange} />
      <View style={{ flex: 1, gap: space.lg }}>
        <SideSwitch side={side} onChange={setSide} />
        <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {seenFrom(side).map((muscle) => (
            <Chip key={muscle} role="radio" label={muscleName(muscle)} selected={value === muscle} onPress={() => onChange(muscle)} />
          ))}
        </View>
      </View>
    </View>
  );
}

function SideSwitch({ side, onChange }: { side: Side; onChange: (side: Side) => void }) {
  "use no memo";
  useThemeScheme();
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: "row", alignSelf: "flex-start", gap: space.xs }}>
      {(["front", "back"] as const).map((option) => (
        <PressableScale
          key={option}
          onPress={() => onChange(option)}
          accessibilityRole="radio"
          accessibilityState={{ checked: side === option }}
          accessibilityLabel={`${option === "front" ? "Front" : "Back"} of the body`}
          style={{ minHeight: size.target, justifyContent: "center" }}
        >
          <CutBox
            cut={cut.chip}
            fill={side === option ? withAlpha(UI.selected, 0.14) : UI.surface}
            stroke={side === option ? UI.selected : UI.borderControl}
            style={{ paddingHorizontal: space.lg, paddingVertical: space.sm }}
          >
            <Text variant="label" tone={side === option ? "selected" : "muted"}>{option === "front" ? "Front" : "Back"}</Text>
          </CutBox>
        </PressableScale>
      ))}
    </View>
  );
}

function Legend({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <View style={{ flexDirection: "row", gap: space.sm }}>
      <View style={{ width: 10, height: 10, marginTop: 6, backgroundColor: color, transform: [{ skewX: "-12deg" }] }} />
      <View style={{ flex: 1 }}>
        <Text variant="label" tone="muted">{label}</Text>
        <Text variant="bodyStrong">{value}</Text>
      </View>
    </View>
  );
}
