import bcrypt from "bcryptjs";
import { and, asc, count, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  taughtClassroomIds,
  taughtSubjectIds,
} from "@/lib/teacher-scope";
import {
  assessmentNames,
  classes,
  gradeWeights,
  journals,
  schedules,
  subjects,
  users,
} from "@/lib/db/schema";
import { countTeachers } from "@/lib/queries";
import { monthStartISO, todayISO } from "@/lib/format";
import { signSession } from "@/lib/session-token";
import {
  clearLoginFailures,
  isLoginLocked,
  LOGIN_LOCK_MESSAGE,
  recordLoginFailure,
} from "@/lib/login-rate-limit";
import { loginSchema, DAYS } from "@/lib/validations";
import {
  ApiError,
  classSortCompare,
  firstZodError,
  json,
  readJson,
  requireApiSession,
} from "./core";

export async function handleMetaRoutes(
  method: string,
  segments: string[],
  request: Request,
): Promise<Response | null> {
  const path = segments.join("/");

  if (method === "POST" && path === "login") {
    const body = await readJson(request);
    const parsed = loginSchema.safeParse({
      email: body.email,
      password: body.password,
    });
    if (!parsed.success) throw new ApiError(400, firstZodError(parsed.error));
    const email = parsed.data.email.toLowerCase();
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";
    if (
      isLoginLocked(`mobile:ip:${ip}`) ||
      isLoginLocked(`mobile:email:${email}`)
    ) {
      throw new ApiError(429, LOGIN_LOCK_MESSAGE);
    }
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (!user || !user.isActive) {
      recordLoginFailure(`mobile:ip:${ip}`);
      recordLoginFailure(`mobile:email:${email}`);
      throw new ApiError(401, "Email atau password salah.");
    }
    const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!valid) {
      recordLoginFailure(`mobile:ip:${ip}`);
      recordLoginFailure(`mobile:email:${email}`);
      throw new ApiError(401, "Email atau password salah.");
    }
    clearLoginFailures(`mobile:ip:${ip}`);
    clearLoginFailures(`mobile:email:${email}`);
    const token = await signSession({
      userId: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    });
    return json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  }

  if (method === "GET" && path === "me") {
    const session = await requireApiSession(request);
    return json({
      user: {
        id: session.userId,
        name: session.name,
        email: session.email,
        role: session.role,
      },
    });
  }

  if (method === "GET" && path === "options") {
    const session = await requireApiSession(request);
    const isAdmin = session.role === "admin";
    const taughtClasses = isAdmin
      ? []
      : await taughtClassroomIds(session.userId);
    const taughtSubjects = isAdmin
      ? []
      : await taughtSubjectIds(session.userId);
    const classScope = isAdmin
      ? undefined
      : taughtClasses.length
        ? inArray(classes.id, taughtClasses)
        : sql`false`;
    const subjectScope = isAdmin
      ? undefined
      : taughtSubjects.length
        ? inArray(subjects.id, taughtSubjects)
        : sql`false`;
    const weightScope = isAdmin
      ? undefined
      : taughtSubjects.length
        ? inArray(gradeWeights.subjectId, taughtSubjects)
        : sql`false`;
    const [classRows, subjectRows, weightRows, teacherRows] = await Promise.all([
      db
        .select({
          id: classes.id,
          classroom: classes.classroom,
          teacherId: classes.teacherId,
          teacherName: users.name,
          studentCount: sql<number>`(select count(*) from students where students.classroom_id = ${classes.id})`.mapWith(
            Number,
          ),
        })
        .from(classes)
        .leftJoin(users, eq(classes.teacherId, users.id))
        .where(classScope),
      db
        .select({ id: subjects.id, mapel: subjects.mapel })
        .from(subjects)
        .where(subjectScope)
        .orderBy(asc(subjects.mapel)),
      db
        .select({
          id: gradeWeights.id,
          subjectId: gradeWeights.subjectId,
          subjectName: subjects.mapel,
          name: gradeWeights.name,
          weight: gradeWeights.weight,
        })
        .from(gradeWeights)
        .innerJoin(subjects, eq(gradeWeights.subjectId, subjects.id))
        .where(weightScope)
        .orderBy(asc(subjects.mapel), asc(gradeWeights.createdAt), asc(gradeWeights.name)),
      isAdmin
        ? db
            .select({
              id: users.id,
              name: users.name,
              email: users.email,
              isActive: users.isActive,
            })
            .from(users)
            .where(eq(users.role, "guru"))
            .orderBy(sql`lower(${users.name})`, asc(users.name))
        : Promise.resolve([]),
    ]);
    const sortedClasses = [...classRows]
      .sort((a, b) => classSortCompare(a.classroom, b.classroom))
      .map((row) => ({ ...row, studentCount: Number(row.studentCount) }));
    return json({
      classes: sortedClasses,
      subjects: subjectRows,
      gradeWeights: weightRows,
      teachers: teacherRows,
      days: [...DAYS],
    });
  }

  if (method === "GET" && path === "dashboard") {
    const session = await requireApiSession(request);
    const isAdmin = session.role === "admin";
    const today = todayISO();
    const monthStart = monthStartISO(today);
    const ownerFilter = isAdmin
      ? undefined
      : eq(schedules.teacherId, session.userId);

    const [monthRows, totalRows, assessedRows, todayRows, recent, teachers] =
      await Promise.all([
        db
          .select({ value: count() })
          .from(journals)
          .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
          .where(
            and(
              gte(journals.date, monthStart),
              lte(journals.date, today),
              ownerFilter,
            ),
          ),
        db
          .select({ value: count() })
          .from(journals)
          .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
          .where(ownerFilter),
        db
          .select({ value: count() })
          .from(journals)
          .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
          .where(and(eq(journals.hasAssessment, true), ownerFilter)),
        db
          .select({ value: count() })
          .from(journals)
          .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
          .where(and(eq(journals.date, today), ownerFilter)),
        db
          .select({
            id: journals.id,
            date: journals.date,
            materi: journals.materi,
            hasAssessment: journals.hasAssessment,
            jamKe: schedules.jamKe,
            mapel: subjects.mapel,
            classroom: classes.classroom,
            teacherName: users.name,
            assessmentName: assessmentNames.name,
            assessmentType: gradeWeights.name,
            assessmentWeight: gradeWeights.weight,
          })
          .from(journals)
          .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
          .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
          .innerJoin(classes, eq(schedules.classroomId, classes.id))
          .leftJoin(users, eq(journals.teacherId, users.id))
          .leftJoin(gradeWeights, eq(journals.gradeWeightId, gradeWeights.id))
          .leftJoin(assessmentNames, eq(journals.assessmentNameId, assessmentNames.id))
          .where(ownerFilter)
          .orderBy(desc(journals.date), desc(journals.createdAt))
          .limit(6),
        isAdmin ? countTeachers(true) : Promise.resolve(0),
      ]);

    const todayNameRaw = new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      timeZone: "Asia/Jakarta",
    }).format(new Date());
    const todayName: (typeof DAYS)[number] =
      (DAYS as readonly string[]).includes(todayNameRaw)
        ? (todayNameRaw as (typeof DAYS)[number])
        : "Senin";
    const nowHHMM = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Jakarta",
    }).format(new Date());
    const scheduleConds = [eq(schedules.hari, todayName)];
    if (!isAdmin) scheduleConds.push(eq(schedules.teacherId, session.userId));
    const todayScheduleRows = await db
      .select({
        id: schedules.id,
        jamKe: schedules.jamKe,
        jamMulai: schedules.jamMulai,
        jamSelesai: schedules.jamSelesai,
        mapel: subjects.mapel,
        classroom: classes.classroom,
        teacherName: users.name,
        hasJournal: sql<boolean>`exists (select 1 from journals j where j.schedule_id = ${schedules.id} and j.date = ${today})`,
      })
      .from(schedules)
      .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
      .innerJoin(classes, eq(schedules.classroomId, classes.id))
      .leftJoin(users, eq(schedules.teacherId, users.id))
      .where(and(...scheduleConds))
      .orderBy(asc(schedules.jamKe));
    const todayMissing = todayScheduleRows.filter((row) => !row.hasJournal).length;
    const nextScheduleRow =
      todayScheduleRows.find(
        (row) => String(row.jamSelesai).slice(0, 5) >= nowHHMM,
      ) ?? null;

    return json({
      stats: {
        teachers,
        monthJournals: Number(monthRows[0]?.value ?? 0),
        totalJournals: Number(totalRows[0]?.value ?? 0),
        assessedJournals: Number(assessedRows[0]?.value ?? 0),
        todayJournals: Number(todayRows[0]?.value ?? 0),
        todayMissing,
      },
      nextSchedule: nextScheduleRow
        ? {
            scheduleId: nextScheduleRow.id,
            jamKe: nextScheduleRow.jamKe,
            jamMulai: String(nextScheduleRow.jamMulai).slice(0, 5),
            jamSelesai: String(nextScheduleRow.jamSelesai).slice(0, 5),
            mapel: nextScheduleRow.mapel,
            classroom: nextScheduleRow.classroom,
            teacherName: nextScheduleRow.teacherName,
          }
        : null,
      todaySchedule: todayScheduleRows.map((row) => ({
        scheduleId: row.id,
        jamKe: row.jamKe,
        jamMulai: String(row.jamMulai).slice(0, 5),
        jamSelesai: String(row.jamSelesai).slice(0, 5),
        mapel: row.mapel,
        classroom: row.classroom,
        teacherName: row.teacherName,
        hasJournal: row.hasJournal,
      })),
      todayMissing,
      recent,
    });
  }

  return null;
}
