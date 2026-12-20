"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ScheduleOption } from "@/components/schedules-manager";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function ScheduleFilters({
  classes,
  teachers,
  selectedClassroomId,
  selectedTeacherId,
}: {
  classes: ScheduleOption[];
  teachers: ScheduleOption[];
  selectedClassroomId: string | null;
  selectedTeacherId: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function navigate(classroomId: string, teacherId: string) {
    const qs = new URLSearchParams();
    if (classroomId !== "all") qs.set("classroomId", classroomId);
    if (teacherId !== "all") qs.set("teacherId", teacherId);
    const query = qs.toString();
    startTransition(() => {
      router.push(query ? `/schedules?${query}` : "/schedules");
    });
  }

  const hasFilter = Boolean(selectedClassroomId || selectedTeacherId);

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-md border border-foreground/30 bg-card p-3">
      <div className="space-y-1">
        <Label htmlFor="filter-kelas" className="text-xs">
          Kelas
        </Label>
        <Select
          value={selectedClassroomId ?? "all"}
          disabled={pending}
          onValueChange={(value) =>
            navigate(value, selectedTeacherId ?? "all")
          }
        >
          <SelectTrigger id="filter-kelas" className="w-[180px]">
            <SelectValue placeholder="Semua kelas" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua kelas</SelectItem>
            {classes.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <Label htmlFor="filter-guru" className="text-xs">
          Guru
        </Label>
        <Select
          value={selectedTeacherId ?? "all"}
          disabled={pending}
          onValueChange={(value) =>
            navigate(selectedClassroomId ?? "all", value)
          }
        >
          <SelectTrigger id="filter-guru" className="w-[220px]">
            <SelectValue placeholder="Semua guru" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua guru</SelectItem>
            {teachers.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {hasFilter && (
        <Button asChild variant="ghost">
          <Link href="/schedules">Reset</Link>
        </Button>
      )}
      {pending && (
        <span className="pb-2 text-xs text-muted-foreground">
          Memuat jadwal...
        </span>
      )}
    </div>
  );
}
