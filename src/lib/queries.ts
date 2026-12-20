import {
  and,
  count,
  countDistinct,
  desc,
  eq,
  gte,
  ilike,
  lte,
  type SQL,
} from "drizzle-orm";
import { db } from "./db";
import { activities, users } from "./db/schema";

export type ActivityFilters = {
  teacherId?: number;
  from?: string;
  to?: string;
  subject?: string;
  limit?: number;
};

export type ActivityRow = {
  id: number;
  teacherId: number;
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

export async function getActivityById(id: number) {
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
  teacherId: number;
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
