import { describe, expect, it } from "vitest";
import { findCatalogueExercise } from "@/lib/training/exercise-identity";
import { estimateMinutes, normalizeSession } from "@/lib/training/plan-parser";
import { GOALS, MAX_DAYS, PLACES, buildStarterPlan, placeOnDays, toggleDay } from "@/lib/training/starter-plans";

/** What the catalogue may ask for at each place. */
const AT_HOME = /^(bodyweight|dumbbells?|bodyweight or .*|dumbbell or .*|barbell or dumbbells|dumbbell, bench)$/i;
const NO_EQUIPMENT = /^bodyweight/i;

const weeks = [[2], [0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 4, 5], [0, 1, 2, 3, 4, 5]];

describe("ready-made plans", () => {
  for (const { key: place } of PLACES) {
    for (const { key: goal } of GOALS) {
      it(`${place}, ${goal}: trains on the chosen days with known exercises`, () => {
        for (const weekdays of weeks) {
          const plan = buildStarterPlan({ goal, place, weekdays });
          expect(plan).toHaveLength(7);
          plan.forEach((day, i) => {
            const session = normalizeSession(day)!;
            expect(session.isRest).toBe(!weekdays.includes(i));
            if (session.isRest) return;
            expect(session.exercises).toHaveLength(5);
            expect(estimateMinutes(session.exercises)).toBeGreaterThanOrEqual(20);
            expect(estimateMinutes(session.exercises)).toBeLessThanOrEqual(60);
            for (const ex of session.exercises) {
              const known = findCatalogueExercise(ex.name);
              expect(known, ex.name).not.toBeNull();
              expect(known!.difficulty, ex.name).not.toBe("advanced");
              expect(ex.target.kind, ex.name).not.toBe("open");
              if (place === "dumbbells") expect(known!.equipment, ex.name).toMatch(AT_HOME);
              if (place === "none") expect(known!.equipment, ex.name).toMatch(NO_EQUIPMENT);
            }
          });
        }
      });
    }
  }

  it("never fills the whole week", () => {
    const plan = buildStarterPlan({ goal: "maintain", place: "gym", weekdays: [0, 1, 2, 3, 4, 5, 6] });
    expect(plan.filter((day) => day.isRest)).toHaveLength(1);
  });

  it("moves another plan's sessions onto the chosen days, in order", () => {
    const placed = placeOnDays([{ focus: "One" }, { focus: "Two" }], [6, 1]);
    expect(placed.map((day) => day.focus)).toEqual(["Rest", "One", "Rest", "Rest", "Rest", "Rest", "Two"]);
    expect(placeOnDays([], [1]).every((day) => day.isRest)).toBe(true);
  });

  it("keeps at least one training day and one day off when days are tapped", () => {
    expect(toggleDay([0, 4], 2).sort()).toEqual([0, 2, 4]);
    expect(toggleDay([0, 2, 4], 2)).toEqual([0, 4]);
    expect(toggleDay([3], 3)).toEqual([3]);
    expect(toggleDay([0, 1, 2, 3, 4, 5], 6)).toHaveLength(MAX_DAYS);
  });
});
