"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type ClassOption = { id: string; label: string };

const MONTH_OPTIONS = [
  { value: "01", label: "Januari" },
  { value: "02", label: "Februari" },
  { value: "03", label: "Maret" },
  { value: "04", label: "April" },
  { value: "05", label: "Mei" },
  { value: "06", label: "Juni" },
  { value: "07", label: "Juli" },
  { value: "08", label: "Agustus" },
  { value: "09", label: "September" },
  { value: "10", label: "Oktober" },
  { value: "11", label: "November" },
  { value: "12", label: "Desember" },
];

export function AttendanceFilters({
  classes,
  selectedClassroomId,
  month,
  years,
  canReset,
}: {
  classes: ClassOption[];
  selectedClassroomId: string | null;
  month: string;
  years: string[];
  canReset: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [yearValue, monthValue] = month.split("-");
  const yearOptions = years.includes(yearValue) ? years : [yearValue, ...years];

  function pushQuery(qs: URLSearchParams) {
    const query = qs.toString();
    startTransition(() => {
      router.push(query ? `/attendance?${query}` : "/attendance");
    });
  }

  function navigateMonth(nextYear: string, nextMonth: string) {
    const qs = new URLSearchParams();
    qs.set("month", `${nextYear}-${nextMonth}`);
    if (selectedClassroomId) qs.set("classroomId", selectedClassroomId);
    pushQuery(qs);
  }

  function navigateClass(nextClass: string | null) {
    const qs = new URLSearchParams();
    qs.set("month", month);
    if (nextClass) qs.set("classroomId", nextClass);
    pushQuery(qs);
  }

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-md border border-foreground/30 bg-card p-3">
      <div className="space-y-1">
        <Label htmlFor="filter-month" className="text-xs">
          Bulan
        </Label>
        <Select
          value={monthValue}
          disabled={pending}
          onValueChange={(value) => navigateMonth(yearValue, value)}
        >
          <SelectTrigger id="filter-month" className="w-[140px]">
            <SelectValue placeholder="Bulan" />
          </SelectTrigger>
          <SelectContent>
            {MONTH_OPTIONS.map((m) => (
              <SelectItem key={m.value} value={m.value}>
                {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="filter-year" className="text-xs">
          Tahun
        </Label>
        <Select
          value={yearValue}
          disabled={pending}
          onValueChange={(value) => navigateMonth(value, monthValue)}
        >
          <SelectTrigger id="filter-year" className="w-[100px]">
            <SelectValue placeholder="Tahun" />
          </SelectTrigger>
          <SelectContent>
            {yearOptions.map((y) => (
              <SelectItem key={y} value={y}>
                {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {classes.length > 0 && (
        <div className="space-y-1">
          <Label htmlFor="filter-class" className="text-xs">
            Kelas
          </Label>
          <Select
            value={selectedClassroomId ?? "all"}
            disabled={pending}
            onValueChange={(value) =>
              navigateClass(value === "all" ? null : value)
            }
          >
            <SelectTrigger id="filter-class" className="w-[160px]">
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
      {canReset && (
        <Button asChild variant="ghost">
          <Link href="/attendance">Reset</Link>
        </Button>
      )}
      {pending && (
        <span className="pb-2 text-xs text-muted-foreground">
          Memuat...
        </span>
      )}
    </div>
  );
}
