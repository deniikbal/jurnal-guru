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
    <Tabs value={tab} onValueChange={changeTab} className="w-full min-w-0">
      <TabsList aria-label="Tampilan penilaian">
        <TabsTrigger value="daftar">Daftar Nilai</TabsTrigger>
        <TabsTrigger value="rekap">Rekap Nilai</TabsTrigger>
      </TabsList>
      <TabsContent value="daftar" className="w-full min-w-0">
        {daftar}
      </TabsContent>
      <TabsContent value="rekap" className="w-full min-w-0">
        {rekap}
      </TabsContent>
    </Tabs>
  );
}
