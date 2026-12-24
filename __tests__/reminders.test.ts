import { describe, expect, it } from "vitest";
import { DEFAULT_REMINDERS, readReminderSettings, remindersFor, shiftClock, type ReminderSettings } from "../lib/reminders/reminders";

const everything: ReminderSettings = {
  training: { ...DEFAULT_REMINDERS.training, on: true },
  meals: { ...DEFAULT_REMINDERS.meals, on: true },
  water: { on: true },
  week: { ...DEFAULT_REMINDERS.week, on: true },
  pantry: { on: true },
};
const context = {
  today: "2026-12-24",
  trainingDays: [
    { weekday: 0, title: "Upper body", minutes: 35 },
    { weekday: 3, title: "Legs", minutes: 40 },
  ],
  useBy: [
    { name: "Milk", date: "2026-12-26" },
    { name: "Spinach", date: "2026-12-26" },
    { name: "Yoghurt", date: "2026-12-23" },
  ],
};

describe("reminders", () => {
  it("asks for nothing until the person switches something on", () => {
    expect(remindersFor(DEFAULT_REMINDERS, context)).toEqual([]);
    expect(readReminderSettings(null)).toEqual(DEFAULT_REMINDERS);
    expect(readReminderSettings("not json")).toEqual(DEFAULT_REMINDERS);
  });

  it("keeps what was saved and fills in what is new", () => {
    const saved = readReminderSettings(JSON.stringify({ water: { on: true }, training: { on: true, at: { hour: 6, minute: 30 } } }));
    expect(saved.water.on).toBe(true);
    expect(saved.training.at).toEqual({ hour: 6, minute: 30 });
    expect(saved.meals).toEqual(DEFAULT_REMINDERS.meals);
  });

  it("follows the plan's training days", () => {
    const training = remindersFor({ ...DEFAULT_REMINDERS, training: everything.training }, context);
    expect(training.map(({ title, on }) => [title, on])).toEqual([["Upper body today", { weekday: 0 }], ["Legs today", { weekday: 3 }]]);
    expect(remindersFor({ ...DEFAULT_REMINDERS, training: everything.training }, { ...context, trainingDays: [] })).toEqual([]);
  });

  it("puts everything to use on one day into one reminder, and leaves out what is past", () => {
    const pantry = remindersFor({ ...DEFAULT_REMINDERS, pantry: { on: true } }, context);
    expect(pantry).toEqual([expect.objectContaining({ body: "Milk, Spinach", on: { date: "2026-12-26" } })]);
  });

  it("sends nothing at night by default, and stays under the phone's limit", () => {
    const busyPantry = { ...context, useBy: Array.from({ length: 60 }, (_, i) => ({ name: `Item ${i}`, date: `2027-01-${String((i % 28) + 1).padStart(2, "0")}` })) };
    const all = remindersFor(everything, busyPantry);
    expect(all.length).toBeLessThanOrEqual(40);
    for (const { at } of all) expect(at.hour >= 7 && at.hour < 21).toBe(true);
  });

  it("never says the person is behind, and never mentions a streak", () => {
    for (const { title, body } of remindersFor(everything, context))
      expect(`${title} ${body}`).not.toMatch(/streak|don't|missed|skip|crush|goal|behind|!|keep it up/i);
  });

  it("moves a time around midnight", () => {
    expect(shiftClock({ hour: 23, minute: 45 }, 15)).toEqual({ hour: 0, minute: 0 });
    expect(shiftClock({ hour: 0, minute: 0 }, -15)).toEqual({ hour: 23, minute: 45 });
  });
});
