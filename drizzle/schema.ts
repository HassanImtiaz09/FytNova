import {
  boolean,
  float,
  int,
  mediumtext,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const userProfiles = mysqlTable("user_profiles", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  age: int("age"),
  gender: varchar("gender", { length: 20 }),
  heightCm: float("heightCm"),
  weightKg: float("weightKg"),
  goal: varchar("goal", { length: 50 }),
  workoutStyle: varchar("workoutStyle", { length: 50 }),
  dietaryPreference: varchar("dietaryPreference", { length: 50 }),
  currentBodyFat: float("currentBodyFat"),
  targetBodyFat: float("targetBodyFat"),
  units: varchar("units", { length: 20 }).default("metric"),
  daysPerWeek: int("daysPerWeek").default(4),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const bodyScans = mysqlTable("body_scans", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  photoUrl: text("photoUrl"),
  estimatedBodyFat: float("estimatedBodyFat"),
  confidenceLow: float("confidenceLow"),
  confidenceHigh: float("confidenceHigh"),
  muscleMassEstimate: varchar("muscleMassEstimate", { length: 50 }),
  analysisNotes: text("analysisNotes"),
  transformationsJson: text("transformationsJson"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const fitnessPlans = mysqlTable("fitness_plans", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  planType: mysqlEnum("planType", ["workout", "meal"]).notNull(),
  goal: varchar("goal", { length: 50 }),
  workoutStyle: varchar("workoutStyle", { length: 50 }),
  dietaryPreference: varchar("dietaryPreference", { length: 50 }),
  planJson: text("planJson").notNull(),
  insight: text("insight"),
  status: mysqlEnum("status", ["active", "archived"]).default("active").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const progressPhotos = mysqlTable("progress_photos", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  photoUrl: text("photoUrl").notNull(),
  note: text("note"),
  aiCommentary: text("aiCommentary"),
  isBaseline: boolean("isBaseline").default(false).notNull(),
  weightKg: float("weightKg"),
  bodyFatPercent: float("bodyFatPercent"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const mealLogs = mysqlTable("meal_logs", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  mealType: varchar("mealType", { length: 50 }),
  calories: int("calories"),
  protein: float("protein"),
  carbs: float("carbs"),
  fat: float("fat"),
  photoUrl: text("photoUrl"),
  loggedAt: timestamp("loggedAt").defaultNow().notNull(),
});

export const workoutSessions = mysqlTable("workout_sessions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  planId: int("planId"),
  dayName: varchar("dayName", { length: 50 }),
  focus: varchar("focus", { length: 100 }),
  completedExercisesJson: text("completedExercisesJson"),
  durationMinutes: int("durationMinutes"),
  completedAt: timestamp("completedAt").defaultNow().notNull(),
  /** Made on the phone, so a repeated upload is recognised. Null for older app versions. */
  operationId: varchar("operationId", { length: 64 }),
  /** When the server received it. completedAt comes from the phone's clock. */
  receivedAt: timestamp("receivedAt"),
  /** The whole workout, set by set (shared/workout-record.ts). */
  detailsJson: mediumtext("detailsJson"),
}, (table) => ({
  userOperation: uniqueIndex("workout_sessions_user_operation").on(table.userId, table.operationId),
}));

export const aiUsage = mysqlTable("ai_usage", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  endpoint: varchar("endpoint", { length: 100 }).notNull(),
  month: varchar("month", { length: 7 }).notNull(), // YYYY-MM
  callCount: int("callCount").default(0).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

// ── Progress Entries (manual weight / body-fat logging) ──────────────────────
export const progressEntries = mysqlTable("progress_entries", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  weightKg: float("weightKg"),
  bodyFatPercent: float("bodyFatPercent"),
  note: text("note"),
  /** Where this entry came from: manual | checkin | scan */
  source: varchar("source", { length: 20 }).default("manual").notNull(),
  /** Allow the user to pick a date (defaults to now) */
  recordedAt: timestamp("recordedAt").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type AiUsage = typeof aiUsage.$inferSelect;

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type UserProfile = typeof userProfiles.$inferSelect;
export type InsertUserProfile = typeof userProfiles.$inferInsert;
export type BodyScan = typeof bodyScans.$inferSelect;
export type FitnessPlan = typeof fitnessPlans.$inferSelect;
export type ProgressPhoto = typeof progressPhotos.$inferSelect;
export type MealLog = typeof mealLogs.$inferSelect;
export type WorkoutSession = typeof workoutSessions.$inferSelect;


// ââ User Goals (target transformation from body scan) ââââââââââââââââââââââââ
export const userGoals = mysqlTable("user_goals", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  targetBodyFat: float("targetBodyFat").notNull(),
  imageUrl: text("imageUrl"),
  description: text("description"),
  originalPhotoUrl: text("originalPhotoUrl"),
  originalBodyFat: float("originalBodyFat"),
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

// ââ Progress Check-ins (AI-analysed progress photos) âââââââââââââââââââââââââ
export const progressCheckins = mysqlTable("progress_checkins", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  photoUrl: text("photoUrl").notNull(),
  weightKg: float("weightKg"),
  bodyFatEstimate: float("bodyFatEstimate"),
  progressRating: varchar("progressRating", { length: 20 }),
  summary: text("summary"),
  analysisJson: text("analysisJson"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ProgressEntry = typeof progressEntries.$inferSelect;
export type InsertProgressEntry = typeof progressEntries.$inferInsert;

// ── User Subscriptions (Stripe-backed) ──────────────────────────────────────
export const userSubscriptions = mysqlTable("user_subscriptions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  stripeCustomerId: varchar("stripeCustomerId", { length: 255 }),
  stripeSubscriptionId: varchar("stripeSubscriptionId", { length: 255 }),
  plan: mysqlEnum("plan", ["free", "basic", "pro"]).default("free").notNull(),
  billingCycle: mysqlEnum("billingCycle", ["monthly", "annual"]).default("monthly").notNull(),
  status: mysqlEnum("status", ["active", "trialing", "past_due", "canceled", "incomplete", "incomplete_expired", "unpaid"]).default("active").notNull(),
  currentPeriodStart: timestamp("currentPeriodStart"),
  currentPeriodEnd: timestamp("currentPeriodEnd"),
  cancelAtPeriodEnd: boolean("cancelAtPeriodEnd").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type UserSubscription = typeof userSubscriptions.$inferSelect;
export type InsertUserSubscription = typeof userSubscriptions.$inferInsert;

// ── Guest data imports ───────────────────────────────────────────────────────
// Verbatim copy of each guest-mode AsyncStorage value, one row per user + key.
// Re-importing the same key overwrites the row, so retries are idempotent.
export const guestDataImports = mysqlTable(
  "guest_data_imports",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    storageKey: varchar("storageKey", { length: 64 }).notNull(),
    payload: mediumtext("payload").notNull(),
    payloadLength: int("payloadLength").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (table) => ({
    userKey: uniqueIndex("guest_data_imports_user_key").on(table.userId, table.storageKey),
  }),
);

export type GuestDataImport = typeof guestDataImports.$inferSelect;
