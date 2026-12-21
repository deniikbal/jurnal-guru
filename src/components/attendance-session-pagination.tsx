"use client";

import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

function getPageNumbers(
  currentPage: number,
  totalPages: number,
): (number | "ellipsis")[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  const pages: (number | "ellipsis")[] = [1];
  if (currentPage > 3) pages.push("ellipsis");
  for (
    let p = Math.max(2, currentPage - 1);
    p <= Math.min(totalPages - 1, currentPage + 1);
    p += 1
  ) {
    pages.push(p);
  }
  if (currentPage < totalPages - 2) pages.push("ellipsis");
  pages.push(totalPages);
  return pages;
}

export function AttendanceSessionPagination({
  page,
  totalPages,
  pageSize,
  totalItems,
  query,
}: {
  page: number;
  totalPages: number;
  pageSize: number;
  totalItems: number;
  query: string;
}) {
  const router = useRouter();
  const firstItem = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastItem = Math.min(page * pageSize, totalItems);

  function goToPage(
    event: React.MouseEvent<HTMLAnchorElement>,
    targetPage: number,
  ) {
    event.preventDefault();
    if (targetPage < 1 || targetPage > totalPages || targetPage === page) {
      return;
    }
    const qs = new URLSearchParams(query);
    if (targetPage > 1) qs.set("page", String(targetPage));
    else qs.delete("page");
    const q = qs.toString();
    router.push(q ? `/attendance?${q}` : "/attendance");
  }

  function hrefFor(targetPage: number) {
    const qs = new URLSearchParams(query);
    if (targetPage > 1) qs.set("page", String(targetPage));
    else qs.delete("page");
    const q = qs.toString();
    return q ? `/attendance?${q}` : "/attendance";
  }

  return (
    <div className="flex flex-col gap-3 border-t border-foreground/25 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-muted-foreground">
        Menampilkan{" "}
        <span className="font-medium text-foreground">
          {firstItem}–{lastItem}
        </span>{" "}
        dari{" "}
        <span className="font-medium text-foreground">{totalItems}</span> sesi
      </p>
      <Pagination className="mx-0 w-auto justify-start sm:justify-end">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              href={page > 1 ? hrefFor(page - 1) : "#"}
              text="Sebelumnya"
              aria-label="Halaman sebelumnya"
              aria-disabled={page <= 1}
              tabIndex={page <= 1 ? -1 : 0}
              className={cn(
                "min-w-11",
                page <= 1 && "pointer-events-none opacity-50",
              )}
              onClick={(event) => goToPage(event, page - 1)}
            />
          </PaginationItem>
          {getPageNumbers(page, totalPages).map((item, index) =>
            item === "ellipsis" ? (
              <PaginationItem key={`ellipsis-${index}`}>
                <PaginationEllipsis />
              </PaginationItem>
            ) : (
              <PaginationItem key={item}>
                <PaginationLink
                  href={hrefFor(item)}
                  isActive={item === page}
                  aria-label={`Halaman ${item}`}
                  onClick={(event) => goToPage(event, item)}
                >
                  {item}
                </PaginationLink>
              </PaginationItem>
            ),
          )}
          <PaginationItem>
            <PaginationNext
              href={page < totalPages ? hrefFor(page + 1) : "#"}
              text="Berikutnya"
              aria-label="Halaman berikutnya"
              aria-disabled={page >= totalPages}
              tabIndex={page >= totalPages ? -1 : 0}
              className={cn(
                "min-w-11",
                page >= totalPages && "pointer-events-none opacity-50",
              )}
              onClick={(event) => goToPage(event, page + 1)}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
}
