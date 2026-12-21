import type { Metadata } from "next";
import { asc, count, eq, isNotNull, sql } from "drizzle-orm";
import { CircleCheck, Mail, School, UserX, Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { classes, users } from "@/lib/db/schema";
import { TeachersManager } from "@/components/teachers-manager";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Guru",
};

const PAGE_SIZE = 10;

export default async function TeachersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requireAdmin();
  const sp = await searchParams;

  const [[summaryRow], waliRows] = await Promise.all([
    db
      .select({
        total: count(),
        active: sql<number>`count(*) filter (where ${users.isActive})`.mapWith(
          Number,
        ),
        inactive:
          sql<number>`count(*) filter (where not ${users.isActive})`.mapWith(
            Number,
          ),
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

  const totalItems = Number(summaryRow?.total ?? 0);
  const activeCount = Number(summaryRow?.active ?? 0);
  const inactiveCount = Number(summaryRow?.inactive ?? 0);
  const schoolEmailCount = Number(summaryRow?.schoolEmail ?? 0);
  const waliCount = Number(waliRows[0]?.value ?? 0);
  const pct = (value: number) =>
    totalItems > 0
      ? `${((value / totalItems) * 100).toFixed(1)}% dari total`
      : "Belum ada guru";

  const stats = [
    {
      label: "Total guru",
      value: String(totalItems),
      hint: "Akun guru terdaftar",
      icon: Users,
    },
    {
      label: "Guru aktif",
      value: String(activeCount),
      hint: pct(activeCount),
      icon: CircleCheck,
    },
    {
      label: "Nonaktif",
      value: String(inactiveCount),
      hint: pct(inactiveCount),
      icon: UserX,
    },
    {
      label: "Email sekolah",
      value: String(schoolEmailCount),
      hint: "Domain @sekolah.id",
      icon: Mail,
    },
    {
      label: "Wali kelas",
      value: String(waliCount),
      hint: "Kelas dengan wali",
      icon: School,
    },
  ];

  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const parsedPage = Number.parseInt(String(sp.page ?? ""), 10);
  const page =
    Number.isFinite(parsedPage) && parsedPage >= 1
      ? Math.min(parsedPage, totalPages)
      : 1;

  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      isActive: users.isActive,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.role, "guru"))
    .orderBy(sql`lower(${users.name})`, asc(users.name))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Guru</h1>
        <p className="text-xs text-muted-foreground">
          Kelola data dan akun guru.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Card
              key={stat.label}
              className={index === 4 ? "col-span-2 sm:col-span-1" : undefined}
            >
              <CardContent className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    {stat.label}
                  </p>
                  <p className="text-2xl leading-none font-semibold tabular-nums">
                    {stat.value}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {stat.hint}
                  </p>
                </div>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-table-header text-table-header-foreground">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>
          );
        })}
      </div>
      <TeachersManager
        teachers={rows.map((row) => ({
          id: row.id,
          name: row.name,
          email: row.email,
          isActive: row.isActive,
          createdAt: row.createdAt.toISOString(),
        }))}
        totalItems={totalItems}
        page={page}
        totalPages={totalPages}
        pageSize={PAGE_SIZE}
      />
    </div>
  );
}
