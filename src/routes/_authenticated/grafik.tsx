import { yearOptions } from "@/lib/evaluation";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, Medal } from "lucide-react";
import { toast } from "sonner";
import { TrainerAvatar } from "@/lib/appearance";
import { PageHeader } from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { allSessionsQuery, trainersQuery } from "@/lib/queries";
import { captureNode, downloadPng, exportExcel, exportPdf } from "@/lib/export";
import { TRAINER_COLORS } from "@/lib/types";
import { useUserRole } from "@/hooks/useUserRole";

export const Route = createFileRoute("/_authenticated/grafik")({
  head: () => ({
    meta: [
      { title: "Grafik Kinerja Trainer — TrainPlan" },
      { name: "description", content: "Grafik jumlah sesi trainer per hari, total sesi per bulan, dan ranking trainer." },
    ],
  }),
  component: GrafikPage,
});

const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

function GrafikPage() {
  const { data: user } = useUserRole();
  const isTrainer = user?.role === "trainer";
  const trainerId = user?.trainerId;

  const now = new Date();
  const [month, setMonth] = useState(String(now.getMonth()));
  const [year, setYear] = useState(String(now.getFullYear()));
  const [chartType, setChartType] = useState("bar");
  
  const { data: allTrainers = [] } = useQuery(trainersQuery);
  const { data: allSessions = [] } = useQuery(allSessionsQuery);
  
  // 🔑 Filter data
  const trainers = isTrainer ? allTrainers.filter(t => t.id === trainerId) : allTrainers;
  const sessions = isTrainer ? allSessions.filter(s => s.trainer_id === trainerId) : allSessions;

  const chartRef = useRef<HTMLDivElement>(null);
  const totalRef = useRef<HTMLDivElement>(null);

  const { daily, totals, ranking } = useMemo(() => {
    const m = Number(month);
    const y = Number(year);
    const dim = new Date(y, m + 1, 0).getDate();
    const inMonth = sessions.filter((s) => {
      const d = new Date(s.session_date + "T00:00:00");
      return d.getMonth() === m && d.getFullYear() === y && s.trainer_id;
    });
    const names = trainers.map((t) => t.name);
    const daily = Array.from({ length: dim }, (_, i) => {
      const row: Record<string, number | string> = { tanggal: i + 1 };
      for (const n of names) row[n] = 0;
      for (const s of inMonth) {
        if (new Date(s.session_date + "T00:00:00").getDate() === i + 1 && s.trainer_name) {
          row[s.trainer_name] = ((row[s.trainer_name] as number) ?? 0) + 1;
        }
      }
      return row;
    });
    const totals = trainers.map((t, i) => ({
      name: t.name,
      sesi: inMonth.filter((s) => s.trainer_id === t.id).length,
      fill: TRAINER_COLORS[i % TRAINER_COLORS.length],
    }));
    const ranking = [...totals].sort((a, b) => b.sesi - a.sesi);
    return { daily, totals, ranking };
  }, [sessions, trainers, month, year]);

  const label = `${MONTHS[Number(month)]} ${year}`;
  const filename = `kinerja_${isTrainer ? "saya_" : ""}${year}_${Number(month) + 1}`;
  const years = yearOptions();

  const downloadExcel = () =>
    exportExcel(filename, [
      { name: "Sesi per Hari", rows: [["Tanggal", ...trainers.map((t) => t.name)], ...daily.map((r) => [r["tanggal"] as number, ...trainers.map((t) => (r[t.name] as number) ?? 0)])] },
      { name: "Total per Trainer", rows: [["Ranking", "Trainer", "Total Sesi"], ...ranking.map((r, i) => [i + 1, r.name, r.sesi])] },
    ]);
  const downloadPdf = async () => {
    try {
      const img = chartRef.current ? await captureNode(chartRef.current) : undefined;
      exportPdf(filename, isTrainer ? "Grafik Kinerja Saya" : "Grafik Kinerja Trainer", label, [
        { heading: "Ranking Trainer", head: ["Ranking", "Trainer", "Total Sesi"], body: ranking.map((r, i) => [i + 1, r.name, r.sesi]) },
        { heading: "Sesi per Hari", head: ["Tanggal", ...trainers.map((t) => t.name)], body: daily.map((r) => [r["tanggal"] as number, ...trainers.map((t) => (r[t.name] as number) ?? 0)]) },
      ], img);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const ChartComp = chartType === "bar" ? BarChart : LineChart;

  return (
    <div>
      <PageHeader
        title={isTrainer ? "Grafik Kinerja Saya" : "Grafik Kinerja Trainer"}
        description={isTrainer ? "Jumlah sesi dan aktivitas Anda selama satu bulan." : "Jumlah sesi dan aktivitas trainer selama satu bulan."}
        actions={
          <>
            <Select value={month} onValueChange={setMonth}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>{MONTHS.map((m, i) => <SelectItem key={m} value={String(i)}>{m}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={year} onValueChange={setYear}>
              <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
              <SelectContent>{years.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
            </Select>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button className="gap-2"><Download className="h-4 w-4" /> Download Grafik</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={downloadPdf}>PDF</DropdownMenuItem>
                <DropdownMenuItem onClick={() => chartRef.current && downloadPng(chartRef.current, filename)}>PNG (sesi per hari)</DropdownMenuItem>
                <DropdownMenuItem onClick={() => totalRef.current && downloadPng(totalRef.current, `${filename}_total`)}>PNG (total per trainer)</DropdownMenuItem>
                <DropdownMenuItem onClick={downloadExcel}>Excel</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />

      <Card className="shadow-card mb-4 border-0">
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">{isTrainer ? "Jumlah Sesi Anda per Hari" : "Jumlah Sesi Trainer per Hari"} — {label}</CardTitle>
          <Tabs value={chartType} onValueChange={setChartType}>
            <TabsList><TabsTrigger value="bar">Bar Chart</TabsTrigger><TabsTrigger value="line">Line Chart</TabsTrigger></TabsList>
          </Tabs>
        </CardHeader>
        <CardContent>
          <div ref={chartRef} className="h-80 w-full bg-card p-2">
            <ResponsiveContainer width="100%" height="100%">
              <ChartComp data={daily}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="tanggal" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip labelFormatter={(v) => `Tanggal ${v}`} />
                <Legend />
                {trainers.map((t, i) =>
                  chartType === "bar" ? (
                    <Bar key={t.id} dataKey={t.name} stackId="a" fill={TRAINER_COLORS[i % TRAINER_COLORS.length]} radius={i === trainers.length - 1 ? [3, 3, 0, 0] : 0} />
                  ) : (
                    <Line key={t.id} type="monotone" dataKey={t.name} stroke={TRAINER_COLORS[i % TRAINER_COLORS.length]} strokeWidth={2} dot={false} />
                  ),
                )}
              </ChartComp>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="shadow-card border-0 lg:col-span-2">
          <CardHeader><CardTitle className="text-base">{isTrainer ? "Total Sesi Anda" : "Total Sesi per Trainer"} — {label}</CardTitle></CardHeader>
          <CardContent>
            <div ref={totalRef} className="h-72 w-full bg-card p-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={totals} layout="vertical" margin={{ left: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="sesi" name="Total Sesi" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
        <Card className="shadow-card border-0">
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Medal className="h-4 w-4 text-warning" /> {isTrainer ? "Posisi Anda" : "Ranking Trainer"}</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {ranking.map((r, i) => (
              <div key={r.name} className={`flex items-center gap-3 rounded-lg p-2.5 ${i === 0 ? "bg-primary-soft" : "bg-muted/60"}`}>
                <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${i === 0 ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground"}`}>{i + 1}</span>
                <TrainerAvatar name={r.name} size={40} /><span className="flex-1 font-medium">{r.name}</span>
                <span className="text-sm font-semibold">{r.sesi} sesi</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
