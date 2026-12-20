import { Pencil } from "lucide-react";
import type { ActivityRow } from "@/lib/queries";
import { formatDateID, formatTime } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ActivityFormDialog } from "@/components/activity-form";
import { DeleteActivityButton } from "@/components/delete-activity-button";

export function ActivitiesTable({
  rows,
  showTeacher = false,
  allowActions = true,
}: {
  rows: ActivityRow[];
  showTeacher?: boolean;
  allowActions?: boolean;
}) {
  if (rows.length === 0) {
    return (
      <div className="rounded-md border border-foreground/30 bg-card p-8 text-center">
        <p className="font-medium">Belum ada kegiatan</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Klik &ldquo;Catat Kegiatan&rdquo; untuk menambahkan data.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto max-h-[70vh] overflow-y-auto rounded-md border border-foreground/30 bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Tanggal</TableHead>
            <TableHead>Jam</TableHead>
            {showTeacher && <TableHead>Guru</TableHead>}
            <TableHead>Mata Pelajaran</TableHead>
            <TableHead>Kelas</TableHead>
            <TableHead>Catatan</TableHead>
            {allowActions && <TableHead className="text-right">Aksi</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell className="whitespace-nowrap">
                {formatDateID(row.date)}
              </TableCell>
              <TableCell className="whitespace-nowrap">
                {formatTime(row.time)}
              </TableCell>
              {showTeacher && <TableCell>{row.teacherName}</TableCell>}
              <TableCell>
                <Badge variant="secondary">{row.subject}</Badge>
              </TableCell>
              <TableCell>{row.className}</TableCell>
              <TableCell
                className="max-w-[240px] truncate text-muted-foreground"
                title={row.notes ?? ""}
              >
                {row.notes || "-"}
              </TableCell>
              {allowActions && (
                <TableCell className="whitespace-nowrap text-right">
                  <ActivityFormDialog
                    activity={row}
                    trigger={
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label="Edit kegiatan"
                      >
                        <Pencil className="size-4" />
                      </Button>
                    }
                  />
                  <DeleteActivityButton id={row.id} />
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
