import React from "react";
import { View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { CutBox, PressableScale, Text } from "@/components/ds";
import { UI } from "@/constants/ui-colors";
import { cut, size, space, withAlpha } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";
import type { SessionExercise, SetRecord, WeightUnit } from "@/lib/training/session";
import { clockText } from "@/components/ds/format";
import { describeSet, isTimed } from "./describe";

/** Every set of one exercise. Tapping a set opens it for changes. */
export function SetTable({ exercise, unit, current, onOpen }: { exercise: SessionExercise; unit: WeightUnit; current: string | null; onOpen: (set: SetRecord) => void }) {
  const timed = isTimed(exercise);
  return (
    <View style={{ gap: space.xs }}>
      <Row cells={["Set", `Weight (${unit})`, timed ? "Time" : "Reps", "Done"]} header />
      {exercise.sets.map((set, i) => (
        <SetRow key={set.id} number={i + 1} set={set} unit={unit} timed={timed} current={set.id === current} onPress={() => onOpen(set)} />
      ))}
    </View>
  );
}

function SetRow({ number, set, unit, timed, current, onPress }: { number: number; set: SetRecord; unit: WeightUnit; timed: boolean; current: boolean; onPress: () => void }) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const logged = set.status === "logged";
  const amount = timed ? set.seconds : set.reps;
  const value = amount === null ? "–" : timed ? clockText(amount * 1000) : String(amount);
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Set ${number}. ${describeSet(set, unit) ?? "Nothing entered"}. ${logged ? "Done" : current ? "Next" : "Not done yet"}`}
      accessibilityHint="Opens this set to change it"
    >
      <CutBox
        cut={cut.chip}
        corners={["br"]}
        fill={current ? withAlpha(UI.selected, 0.1) : UI.surface}
        stroke={current ? UI.selected : UI.borderDecorative}
        strokeWidth={current ? 1.75 : 1}
      >
        <Row
          cells={[String(number), set.weight === null ? "–" : String(set.weight), value]}
          dimmed={!logged && !current}
          last={<MaterialIcons name={logged ? "check-circle" : "radio-button-unchecked"} size={24} color={logged ? UI.success : UI.textSecondary} />}
        />
      </CutBox>
    </PressableScale>
  );
}

function Row({ cells, header, dimmed, last }: { cells: string[]; header?: boolean; dimmed?: boolean; last?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", minHeight: header ? undefined : size.target, paddingHorizontal: space.sm }}>
      {cells.map((cell, i) => (
        <Text key={i} variant={header ? "label" : "bodyStrong"} tone={header || dimmed ? "muted" : "default"} align="center" style={{ flex: i === 0 || i === 3 ? 0.8 : 1.2 }}>
          {cell}
        </Text>
      ))}
      {last ? <View style={{ flex: 0.8, alignItems: "center" }}>{last}</View> : null}
    </View>
  );
}
