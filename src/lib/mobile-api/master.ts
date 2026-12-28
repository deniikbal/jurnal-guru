import bcrypt from "bcryptjs";
import {
  and,
  asc,
  count,
  eq,
  ilike,
  inArray,
  isNotNull,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { db } from "@/lib/db";
import { taughtClassroomIds } from "@/lib/teacher-scope";
import {
  classes,
  gradeWeights,
  students,
  subjects,
  users,
} from "@/lib/db/schema";
import { classNaturalOrder } from "@/lib/class-order";
import { formatPercent } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import {
  classSchema,
  gradeWeightSchema,
  studentSchema,
  subjectSchema,
  teacherSchema,
} from "@/lib/validations";
import {
  ApiError,
  firstZodError,
  json,
  pagingFrom,
  pagingMeta,
  readJson,
  requireApiSession,
} from "./core";

async function loadClassItem(id: string) {
  const [row] = await db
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
    .where(eq(classes.id, id))
    .limit(1);
  return row ?? null;
}

async function loadStudentItem(id: string) {
  const [row] = await db
    .select({
      id: students.id,
      name: students.name,
      gender: students.gender,
      nis: students.nis,
      classroomId: students.classroomId,
      classroomName: classes.classroom,
      createdAt: students.createdAt,
      updatedAt: students.updatedAt,
    })
    .from(students)
    .leftJoin(classes, eq(students.classroomId, classes.id))
    .where(eq(students.id, id))
    .limit(1);
  return row
    ? {
        ...row,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      }
    : null;
}

async function loadWeightItem(id: string) {
  const [row] = await db
    .select({
      id: gradeWeights.id,
      subjectId: gradeWeights.subjectId,
      subjectName: subjects.mapel,
      name: gradeWeights.name,
      weight: gradeWeights.weight,
    })
    .from(gradeWeights)
    .innerJoin(subjects, eq(gradeWeights.subjectId, subjects.id))
    .where(eq(gradeWeights.id, id))
    .limit(1);
  return row ?? null;
}

export async function handleMasterRoutes(
  method: string,
  segments: string[],
  request: Request,
  url: URL,
): Promise<Response | null> {
  const [head, id, sub] = segments;

  // ---------------- Classes ----------------
  if (head === "classes" && segments.length === 1) {
    if (method === "GET") {
      await requireApiSession(request, true);
      const { page, pageSize, offset } = pagingFrom(url);
      const q = (url.searchParams.get("q") ?? "").trim();
      const cond = q ? ilike(classes.classroom, `%${q}%`) : undefined;
      const [rows, totalRows] = await Promise.all([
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
          .where(cond)
          .orderBy(...classNaturalOrder())
          .limit(pageSize)
          .offset(offset),
        db.select({ value: count() }).from(classes).where(cond),
      ]);
      const total = Number(totalRows[0]?.value ?? 0);
      return json({
        items: rows.map((row) => ({ ...row, studentCount: Number(row.studentCount) })),
        ...pagingMeta(total, page, pageSize),
      });
    }
    if (method === "POST") {
      await requireApiSession(request, true);
      const body = await readJson(request);
      const parsed = classSchema.safeParse({ classroom: body.classroom });
      if (!parsed.success) throw new ApiError(400, firstZodError(parsed.error));
      const teacherRaw = String(body.teacherId ?? "").trim();
      const teacherId =
        teacherRaw && teacherRaw !== "none" ? teacherRaw : null;
      if (teacherId) {
        if (!isUuid(teacherId)) throw new ApiError(400, "Wali kelas tidak valid.");
        const [teacher] = await db
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.id, teacherId), eq(users.role, "guru")))
          .limit(1);
        if (!teacher) throw new ApiError(400, "Wali kelas tidak ditemukan.");
      }
      const [existing] = await db
        .select({ id: classes.id })
        .from(classes)
        .where(eq(classes.classroom, parsed.data.classroom))
        .limit(1);
      if (existing) throw new ApiError(409, "Kelas sudah ada.");
      const [created] = await db
        .insert(classes)
        .values({ classroom: parsed.data.classroom, teacherId })
        .returning({ id: classes.id });
      return json({ item: await loadClassItem(created.id) }, 201);
    }
  }

  if (head === "classes" && segments.length === 2 && method === "PUT") {
    await requireApiSession(request, true);
    if (!isUuid(id)) throw new ApiError(400, "Data tidak valid.");
    const body = await readJson(request);
    const parsed = classSchema.safeParse({ classroom: body.classroom });
    if (!parsed.success) throw new ApiError(400, firstZodError(parsed.error));
    const teacherRaw = String(body.teacherId ?? "").trim();
    const teacherId = teacherRaw && teacherRaw !== "none" ? teacherRaw : null;
    if (teacherId) {
      if (!isUuid(teacherId)) throw new ApiError(400, "Wali kelas tidak valid.");
      const [teacher] = await db
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.id, teacherId), eq(users.role, "guru")))
        .limit(1);
      if (!teacher) throw new ApiError(400, "Wali kelas tidak ditemukan.");
    }
    const [existing] = await db
      .select({ id: classes.id })
      .from(classes)
      .where(eq(classes.classroom, parsed.data.classroom))
      .limit(1);
    if (existing && existing.id !== id) {
      throw new ApiError(409, "Kelas sudah ada.");
    }
    const updated = await db
      .update(classes)
      .set({ classroom: parsed.data.classroom, teacherId })
      .where(eq(classes.id, id))
      .returning({ id: classes.id });
    if (updated.length === 0) throw new ApiError(404, "Kelas tidak ditemukan.");
    return json({ item: await loadClassItem(id) });
  }

  if (head === "classes" && segments.length === 2 && method === "DELETE") {
    await requireApiSession(request, true);
    if (!isUuid(id)) throw new ApiError(400, "Data tidak valid.");
    const removed = await db
      .delete(classes)
      .where(eq(classes.id, id))
      .returning({ id: classes.id });
    if (removed.length === 0) throw new ApiError(404, "Kelas tidak ditemukan.");
    return json({ ok: true });
  }

  // ---------------- Students ----------------
  if (head === "students" && segments.length === 1) {
    if (method === "GET") {
      const session = await requireApiSession(request);
      const isAdmin = session.role === "admin";
      const taughtClasses = isAdmin
        ? []
        : await taughtClassroomIds(session.userId);
      const statsScope = isAdmin
        ? undefined
        : taughtClasses.length
          ? inArray(students.classroomId, taughtClasses)
          : sql`false`;
      const classScope = isAdmin
        ? undefined
        : taughtClasses.length
          ? inArray(classes.id, taughtClasses)
          : sql`false`;
      const { page, pageSize, offset } = pagingFrom(url);
      const conds = [];
      if (!isAdmin) conds.push(statsScope);
      const classroomId = url.searchParams.get("classroomId") ?? "";
      if (classroomId && isUuid(classroomId)) {
        conds.push(eq(students.classroomId, classroomId));
      }
      const q = (url.searchParams.get("q") ?? "").trim();
      if (q) {
        conds.push(
          or(ilike(students.name, `%${q}%`), ilike(students.nis, `%${q}%`)),
        );
      }
      const where = conds.length ? and(...conds) : undefined;
      const [rows, totalRows, statsRows, classCountRows] = await Promise.all([
        db
          .select({
            id: students.id,
            name: students.name,
            gender: students.gender,
            nis: students.nis,
            classroomId: students.classroomId,
            classroomName: classes.classroom,
            createdAt: students.createdAt,
            updatedAt: students.updatedAt,
          })
          .from(students)
          .leftJoin(classes, eq(students.classroomId, classes.id))
          .where(where)
          .orderBy(...classNaturalOrder(), asc(students.name), asc(students.nis))
          .limit(pageSize)
          .offset(offset),
        db.select({ value: count() }).from(students).where(where),
        db
          .select({
            total: count(),
            male: sql<number>`count(*) filter (where ${students.gender} = 'L')`.mapWith(
              Number,
            ),
            female: sql<number>`count(*) filter (where ${students.gender} = 'P')`.mapWith(
              Number,
            ),
          })
          .from(students)
          .where(statsScope),
        db.select({ value: count() }).from(classes).where(classScope),
      ]);
      const total = Number(totalRows[0]?.value ?? 0);
      return json({
        items: rows.map((row) => ({
          ...row,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        })),
        ...pagingMeta(total, page, pageSize),
        stats: {
          total: Number(statsRows[0]?.total ?? 0),
          male: Number(statsRows[0]?.male ?? 0),
          female: Number(statsRows[0]?.female ?? 0),
          classes: Number(classCountRows[0]?.value ?? 0),
        },
      });
    }
    if (method === "POST") {
      await requireApiSession(request, true);
      const body = await readJson(request);
      const parsed = studentSchema.safeParse({
        name: body.name,
        gender: body.gender,
        nis: body.nis,
        classroomId: body.classroomId,
      });
      if (!parsed.success) throw new ApiError(400, firstZodError(parsed.error));
      const { name, gender, nis, classroomId } = parsed.data;
      const [classroom] = await db
        .select({ id: classes.id })
        .from(classes)
        .where(eq(classes.id, classroomId))
        .limit(1);
      if (!classroom) throw new ApiError(400, "Kelas tidak ditemukan.");
      const [existing] = await db
        .select({ id: students.id })
        .from(students)
        .where(eq(students.nis, nis))
        .limit(1);
      if (existing) throw new ApiError(409, "NIS sudah terdaftar.");
      const [created] = await db
        .insert(students)
        .values({ name, gender, nis, classroomId })
        .returning({ id: students.id });
      return json({ item: await loadStudentItem(created.id) }, 201);
    }
  }

  if (head === "students" && segments.length === 2 && method === "PUT") {
    await requireApiSession(request, true);
    if (!isUuid(id)) throw new ApiError(400, "Data tidak valid.");
    const body = await readJson(request);
    const parsed = studentSchema.safeParse({
      name: body.name,
      gender: body.gender,
      nis: body.nis,
      classroomId: body.classroomId,
    });
    if (!parsed.success) throw new ApiError(400, firstZodError(parsed.error));
    const { name, gender, nis, classroomId } = parsed.data;
    const [classroom] = await db
      .select({ id: classes.id })
      .from(classes)
      .where(eq(classes.id, classroomId))
      .limit(1);
    if (!classroom) throw new ApiError(400, "Kelas tidak ditemukan.");
    const [existing] = await db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.nis, nis))
      .limit(1);
    if (existing && existing.id !== id) {
      throw new ApiError(409, "NIS sudah terdaftar.");
    }
    const updated = await db
      .update(students)
      .set({ name, gender, nis, classroomId, updatedAt: new Date() })
      .where(eq(students.id, id))
      .returning({ id: students.id });
    if (updated.length === 0) throw new ApiError(404, "Siswa tidak ditemukan.");
    return json({ item: await loadStudentItem(id) });
  }

  if (head === "students" && segments.length === 2 && method === "DELETE") {
    await requireApiSession(request, true);
    if (!isUuid(id)) throw new ApiError(400, "Data tidak valid.");
    const removed = await db
      .delete(students)
      .where(eq(students.id, id))
      .returning({ id: students.id });
    if (removed.length === 0) throw new ApiError(404, "Siswa tidak ditemukan.");
    return json({ ok: true });
  }

  // ---------------- Subjects ----------------
  if (head === "subjects" && segments.length === 1) {
    if (method === "GET") {
      await requireApiSession(request, true);
      const rows = await db
        .select({ id: subjects.id, mapel: subjects.mapel })
        .from(subjects)
        .orderBy(asc(subjects.mapel));
      return json({ items: rows });
    }
    if (method === "POST") {
      await requireApiSession(request, true);
      const body = await readJson(request);
      const parsed = subjectSchema.safeParse({ mapel: body.mapel });
      if (!parsed.success) throw new ApiError(400, firstZodError(parsed.error));
      const [existing] = await db
        .select({ id: subjects.id })
        .from(subjects)
        .where(eq(subjects.mapel, parsed.data.mapel))
        .limit(1);
      if (existing) throw new ApiError(409, "Mata pelajaran sudah ada.");
      const [created] = await db
        .insert(subjects)
        .values({ mapel: parsed.data.mapel })
        .returning({ id: subjects.id, mapel: subjects.mapel });
      return json({ item: created }, 201);
    }
  }

  if (head === "subjects" && segments.length === 2 && method === "PUT") {
    await requireApiSession(request, true);
    if (!isUuid(id)) throw new ApiError(400, "Data tidak valid.");
    const body = await readJson(request);
    const parsed = subjectSchema.safeParse({ mapel: body.mapel });
    if (!parsed.success) throw new ApiError(400, firstZodError(parsed.error));
    const [existing] = await db
      .select({ id: subjects.id })
      .from(subjects)
      .where(eq(subjects.mapel, parsed.data.mapel))
      .limit(1);
    if (existing && existing.id !== id) {
      throw new ApiError(409, "Mata pelajaran sudah ada.");
    }
    const [updated] = await db
      .update(subjects)
      .set({ mapel: parsed.data.mapel })
      .where(eq(subjects.id, id))
      .returning({ id: subjects.id, mapel: subjects.mapel });
    if (!updated) throw new ApiError(404, "Mata pelajaran tidak ditemukan.");
    return json({ item: updated });
  }

  if (head === "subjects" && segments.length === 2 && method === "DELETE") {
    await requireApiSession(request, true);
    if (!isUuid(id)) throw new ApiError(400, "Data tidak valid.");
    const removed = await db
      .delete(subjects)
      .where(eq(subjects.id, id))
      .returning({ id: subjects.id });
    if (removed.length === 0) {
      throw new ApiError(404, "Mata pelajaran tidak ditemukan.");
    }
    return json({ ok: true });
  }

  // ---------------- Grade Weights ----------------
  if (head === "grade-weights" && segments.length === 1) {
    if (method === "GET") {
      await requireApiSession(request, true);
      const subjectId = url.searchParams.get("subjectId") ?? "";
      const cond = subjectId && isUuid(subjectId)
        ? eq(gradeWeights.subjectId, subjectId)
        : undefined;
      const [rows, subjectRows] = await Promise.all([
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
          .where(cond)
          .orderBy(asc(subjects.mapel), asc(gradeWeights.createdAt), asc(gradeWeights.name)),
        db
          .select({ id: subjects.id, mapel: subjects.mapel })
          .from(subjects)
          .orderBy(asc(subjects.mapel)),
      ]);
      return json({ items: rows, subjects: subjectRows });
    }
    if (method === "POST") {
      await requireApiSession(request, true);
      const body = await readJson(request);
      const parsed = gradeWeightSchema.safeParse({
        subjectId: body.subjectId,
        name: body.name,
        weight: body.weight,
      });
      if (!parsed.success) throw new ApiError(400, firstZodError(parsed.error));
      const weight = Math.round(parsed.data.weight * 100) / 100;
      const subjectId = parsed.data.subjectId;
      const name = parsed.data.name;
      const [subject] = await db
        .select({ id: subjects.id })
        .from(subjects)
        .where(eq(subjects.id, subjectId))
        .limit(1);
      if (!subject) throw new ApiError(404, "Mapel tidak ditemukan.");
      const [duplicate] = await db
        .select({ id: gradeWeights.id })
        .from(gradeWeights)
        .where(
          and(
            eq(gradeWeights.subjectId, subjectId),
            sql`lower(${gradeWeights.name}) = lower(${name})`,
          ),
        )
        .limit(1);
      if (duplicate) {
        throw new ApiError(409, "Jenis penilaian sudah ada untuk mapel ini.");
      }
      const [sums] = await db
        .select({ total: sql<string>`coalesce(sum(${gradeWeights.weight}), 0)` })
        .from(gradeWeights)
        .where(eq(gradeWeights.subjectId, subjectId));
      const totalOthers = Number(sums?.total ?? 0);
      if (totalOthers + weight > 100 + 1e-6) {
        const remaining = Math.max(0, Math.round((100 - totalOthers) * 100) / 100);
        throw new ApiError(
          400,
          `Total bobot mapel ini tidak boleh melebihi 100%. Sisa bobot ${formatPercent(remaining)}.`,
        );
      }
      const [created] = await db
        .insert(gradeWeights)
        .values({ subjectId, name, weight })
        .returning({ id: gradeWeights.id });
      return json({ item: await loadWeightItem(created.id) }, 201);
    }
  }

  if (head === "grade-weights" && segments.length === 2 && method === "PUT") {
    await requireApiSession(request, true);
    if (!isUuid(id)) throw new ApiError(400, "Data tidak valid.");
    const body = await readJson(request);
    const parsed = gradeWeightSchema.safeParse({
      subjectId: body.subjectId,
      name: body.name,
      weight: body.weight,
    });
    if (!parsed.success) throw new ApiError(400, firstZodError(parsed.error));
    const weight = Math.round(parsed.data.weight * 100) / 100;
    const subjectId = parsed.data.subjectId;
    const name = parsed.data.name;
    const [subject] = await db
      .select({ id: subjects.id })
      .from(subjects)
      .where(eq(subjects.id, subjectId))
      .limit(1);
    if (!subject) throw new ApiError(404, "Mapel tidak ditemukan.");
    const [duplicate] = await db
      .select({ id: gradeWeights.id })
      .from(gradeWeights)
      .where(
        and(
          eq(gradeWeights.subjectId, subjectId),
          sql`lower(${gradeWeights.name}) = lower(${name})`,
        ),
      )
      .limit(1);
    if (duplicate && duplicate.id !== id) {
      throw new ApiError(409, "Jenis penilaian sudah ada untuk mapel ini.");
    }
    const [sums] = await db
      .select({ total: sql<string>`coalesce(sum(${gradeWeights.weight}), 0)` })
      .from(gradeWeights)
      .where(and(eq(gradeWeights.subjectId, subjectId), ne(gradeWeights.id, id)));
    const totalOthers = Number(sums?.total ?? 0);
    if (totalOthers + weight > 100 + 1e-6) {
      const remaining = Math.max(0, Math.round((100 - totalOthers) * 100) / 100);
      throw new ApiError(
        400,
        `Total bobot mapel ini tidak boleh melebihi 100%. Sisa bobot ${formatPercent(remaining)}.`,
      );
    }
    const updated = await db
      .update(gradeWeights)
      .set({ subjectId, name, weight, updatedAt: new Date() })
      .where(eq(gradeWeights.id, id))
      .returning({ id: gradeWeights.id });
    if (updated.length === 0) throw new ApiError(404, "Bobot nilai tidak ditemukan.");
    return json({ item: await loadWeightItem(id) });
  }

  if (head === "grade-weights" && segments.length === 2 && method === "DELETE") {
    await requireApiSession(request, true);
    if (!isUuid(id)) throw new ApiError(400, "Data tidak valid.");
    const removed = await db
      .delete(gradeWeights)
      .where(eq(gradeWeights.id, id))
      .returning({ id: gradeWeights.id });
    if (removed.length === 0) throw new ApiError(404, "Bobot nilai tidak ditemukan.");
    return json({ ok: true });
  }

  // ---------------- Teachers ----------------
  if (head === "teachers" && segments.length === 1) {
    if (method === "GET") {
      await requireApiSession(request, true);
      const { page, pageSize, offset } = pagingFrom(url);
      const q = (url.searchParams.get("q") ?? "").trim();
      const conds = [eq(users.role, "guru")];
      if (q) {
        conds.push(
          or(ilike(users.name, `%${q}%`), ilike(users.email, `%${q}%`)) as never,
        );
      }
      const where = and(...conds);
      const [rows, totalRows, statsRows, waliRows] = await Promise.all([
        db
          .select({
            id: users.id,
            name: users.name,
            email: users.email,
            isActive: users.isActive,
            createdAt: users.createdAt,
          })
          .from(users)
          .where(where)
          .orderBy(sql`lower(${users.name})`, asc(users.name))
          .limit(pageSize)
          .offset(offset),
        db.select({ value: count() }).from(users).where(where),
        db
          .select({
            active: sql<number>`count(*) filter (where ${users.isActive})`.mapWith(Number),
            inactive:
              sql<number>`count(*) filter (where not ${users.isActive})`.mapWith(Number),
            schoolEmail:
              sql<number>`count(*) filter (where ${users.email} like '%@sekolah.id')`.mapWith(
                Number,
              ),
          })
          .from(users)
          .where(eq(users.role, "guru")),
        db
          .select({ value: count() })
          .from(classes)
          .where(isNotNull(classes.teacherId)),
      ]);
      const total = Number(totalRows[0]?.value ?? 0);
      return json({
        items: rows.map((row) => ({
          ...row,
          createdAt: row.createdAt.toISOString(),
        })),
        ...pagingMeta(total, page, pageSize),
        stats: {
          active: Number(statsRows[0]?.active ?? 0),
          inactive: Number(statsRows[0]?.inactive ?? 0),
          schoolEmail: Number(statsRows[0]?.schoolEmail ?? 0),
          waliKelas: Number(waliRows[0]?.value ?? 0),
        },
      });
    }
    if (method === "POST") {
      await requireApiSession(request, true);
      const body = await readJson(request);
      const parsed = teacherSchema.safeParse({
        name: body.name,
        email: body.email,
        password: body.password,
      });
      if (!parsed.success) throw new ApiError(400, firstZodError(parsed.error));
      const email = parsed.data.email.toLowerCase();
      const [existing] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);
      if (existing) throw new ApiError(409, "Email sudah terdaftar.");
      const passwordHash = await bcrypt.hash(parsed.data.password, 10);
      const [created] = await db
        .insert(users)
        .values({
          name: parsed.data.name,
          email,
          passwordHash,
          role: "guru",
        })
        .returning({
          id: users.id,
          name: users.name,
          email: users.email,
          isActive: users.isActive,
          createdAt: users.createdAt,
        });
      return json(
        {
          item: {
            ...created,
            createdAt: created.createdAt.toISOString(),
          },
        },
        201,
      );
    }
  }

  if (
    head === "teachers" &&
    segments.length === 3 &&
    sub === "reset-password" &&
    method === "POST"
  ) {
    await requireApiSession(request, true);
    if (!isUuid(id)) throw new ApiError(400, "Data tidak valid.");
    const body = await readJson(request);
    const newPassword = String(body.newPassword ?? "");
    if (newPassword.length < 6) {
      throw new ApiError(400, "Password minimal 6 karakter.");
    }
    if (newPassword.length > 100) {
      throw new ApiError(400, "Password terlalu panjang.");
    }
    const [teacher] = await db
      .select({ id: users.id, role: users.role })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    if (!teacher || teacher.role !== "guru") {
      throw new ApiError(404, "Akun guru tidak ditemukan.");
    }
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await db
      .update(users)
      .set({ passwordHash })
      .where(eq(users.id, id));
    return json({ ok: true });
  }

  if (
    head === "teachers" &&
    segments.length === 3 &&
    sub === "toggle" &&
    method === "POST"
  ) {
    const session = await requireApiSession(request, true);
    if (!isUuid(id)) throw new ApiError(400, "Data tidak valid.");
    if (id === session.userId) {
      throw new ApiError(400, "Tidak dapat menonaktifkan akun sendiri.");
    }
    const [teacher] = await db
      .select({ id: users.id, role: users.role, isActive: users.isActive })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    if (!teacher || teacher.role !== "guru") {
      throw new ApiError(404, "Akun guru tidak ditemukan.");
    }
    const [updated] = await db
      .update(users)
      .set({ isActive: !teacher.isActive })
      .where(eq(users.id, id))
      .returning({ isActive: users.isActive });
    return json({ ok: true, isActive: updated.isActive });
  }

  return null;
}
