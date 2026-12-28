"use client";

export type TrendPoint = {
  label: string;
  total: number;
  assessed: number;
};

function LegendDot({ className }: { className: string }) {
  return <span className={`inline-block size-2.5 rounded-[2px] ${className}`} />;
}

export function TrendChart({
  data,
  ariaLabel,
}: {
  data: TrendPoint[];
  ariaLabel: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.total));

  return (
    <div className="space-y-2">
      <div
        className="flex h-40 items-end gap-1.5 sm:gap-3"
        role="img"
        aria-label={ariaLabel}
      >
        {data.map((point) => {
          const totalHeight = (point.total / max) * 100;
          const assessedHeight =
            point.total > 0 ? (point.assessed / max) * 100 : 0;
          return (
            <div
              key={point.label}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
              title={`${point.label} · ${point.total} jurnal (${point.assessed} dengan penilaian)`}
            >
              <span className="text-[10px] leading-none font-medium tabular-nums text-muted-foreground">
                {point.total}
              </span>
              <div className="flex h-full w-full max-w-9 flex-col justify-end sm:max-w-12">
                {point.total > 0 ? (
                  <>
                    <div
                      className="w-full rounded-t-[2px] bg-table-header/40"
                      style={{ height: `${totalHeight - assessedHeight}%` }}
                    />
                    <div
                      className="w-full bg-table-header"
                      style={{ height: `${assessedHeight}%` }}
                    />
                  </>
                ) : (
                  <div className="h-[2px] w-full rounded-[1px] bg-border" />
                )}
              </div>
              <span className="w-full truncate text-center text-[10px] leading-none text-muted-foreground">
                {point.label}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <LegendDot className="bg-table-header" /> Dengan penilaian
        </span>
        <span className="flex items-center gap-1.5">
          <LegendDot className="bg-table-header/40" /> Tanpa penilaian
        </span>
      </div>
    </div>
  );
}
