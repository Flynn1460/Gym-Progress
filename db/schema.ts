import { pgTable, serial, text, integer, doublePrecision, date, jsonb, timestamp, index } from "drizzle-orm/pg-core";

// One row per weight/rep run of an exercise, mirroring a row of the workbook sheet.
export const sets = pgTable(
  "sets",
  {
    id: serial().primaryKey(),
    date: date({ mode: "string" }).notNull(),
    dayType: text("day_type"),
    exerciseNumber: integer("exercise_number"),
    exercise: text().notNull(),
    weight: doublePrecision().notNull().default(0),
    reps: jsonb().$type<number[]>().notNull(),
    position: integer().notNull(),
  },
  (t) => [index("sets_date_position_idx").on(t.date, t.position)],
);

// A snapshot of every set, saved before each change so it can be restored.
export const backups = pgTable("backups", {
  id: serial().primaryKey(),
  name: text().notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  rows: jsonb().notNull(),
});
