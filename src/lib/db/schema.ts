import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", ["admin", "guru"]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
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
    id: uuid("id").primaryKey().defaultRandom(),
    teacherId: uuid("teacher_id")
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
  id: uuid("id").primaryKey().defaultRandom(),
  classroom: text("classroom").notNull().unique(),
  teacherId: uuid("teacher_id").references(() => users.id, {
    onDelete: "set null",
  }),
});

export const subjects = pgTable("subjects", {
  id: uuid("id").primaryKey().defaultRandom(),
  mapel: text("mapel").notNull().unique(),
});

export const students = pgTable("students", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  gender: studentGenderEnum("gender").notNull(),
  nis: text("nis").notNull().unique(),
  classroomId: uuid("classroom_id").references(() => classes.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const scheduleDayEnum = pgEnum("schedule_day", [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
]);

export const schedules = pgTable(
  "schedules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hari: scheduleDayEnum("hari").notNull(),
    jamKe: integer("jam_ke").notNull(),
    jamMulai: time("jam_mulai").notNull(),
    jamSelesai: time("jam_selesai").notNull(),
    mapelId: uuid("mapel_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    classroomId: uuid("classroom_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    teacherId: uuid("teacher_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("schedules_class_slot_unique").on(
      t.hari,
      t.jamKe,
      t.classroomId,
    ),
    index("schedules_teacher_idx").on(t.teacherId),
  ],
);

export const attendanceStatusEnum = pgEnum("attendance_status", [
  "Hadir",
  "Sakit",
  "Izin",
  "Alpa",
]);

export const attendances = pgTable(
  "attendances",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    scheduleId: uuid("schedule_id")
      .notNull()
      .references(() => schedules.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    date: date("date", { mode: "string" }).notNull(),
    status: attendanceStatusEnum("status").notNull().default("Hadir"),
    notes: text("notes"),
    recordedBy: uuid("recorded_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("attendances_schedule_student_date_unique").on(
      t.scheduleId,
      t.studentId,
      t.date,
    ),
    index("attendances_date_idx").on(t.date),
  ],
);

export const gradeWeights = pgTable(
  "grade_weights",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    weight: doublePrecision("weight").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("grade_weights_subject_name_unique").on(t.subjectId, t.name),
  ],
);

export const assessmentNames = pgTable(
  "assessment_names",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    gradeWeightId: uuid("grade_weight_id")
      .notNull()
      .references(() => gradeWeights.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("assessment_names_weight_name_unique").on(
      t.gradeWeightId,
      t.name,
    ),
  ],
);

export const journals = pgTable(
  "journals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    scheduleId: uuid("schedule_id")
      .notNull()
      .references(() => schedules.id, { onDelete: "cascade" }),
    date: date("date", { mode: "string" }).notNull(),
    teacherId: uuid("teacher_id").references(() => users.id, {
      onDelete: "set null",
    }),
    materi: text("materi").notNull(),
    hasAssessment: boolean("has_assessment").notNull().default(false),
    gradeWeightId: uuid("grade_weight_id").references(() => gradeWeights.id, {
      onDelete: "set null",
    }),
    assessmentNameId: uuid("assessment_name_id").references(
      () => assessmentNames.id,
      { onDelete: "set null" },
    ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("journals_schedule_date_unique").on(t.scheduleId, t.date),
    index("journals_date_idx").on(t.date),
  ],
);

export const assessments = pgTable(
  "assessments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    journalId: uuid("journal_id")
      .notNull()
      .references(() => journals.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    score: doublePrecision("score"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("assessments_journal_student_unique").on(
      t.journalId,
      t.studentId,
    ),
  ],
);

export const journalPhotos = pgTable(
  "journal_photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    journalId: uuid("journal_id")
      .notNull()
      .references(() => journals.id, { onDelete: "cascade" }),
    driveFileId: text("drive_file_id").notNull(),
    fileName: text("file_name").notNull(),
    caption: text("caption"),
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("journal_photos_journal_idx").on(t.journalId)],
);

export const kinerjaSettings = pgTable(
  "kinerja_settings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    teacherName: text("teacher_name"),
    teacherNip: text("teacher_nip"),
    schoolName: text("school_name").notNull().default("SMAN 1 Bantarujeg"),
    principalName: text("principal_name"),
    principalNip: text("principal_nip"),
    mapelId: uuid("mapel_id").references(() => subjects.id, {
      onDelete: "set null",
    }),
    tingkat: text("tingkat").notNull().default("X"),
    indikator: text("indikator"),
    targetSiswa: integer("target_siswa").notNull().default(400),
    targetKualitas: doublePrecision("target_kualitas").notNull().default(100),
    targetBulan: integer("target_bulan").notNull().default(12),
    periodStartMonth: integer("period_start_month").notNull().default(7),
    tempat: text("tempat").notNull().default("Bantarujeg"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("kinerja_settings_user_unique").on(t.userId)],
);

export type User = typeof users.$inferSelect;
export type Activity = typeof activities.$inferSelect;
export type Student = typeof students.$inferSelect;
export type ClassRoom = typeof classes.$inferSelect;
export type Subject = typeof subjects.$inferSelect;
export type Schedule = typeof schedules.$inferSelect;
export type Attendance = typeof attendances.$inferSelect;
export type Journal = typeof journals.$inferSelect;
export type GradeWeight = typeof gradeWeights.$inferSelect;
export type AssessmentName = typeof assessmentNames.$inferSelect;
export type Assessment = typeof assessments.$inferSelect;
export type KinerjaSettings = typeof kinerjaSettings.$inferSelect;
