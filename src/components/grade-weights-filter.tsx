"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import type { SubjectOption } from "@/components/grade-weights-manager";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function GradeWeightsFilter({
  subjects,
  selectedSubjectId,
}: {
  subjects: SubjectOption[];
  selectedSubjectId: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-md border border-foreground/30 bg-card p-3">
      <div className="space-y-1">
        <Label htmlFor="filter-subject" className="text-xs">
          Mapel
        </Label>
        <Select
          name="subjectId"
          value={selectedSubjectId}
          disabled={pending}
          onValueChange={(value) => {
            startTransition(() => {
              router.push(`/grade-weights?subjectId=${value}`);
            });
          }}
        >
          <SelectTrigger id="filter-subject" className="w-[220px]">
            <SelectValue placeholder="Pilih mapel" />
          </SelectTrigger>
          <SelectContent>
            {subjects.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.mapel}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
