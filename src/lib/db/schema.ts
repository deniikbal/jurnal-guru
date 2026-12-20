import {
  boolean,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  serial,
  text,
  time,
  timestamp,
} from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", ["admin", "guru"]);

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: userRoleEnum("role").notNull().default("guru"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const activities = pgTable(
  "activities",
  {
    id: serial("id").primaryKey(),
    teacherId: integer("teacher_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    date: date("date", { mode: "string" }).notNull(),
    time: time("time").notNull(),
    subject: text("subject").notNull(),
    className: text("class_name").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("activities_teacher_idx").on(t.teacherId),
    index("activities_date_idx").on(t.date),
  ],
);

export const studentGenderEnum = pgEnum("student_gender", ["L", "P"]);

export const classes = pgTable("classes", {
  id: serial("id").primaryKey(),
  classroom: text("classroom").notNull().unique(),
});

export const subjects = pgTable("subjects", {
  id: serial("id").primaryKey(),
  mapel: text("mapel").notNull().unique(),
});

export const students = pgTable("students", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  gender: studentGenderEnum("gender").notNull(),
  nis: text("nis").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type User = typeof users.$inferSelect;
export type Activity = typeof activities.$inferSelect;
export type Student = typeof students.$inferSelect;
export type ClassRoom = typeof classes.$inferSelect;
export type Subject = typeof subjects.$inferSelect;
