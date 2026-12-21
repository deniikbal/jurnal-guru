"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type AssessmentFilterOption = { id: string; label: string };

export function AssessmentFilters({
  classes,
  subjects,
  selectedClassroomId,
  selectedMapelId,
  from,
  to,
  defaultFrom,
  defaultTo,
  tab,
}: {
  classes: AssessmentFilterOption[];
  subjects: AssessmentFilterOption[];
  selectedClassroomId: string | null;
  selectedMapelId: string | null;
  from: string;
  to: string;
  defaultFrom: string;
  defaultTo: string;
  tab?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function navigate(next: {
    from?: string;
    to?: string;
    classroomId?: string | null;
    mapelId?: string | null;
  }) {
    const nextFrom = next.from !== undefined ? next.from : from;
    const nextTo = next.to !== undefined ? next.to : to;
    const nextClass =
      next.classroomId !== undefined ? next.classroomId : selectedClassroomId;
    const nextMapel =
      next.mapelId !== undefined ? next.mapelId : selectedMapelId;
    const qs = new URLSearchParams();
    if (nextFrom) qs.set("from", nextFrom);
    if (nextTo) qs.set("to", nextTo);
    if (nextClass) qs.set("classroomId", nextClass);
    if (nextMapel) qs.set("mapelId", nextMapel);
    if (tab === "rekap") qs.set("tab", "rekap");
    if (tab === "penilaian") qs.set("tab", "penilaian");
    const query = qs.toString();
    startTransition(() => {
      router.push(query ? `/assessments?${query}` : "/assessments");
    });
  }

  const catalogTab = tab === "penilaian";
  const canReset = catalogTab
    ? Boolean(selectedMapelId)
    : Boolean(selectedClassroomId) ||
      Boolean(selectedMapelId) ||
      from !== defaultFrom ||
      to !== defaultTo;

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-md border border-foreground/30 bg-card p-3">
      {!catalogTab && classes.length > 0 && (
        <div className="space-y-1">
          <Label htmlFor="assessment-filter-class" className="text-xs">
            Kelas
          </Label>
          <Select
            value={selectedClassroomId ?? "all"}
            disabled={pending}
            onValueChange={(value) =>
              navigate({ classroomId: value === "all" ? null : value })
            }
          >
            <SelectTrigger
              id="assessment-filter-class"
              className="w-[160px]"
            >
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
      )}
      {subjects.length > 0 && (
        <div className="space-y-1">
          <Label htmlFor="assessment-filter-mapel" className="text-xs">
            Mata Pelajaran
          </Label>
          <Select
            value={selectedMapelId ?? "all"}
            disabled={pending}
            onValueChange={(value) =>
              navigate({ mapelId: value === "all" ? null : value })
            }
          >
            <SelectTrigger
              id="assessment-filter-mapel"
              className="w-[170px]"
            >
              <SelectValue placeholder="Semua mapel" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua mapel</SelectItem>
              {subjects.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {!catalogTab && (
        <>
          <div className="space-y-1">
            <Label htmlFor="assessment-filter-from" className="text-xs">
              Dari tanggal
            </Label>
            <Input
              id="assessment-filter-from"
              type="date"
              defaultValue={from}
              className="w-[150px]"
              onChange={(event) => {
                const value = event.target.value;
                if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
                  navigate({ from: value });
                }
              }}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="assessment-filter-to" className="text-xs">
              Sampai tanggal
            </Label>
            <Input
              id="assessment-filter-to"
              type="date"
              defaultValue={to}
              className="w-[150px]"
              onChange={(event) => {
                const value = event.target.value;
                if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
                  navigate({ to: value });
                }
              }}
            />
          </div>
        </>
      )}
      {canReset && (
        <Button asChild variant="ghost">
          <Link
            href={
              tab === "rekap"
                ? "/assessments?tab=rekap"
                : tab === "penilaian"
                  ? "/assessments?tab=penilaian"
                  : "/assessments"
            }
          >
            Reset
          </Link>
        </Button>
      )}
      {pending && (
        <span className="pb-2 text-xs text-muted-foreground">Memuat...</span>
      )}
    </div>
  );
}
