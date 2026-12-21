import { and, asc, avg, count, desc, eq, gte, lte } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  assessmentNames,
  assessments,
  attendances,
  classes,
  gradeWeights,
  journals,
  schedules,
  students,
  subjects,
  users,
} from "@/lib/db/schema";
import { classNaturalOrder } from "@/lib/class-order";
import { isValidDate, json, requireApiSession } from "./core";
import { monthStartISO, todayISO } from "@/lib/format";

export async function handleReportRoutes(
  method: string,
  segments: string[],
  request: Request,
  url: URL,
): Promise<Response | null> {
  if (segments.length !== 1 || segments[0] !== "reports" || method !== "GET") {
    return null;
  }
  await requireApiSession(request, true);
  const today = todayISO();
  const fromRaw = url.searchParams.get("from");
  const toRaw = url.searchParams.get("to");
  const from = isValidDate(fromRaw) ? fromRaw : monthStartISO(today);
  const to = isValidDate(toRaw) ? toRaw : today;

  const classRows = await db
    .select({ id: classes.id, classroom: classes.classroom })
    .from(classes)
    .orderBy(...classNaturalOrder());
  const requestedClass = url.searchParams.get("classroomId") ?? "";
  const selectedClass =
    classRows.find((c) => c.id === requestedClass) ?? classRows[0] ?? null;
  if (!selectedClass) {
    return json({
      classes: [],
      selectedClassId: "",
      from,
      to,
      summary: {
        attendancePercent: null,
        totalAttendance: 0,
        totalHadir: 0,
        journalCount: 0,
        journalsWithAssessment: 0,
        assessmentCount: 0,
        jenisPenilaian: 0,
        averageScore: null,
        scoreCount: 0,
        studentCount: 0,
      },
      attendance: [],
      journals: [],
      rekap: { columns: [], rows: [] },
    });
  }
  const classId = selectedClass.id;

  const classConds = [
    eq(schedules.classroomId, classId),
    gte(attendances.date, from),
    lte(attendances.date, to),
  ];
  const journalConds = [
    eq(schedules.classroomId, classId),
    gte(journals.date, from),
    lte(journals.date, to),
  ];
  const scoreConds = [
    eq(journals.hasAssessment, true),
    eq(schedules.classroomId, classId),
    gte(journals.date, from),
    lte(journals.date, to),
  ];

  const [studentRows, attendanceRows, journalRowsRaw, scoreRows] =
    await Promise.all([
      db
        .select({ id: students.id, name: students.name, nis: students.nis })
        .from(students)
        .where(eq(students.classroomId, classId))
        .orderBy(asc(students.name)),
      db
        .select({
          studentId: attendances.studentId,
          status: attendances.status,
          jumlah: count(),
        })
        .from(attendances)
        .innerJoin(schedules, eq(attendances.scheduleId, schedules.id))
        .where(and(...classConds))
        .groupBy(attendances.studentId, attendances.status),
      db
        .select({
          id: journals.id,
          date: journals.date,
          hari: schedules.hari,
          jamKe: schedules.jamKe,
          jamMulai: schedules.jamMulai,
          jamSelesai: schedules.jamSelesai,
          mapel: subjects.mapel,
          teacherName: users.name,
          materi: journals.materi,
          hasAssessment: journals.hasAssessment,
          assessmentName: assessmentNames.name,
          weightName: gradeWeights.name,
          weight: gradeWeights.weight,
          jumlah: count(assessments.id),
          rata: avg(assessments.score),
        })
        .from(journals)
        .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
        .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
        .leftJoin(users, eq(journals.teacherId, users.id))
        .leftJoin(gradeWeights, eq(journals.gradeWeightId, gradeWeights.id))
        .leftJoin(assessmentNames, eq(journals.assessmentNameId, assessmentNames.id))
        .leftJoin(assessments, eq(assessments.journalId, journals.id))
        .where(and(...journalConds))
        .groupBy(
          journals.id,
          schedules.id,
          subjects.id,
          users.name,
          assessmentNames.id,
          assessmentNames.name,
          gradeWeights.id,
          gradeWeights.name,
          gradeWeights.weight,
        )
        .orderBy(desc(journals.date), asc(schedules.jamKe)),
      db
        .select({
          journalId: journals.id,
          date: journals.date,
          hari: schedules.hari,
          jamKe: schedules.jamKe,
          mapel: subjects.mapel,
          assessmentName: assessmentNames.name,
          weightName: gradeWeights.name,
          weight: gradeWeights.weight,
          studentId: students.id,
          score: assessments.score,
        })
        .from(assessments)
        .innerJoin(journals, eq(assessments.journalId, journals.id))
        .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
        .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
        .innerJoin(gradeWeights, eq(journals.gradeWeightId, gradeWeights.id))
        .leftJoin(assessmentNames, eq(journals.assessmentNameId, assessmentNames.id))
        .innerJoin(students, eq(assessments.studentId, students.id))
        .where(and(...scoreConds))
        .orderBy(asc(journals.date), asc(schedules.jamKe), asc(students.name)),
    ]);

  const attendanceByStudent = new Map<
    string,
    { Hadir: number; Sakit: number; Izin: number; Alpa: number }
  >();
  for (const row of attendanceRows) {
    const current = attendanceByStudent.get(row.studentId) ?? {
      Hadir: 0,
      Sakit: 0,
      Izin: 0,
      Alpa: 0,
    };
    current[row.status] = Number(row.jumlah);
    attendanceByStudent.set(row.studentId, current);
  }
  const totalAttendance = attendanceRows.reduce(
    (acc, r) => acc + Number(r.jumlah),
    0,
  );
  const totalHadir = attendanceRows
    .filter((r) => r.status === "Hadir")
    .reduce((acc, r) => acc + Number(r.jumlah), 0);
  const attendancePercent =
    totalAttendance > 0 ? (totalHadir / totalAttendance) * 100 : null;

  const journalRows = journalRowsRaw.map((row) => ({
    id: row.id,
    date: row.date,
    hari: row.hari,
    jamKe: row.jamKe,
    jamMulai: row.jamMulai.slice(0, 5),
    jamSelesai: row.jamSelesai.slice(0, 5),
    mapel: row.mapel,
    teacherName: row.teacherName,
    materi: row.materi,
    hasAssessment: row.hasAssessment,
    assessmentName: row.assessmentName ?? null,
    weightName: row.weightName,
    weight: row.weight,
    jumlah: Number(row.jumlah),
    rata: row.rata ? Number(row.rata) : null,
  }));

  const instancesById = new Map<
    string,
    {
      journalId: string;
      date: string;
      hari: string;
      jamKe: number;
      mapel: string;
      assessmentName: string | null;
      weightName: string;
      weight: number;
    }
  >();
  for (const row of scoreRows) {
    if (!instancesById.has(row.journalId)) {
      instancesById.set(row.journalId, {
        journalId: row.journalId,
        date: row.date,
        hari: row.hari,
        jamKe: row.jamKe,
        mapel: row.mapel,
        assessmentName: row.assessmentName,
        weightName: row.weightName,
        weight: row.weight,
      });
    }
  }
  const groupMap = new Map<
    string,
    {
      name: string;
      weight: number;
      instances: {
        journalId: string;
        date: string;
        hari: string;
        jamKe: number;
        mapel: string;
        assessmentName: string | null;
        weightName: string;
        weight: number;
        label: string;
      }[];
    }
  >();
  const sortedInstances = [...instancesById.values()].sort(
    (a, b) =>
      a.weightName.localeCompare(b.weightName) ||
      a.date.localeCompare(b.date) ||
      a.jamKe - b.jamKe ||
      a.mapel.localeCompare(b.mapel),
  );
  for (const inst of sortedInstances) {
    let group = groupMap.get(inst.weightName);
    if (!group) {
      group = { name: inst.weightName, weight: inst.weight, instances: [] };
      groupMap.set(inst.weightName, group);
    }
    const fallbackNumber = group.instances.filter(
      (item) => !item.assessmentName,
    ).length;
    group.instances.push({
      ...inst,
      label:
        inst.assessmentName ?? `${inst.weightName} ${fallbackNumber + 1}`,
    });
  }
  const recapGroups = [...groupMap.values()].sort(
    (a, b) => b.weight - a.weight || a.name.localeCompare(b.name),
  );
  const totalAssessments = recapGroups.reduce(
    (acc, g) => acc + g.instances.length,
    0,
  );
  const scoreMap = new Map<string, number>();
  for (const row of scoreRows) {
    if (row.score != null) {
      scoreMap.set(`${row.journalId}|${row.studentId}`, Number(row.score));
    }
  }
  const scoreValues = scoreRows
    .map((r) => r.score)
    .filter((v): v is number => v != null)
    .map(Number);
  const averageScore =
    scoreValues.length > 0
      ? scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length
      : null;

  const columns = recapGroups.flatMap((group) =>
    group.instances.map((inst) => ({
      journalId: inst.journalId,
      label: inst.label,
      group: group.name,
      weight: inst.weight,
      date: inst.date,
      mapel: inst.mapel,
      assessmentName: inst.assessmentName,
      weightName: inst.weightName,
    })),
  );

  return json({
    classes: classRows,
    selectedClassId: classId,
    from,
    to,
    summary: {
      attendancePercent,
      totalAttendance,
      totalHadir,
      journalCount: journalRows.length,
      journalsWithAssessment: journalRows.filter((j) => j.hasAssessment).length,
      assessmentCount: totalAssessments,
      jenisPenilaian: recapGroups.length,
      averageScore,
      scoreCount: scoreValues.length,
      studentCount: studentRows.length,
    },
    attendance: studentRows.map((student) => {
      const stat = attendanceByStudent.get(student.id) ?? {
        Hadir: 0,
        Sakit: 0,
        Izin: 0,
        Alpa: 0,
      };
      const total = stat.Hadir + stat.Sakit + stat.Izin + stat.Alpa;
      return {
        studentId: student.id,
        name: student.name,
        hadir: stat.Hadir,
        sakit: stat.Sakit,
        izin: stat.Izin,
        alpa: stat.Alpa,
        total,
        percent: total > 0 ? (stat.Hadir / total) * 100 : null,
      };
    }),
    journals: journalRows,
    rekap: {
      columns,
      rows: studentRows.map((student) => {
        const scores = columns.map(
          (col) => scoreMap.get(`${col.journalId}|${student.id}`) ?? null,
        );
        const filled = scores.filter((v): v is number => v != null);
        return {
          studentId: student.id,
          name: student.name,
          scores,
          average:
            filled.length > 0
              ? filled.reduce((a, b) => a + b, 0) / filled.length
              : null,
        };
      }),
    },
  });
}
