"use client";

import { useRouter } from "next/navigation";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";

export function AssessmentsTabs({
  tab,
  query,
  daftar,
  rekap,
}: {
  tab: "daftar" | "rekap";
  query: string;
  daftar: React.ReactNode;
  rekap: React.ReactNode;
}) {
  const router = useRouter();

  function changeTab(value: string) {
    const qs = new URLSearchParams(query);
    if (value === "rekap") qs.set("tab", "rekap");
    else qs.delete("tab");
    const q = qs.toString();
    router.replace(q ? `/assessments?${q}` : "/assessments", {
      scroll: false,
    });
  }

  return (
    <Tabs value={tab} onValueChange={changeTab}>
      <TabsList
        aria-label="Tampilan penilaian"
        className="inline-grid h-auto w-full grid-cols-2 gap-1 rounded-md border border-foreground/30 bg-card p-1 group-data-horizontal/tabs:h-auto sm:w-auto"
      >
        <TabsTrigger
          value="daftar"
          className="h-8 gap-1.5 rounded-md px-3 text-xs font-medium text-muted-foreground after:hidden hover:bg-muted hover:text-foreground data-active:bg-accent data-active:text-accent-foreground data-active:shadow-none group-data-[variant=default]/tabs-list:data-active:shadow-none [@media(pointer:coarse)]:h-11"
        >
          Daftar Nilai
        </TabsTrigger>
        <TabsTrigger
          value="rekap"
          className="h-8 gap-1.5 rounded-md px-3 text-xs font-medium text-muted-foreground after:hidden hover:bg-muted hover:text-foreground data-active:bg-accent data-active:text-accent-foreground data-active:shadow-none group-data-[variant=default]/tabs-list:data-active:shadow-none [@media(pointer:coarse)]:h-11"
        >
          Rekap Nilai
        </TabsTrigger>
      </TabsList>
      <TabsContent value="daftar" className="mt-4">
        {daftar}
      </TabsContent>
      <TabsContent value="rekap" className="mt-4">
        {rekap}
      </TabsContent>
    </Tabs>
  );
}
