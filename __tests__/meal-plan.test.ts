import { describe, expect, it } from "vitest";
import { inWeekOrder } from "@/lib/nutrition/meal-plan";

const curry = { name: "Lentil Curry", type: "dinner", photoQuery: "lentil curry" };
const oats = { name: "Oats with Berries", type: "breakfast" };

describe("a written meal plan", () => {
  it("runs from Monday to Sunday, whatever the days were called", () => {
    const plan = inWeekOrder({ days: [{ day: "SUN" }, { day: "Day 2" }, { day: "monday" }, { day: "3" }, { day: "Someday" }] });
    expect(plan.days.map(({ day }) => day)).toEqual(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]);
  });

  it("keeps every meal as written, also when two days are alike", () => {
    const days = ["Monday", "Tuesday", "Wednesday"].map((day) => ({ day, meals: [oats, curry] }));
    const names = inWeekOrder({ days }).days.map(({ meals }) => meals.map(({ name }) => name));
    expect(names).toEqual([["Oats with Berries", "Lentil Curry"], ["Oats with Berries", "Lentil Curry"], ["Oats with Berries", "Lentil Curry"], [], [], [], []]);
  });

  it("knows what to look for when a picture is needed, and keeps that there is none", () => {
    const [monday] = inWeekOrder({ days: [{ day: "Monday", meals: [oats, { ...curry, photoUrl: null }] }] }).days;
    expect(monday.meals).toEqual([{ ...oats, photoQuery: "oats with berries" }, { ...curry, photoUrl: null }]);
  });

  it("leaves something that is not a plan alone", () => {
    expect(inWeekOrder({ days: undefined })).toEqual({ days: undefined });
    expect(inWeekOrder({ days: "none" })).toEqual({ days: "none" });
  });
});
