"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type MonthlyTeacherOption = { id: string; label: string };

export function MonthlyReportFilters({
  month,
  teacherId,
  teachers,
  showTeacher,
}: {
  month: string;
  teacherId: string;
  teachers: MonthlyTeacherOption[];
  showTeacher: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function navigate(next: { month?: string; teacherId?: string }) {
    const nextMonth = next.month ?? month;
    const nextTeacher = next.teacherId ?? teacherId;
    const qs = new URLSearchParams();
    if (nextMonth) qs.set("month", nextMonth);
    if (showTeacher && nextTeacher) qs.set("teacherId", nextTeacher);
    startTransition(() => {
      router.push(`/monthly-report?${qs.toString()}`);
    });
  }

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-md border border-foreground/30 bg-card p-3">
      <div className="space-y-1">
        <Label htmlFor="monthly-month" className="text-xs">
          Bulan
        </Label>
        <Input
          id="monthly-month"
          type="month"
          value={month}
          disabled={pending}
          onChange={(event) => {
            const value = event.target.value;
            if (/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
              navigate({ month: value });
            }
          }}
          className="w-[170px]"
        />
      </div>
      {showTeacher ? (
        <div className="space-y-1">
          <Label htmlFor="monthly-teacher" className="text-xs">
            Guru
          </Label>
          <Select
            value={teacherId}
            disabled={pending}
            onValueChange={(value) => navigate({ teacherId: value })}
          >
            <SelectTrigger id="monthly-teacher" className="w-[240px]">
              <SelectValue placeholder="Pilih guru" />
            </SelectTrigger>
            <SelectContent>
              {teachers.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}
    </div>
  );
}
