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

export type ReportClassOption = { id: string; label: string };

export function ReportFilters({
  classes,
  selectedClassroomId,
  from,
  to,
  defaultFrom,
  defaultTo,
}: {
  classes: ReportClassOption[];
  selectedClassroomId: string;
  from: string;
  to: string;
  defaultFrom: string;
  defaultTo: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function navigate(next: { from?: string; to?: string; classroomId?: string }) {
    const nextFrom = next.from !== undefined ? next.from : from;
    const nextTo = next.to !== undefined ? next.to : to;
    const nextClass =
      next.classroomId !== undefined ? next.classroomId : selectedClassroomId;
    const qs = new URLSearchParams();
    if (nextClass) qs.set("classroomId", nextClass);
    if (nextFrom) qs.set("from", nextFrom);
    if (nextTo) qs.set("to", nextTo);
    startTransition(() => {
      router.push(`/reports?${qs.toString()}`);
    });
  }

  const canReset =
    from !== defaultFrom ||
    to !== defaultTo ||
    (classes.length > 0 && selectedClassroomId !== classes[0].id);

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-md border border-foreground/30 bg-card p-3">
      <div className="space-y-1">
        <Label htmlFor="report-class" className="text-xs">
          Kelas
        </Label>
        <Select
          value={selectedClassroomId}
          disabled={pending}
          onValueChange={(value) => navigate({ classroomId: value })}
        >
          <SelectTrigger id="report-class" className="w-[180px]">
            <SelectValue placeholder="Pilih kelas" />
          </SelectTrigger>
          <SelectContent>
            {classes.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="report-from" className="text-xs">
          Dari tanggal
        </Label>
        <Input
          id="report-from"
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
        <Label htmlFor="report-to" className="text-xs">
          Sampai tanggal
        </Label>
        <Input
          id="report-to"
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
      {canReset && (
        <Button asChild variant="ghost">
          <Link href="/reports">Reset</Link>
        </Button>
      )}
      {pending && (
        <span className="pb-2 text-xs text-muted-foreground">Memuat...</span>
      )}
    </div>
  );
}
