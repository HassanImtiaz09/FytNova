/**
 * Stable exercise identity.
 *
 * Plans spell the same exercise many ways ("Pull-ups", "pull up", "Pullup").
 * History, previous values and personal bests must follow the exercise, not the
 * spelling. Matching is exact after tidying the text. It never guesses from a
 * partial name, because "Paused Bench Press" is not "Bench Press".
 */
import { EXERCISE_ALIASES, getAllExercises, type ExerciseInfo } from "@/lib/exercise-data";

const ABBREVIATIONS: Record<string, string> = {
  db: "dumbbell",
  bb: "barbell",
  kb: "kettlebell",
  rdl: "romanian deadlift",
  ohp: "overhead press",
};

/** Two-part names written as one word, and the reverse. Applied after plurals are removed. */
const JOINS: [RegExp, string][] = [
  [/\b(pull|push|chin|sit|step)up\b/g, "$1 up"],
  [/\bpress up\b/g, "push up"],
  [/\bpull down\b/g, "pulldown"],
  [/\bpush down\b/g, "pushdown"],
  [/\bbentover\b/g, "bent over"],
  [/\bt bar\b/g, "tbar"],
  [/\bflye\b/g, "fly"],
];

/** More spellings of catalogue exercises. Only true synonyms belong here. */
const SYNONYMS: Record<string, string> = {
  "barbell bench press": "bench press",
  "flat bench press": "bench press",
  "flat barbell bench press": "bench press",
  "bent over barbell row": "bent over row",
  "barbell bent over row": "bent over row",
  "barbell back squat": "squat",
  "barbell overhead press": "overhead press",
  "standing overhead press": "overhead press",
  "barbell deadlift": "deadlift",
  "conventional deadlift": "deadlift",
  "barbell romanian deadlift": "romanian deadlift",
  "barbell hip thrust": "hip thrust",
  "cable tricep pushdown": "tricep pushdown",
  "seated dumbbell shoulder press": "dumbbell shoulder press",
  "dumbbell lateral raise": "lateral raise",
  "cable face pull": "face pull",
};

function singular(token: string): string {
  if (token.length < 3) return token;
  if (token.endsWith("ies")) return `${token.slice(0, -3)}y`;
  if (/(ch|sh|ss|x)es$/.test(token)) return token.slice(0, -2);
  if (token.endsWith("s") && !token.endsWith("ss")) return token.slice(0, -1);
  return token;
}

/** One tidy spelling: lower case, no punctuation, singular, common abbreviations expanded. */
export function canonicalExerciseName(name: string): string {
  let text = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .map((token) => ABBREVIATIONS[token] ?? singular(token))
    .join(" ");
  for (const [pattern, replacement] of JOINS) text = text.replace(pattern, replacement);
  return text;
}

let catalogue: Map<string, ExerciseInfo> | null = null;

function getCatalogue(): Map<string, ExerciseInfo> {
  if (catalogue) return catalogue;
  const map = new Map<string, ExerciseInfo>();
  const byKey = new Map(getAllExercises().map((ex) => [ex.key, ex]));
  for (const [alias, key] of [...Object.entries(SYNONYMS), ...Object.entries(EXERCISE_ALIASES)]) {
    const info = byKey.get(key);
    if (info) map.set(canonicalExerciseName(alias), info);
  }
  // Catalogue names win over aliases.
  for (const ex of byKey.values()) map.set(canonicalExerciseName(ex.key), ex);
  catalogue = map;
  return map;
}

/** Catalogue entry for exactly this exercise, or null. */
export function findCatalogueExercise(name: string): ExerciseInfo | null {
  return getCatalogue().get(canonicalExerciseName(name)) ?? null;
}

function slug(text: string): string {
  return text.replace(/\s+/g, "-");
}

/** "ex:bench-press" for catalogue exercises, "custom:<name>" for anything else. */
export function exerciseIdFor(name: string): string {
  const info = findCatalogueExercise(name);
  if (info) return `ex:${slug(info.key)}`;
  return `custom:${slug(canonicalExerciseName(name)) || "exercise"}`;
}
