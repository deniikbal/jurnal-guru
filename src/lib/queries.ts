import {
  and,
  count,
  countDistinct,
  desc,
  eq,
  gte,
  ilike,
  lte,
  sql,
  type SQL,
} from "drizzle-orm";
import { db } from "./db";
import { activities, journals, schedules, users } from "./db/schema";
import { todayISO } from "./format";

export type WeeklyJournalPoint = {
  label: string;
  total: number;
  assessed: number;
};

/** Jumlah jurnal per minggu (Senin) untuk `weeks` minggu terakhir, termasuk minggu berjalan. */
export async function journalWeeklyTrend(
  ownerFilter: SQL | undefined,
  weeks = 8,
): Promise<WeeklyJournalPoint[]> {
  const today = todayISO();
  const now = new Date(`${today}T00:00:00Z`);
  const dow = (now.getUTCDay() + 6) % 7; // Senin = 0
  const monday = new Date(now);
  monday.setUTCDate(now.getUTCDate() - dow - (weeks - 1) * 7);
  const start = monday.toISOString().slice(0, 10);

  const rows = await db
    .select({
      week: sql<string>`to_char(date_trunc('week', ${journals.date}), 'YYYY-MM-DD')`,
      total: count(),
      assessed:
        sql<number>`count(*) filter (where ${journals.hasAssessment})`.mapWith(
          Number,
        ),
    })
    .from(journals)
    .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
    .where(and(gte(journals.date, start), ownerFilter))
    .groupBy(sql`date_trunc('week', ${journals.date})`);

  const byWeek = new Map(rows.map((row) => [row.week, row]));
  const fmt = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  const points: WeeklyJournalPoint[] = [];
  for (let i = 0; i < weeks; i++) {
    const day = new Date(monday);
    day.setUTCDate(monday.getUTCDate() + i * 7);
    const key = day.toISOString().slice(0, 10);
    const row = byWeek.get(key);
    points.push({
      label: fmt.format(day),
      total: row ? Number(row.total) : 0,
      assessed: row ? Number(row.assessed) : 0,
    });
  }
  return points;
}

export type ActivityFilters = {
  teacherId?: string;
  from?: string;
  to?: string;
  subject?: string;
  limit?: number;
};

export type ActivityRow = {
  id: string;
  teacherId: string;
  teacherName: string;
  date: string;
  time: string;
  subject: string;
  className: string;
  notes: string | null;
};

function activityWhere(filters: ActivityFilters): SQL | undefined {
  const conds: SQL[] = [];
  if (filters.teacherId) conds.push(eq(activities.teacherId, filters.teacherId));
  if (filters.from) conds.push(gte(activities.date, filters.from));
  if (filters.to) conds.push(lte(activities.date, filters.to));
  if (filters.subject) {
    conds.push(ilike(activities.subject, `%${filters.subject}%`));
  }
  return conds.length ? and(...conds) : undefined;
}

export async function listActivities(
  filters: ActivityFilters = {},
): Promise<ActivityRow[]> {
  return db
    .select({
      id: activities.id,
      teacherId: activities.teacherId,
      teacherName: users.name,
      date: activities.date,
      time: activities.time,
      subject: activities.subject,
      className: activities.className,
      notes: activities.notes,
    })
    .from(activities)
    .innerJoin(users, eq(activities.teacherId, users.id))
    .where(activityWhere(filters))
    .orderBy(desc(activities.date), desc(activities.time), desc(activities.id))
    .limit(filters.limit ?? 200);
}

export async function getActivityById(id: string) {
  const [row] = await db
    .select()
    .from(activities)
    .where(eq(activities.id, id))
    .limit(1);
  return row ?? null;
}

export async function countActivities(
  filters: ActivityFilters = {},
): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(activities)
    .where(activityWhere(filters));
  return Number(row?.value ?? 0);
}

export async function statActivities(
  filters: ActivityFilters = {},
): Promise<{ total: number; subjects: number }> {
  const [row] = await db
    .select({
      total: count(),
      subjects: countDistinct(activities.subject),
    })
    .from(activities)
    .where(activityWhere(filters));
  return {
    total: Number(row?.total ?? 0),
    subjects: Number(row?.subjects ?? 0),
  };
}

export async function countTeachers(activeOnly = true): Promise<number> {
  const conds = [eq(users.role, "guru")];
  if (activeOnly) conds.push(eq(users.isActive, true));
  const [row] = await db
    .select({ value: count() })
    .from(users)
    .where(and(...conds));
  return Number(row?.value ?? 0);
}

export async function listTeachers() {
  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      isActive: users.isActive,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.role, "guru"))
    .orderBy(users.name);
}

export type TeacherSummary = {
  teacherId: string;
  name: string;
  isActive: boolean;
  total: number;
};

export async function perTeacherSummary(filters: {
  from?: string;
  to?: string;
} = {}): Promise<TeacherSummary[]> {
  const joinConds = [eq(activities.teacherId, users.id)];
  if (filters.from) joinConds.push(gte(activities.date, filters.from));
  if (filters.to) joinConds.push(lte(activities.date, filters.to));

  const rows = await db
    .select({
      teacherId: users.id,
      name: users.name,
      isActive: users.isActive,
      total: count(activities.id),
    })
    .from(users)
    .leftJoin(activities, and(...joinConds))
    .where(eq(users.role, "guru"))
    .groupBy(users.id, users.name, users.isActive)
    .orderBy(desc(count(activities.id)), users.name);

  return rows.map((r) => ({ ...r, total: Number(r.total) }));
}
