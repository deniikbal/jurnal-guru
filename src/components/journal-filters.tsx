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

export type JournalClassOption = { id: string; label: string };

export function JournalFilters({
  classes,
  selectedClassroomId,
  from,
  to,
  defaultFrom,
  defaultTo,
}: {
  classes: JournalClassOption[];
  selectedClassroomId: string | null;
  from: string;
  to: string;
  defaultFrom: string;
  defaultTo: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function navigate(next: {
    from?: string;
    to?: string;
    classroomId?: string | null;
  }) {
    const nextFrom = next.from !== undefined ? next.from : from;
    const nextTo = next.to !== undefined ? next.to : to;
    const nextClass =
      next.classroomId !== undefined ? next.classroomId : selectedClassroomId;
    const qs = new URLSearchParams();
    if (nextFrom) qs.set("from", nextFrom);
    if (nextTo) qs.set("to", nextTo);
    if (nextClass) qs.set("classroomId", nextClass);
    const query = qs.toString();
    startTransition(() => {
      router.push(query ? `/journals?${query}` : "/journals");
    });
  }

  const canReset =
    Boolean(selectedClassroomId) ||
    from !== defaultFrom ||
    to !== defaultTo;

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-md border border-foreground/30 bg-card p-3">
      {classes.length > 0 && (
        <div className="space-y-1">
          <Label htmlFor="journal-filter-class" className="text-xs">
            Kelas
          </Label>
          <Select
            value={selectedClassroomId ?? "all"}
            disabled={pending}
            onValueChange={(value) =>
              navigate({ classroomId: value === "all" ? null : value })
            }
          >
            <SelectTrigger id="journal-filter-class" className="w-[160px]">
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
      <div className="space-y-1">
        <Label htmlFor="journal-filter-from" className="text-xs">
          Dari tanggal
        </Label>
        <Input
          id="journal-filter-from"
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
        <Label htmlFor="journal-filter-to" className="text-xs">
          Sampai tanggal
        </Label>
        <Input
          id="journal-filter-to"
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
          <Link href="/journals">Reset</Link>
        </Button>
      )}
      {pending && (
        <span className="pb-2 text-xs text-muted-foreground">Memuat...</span>
      )}
    </div>
  );
}
