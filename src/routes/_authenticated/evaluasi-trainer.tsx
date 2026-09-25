import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Download, FileSpreadsheet, FileText, QrCode, Star, Copy } from "lucide-react";
import { toast } from "sonner";
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, Pie, PieChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { trainersQuery } from "@/lib/queries";
import { POSITIVE_CATS, NEGATIVE_CATS } from "@/lib/evaluation";
import { captureNode, exportExcel, exportPdf } from "@/lib/export";

export const Route = createFileRoute("/_authenticated/evaluasi-trainer")({
  head: () => ({
    meta: [
      { title: "Evaluasi Trainer — TrainPlan" },
      { name: "description", content: "Hasil evaluasi anonim peserta terhadap trainer: grafik, rating, komentar, dan QR Code." },
      { property: "og:title", content: "Evaluasi Trainer — TrainPlan" },
      { property: "og:description", content: "Hasil evaluasi anonim peserta terhadap trainer: grafik, rating, komentar, dan QR Code." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EvalAdmin,
});

const MONTHS = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];

function EvalAdmin() {
  const { data: trainers = [] } = useQuery(trainersQuery);
  const { data: rows = [] } = useQuery({
    queryKey: ["evaluations"],
    queryFn: async () => {
      const { data, error } = await supabase.from("evaluations").select("*").order("created_at", { ascending: false }).limit(5000);
      if (error) throw error;
      return data;
    },
  });
  const [trainer, setTrainer] = useState("all");
  const [cat, setCat] = useState("all");
  const [month, setMonth] = useState("all");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const chartRef = useRef<HTMLDivElement>(null);
  const url = typeof window !== "undefined" ? `${window.location.origin}/evaluasi` : "/evaluasi";

  const filtered = useMemo(() => rows.filter((r) => {
    const d = new Date(r.created_at);
    const ds = r.created_at.slice(0, 10);
    if (trainer !== "all" && r.trainer_id !== trainer) return false;
    if (cat !== "all" && (cat === "positif" || cat === "negatif" ? r.sentiment !== cat : r.category !== cat)) return false;
    if (year !== "all" && d.getFullYear() !== Number(year)) return false;
    if (month !== "all" && d.getMonth() !== Number(month)) return false;
    if (from && ds < from) return false;
    if (to && ds > to) return false;
    return true;
  }), [rows, trainer, cat, month, year, from, to]);

  const pos = filtered.filter((r) => r.sentiment === "positif").length;
  const neg = filtered.length - pos;
  const rated = filtered.filter((r) => r.rating);
  const avg = rated.length ? rated.reduce((s, r) => s + (r.rating ?? 0), 0) / rated.length : 0;
  const pct = (n: number) => (filtered.length ? Math.round((n / filtered.length) * 100) : 0);

  const perTrainer = useMemo(() => {
    const m = new Map<string, { name: string; positif: number; negatif: number; rs: number[] }>();
    for (const r of filtered) {
      const e = m.get(r.trainer_name) ?? { name: r.trainer_name, positif: 0, negatif: 0, rs: [] };
      e[r.sentiment as "positif" | "negatif"]++;
      if (r.rating) e.rs.push(r.rating);
      m.set(r.trainer_name, e);
    }
    return [...m.values()].map((e) => {
      const tot = e.positif + e.negatif;
      return { ...e, total: tot, pctPos: Math.round((e.positif / tot) * 100), pctNeg: Math.round((e.negatif / tot) * 100),
        avg: e.rs.length ? (e.rs.reduce((a, b) => a + b, 0) / e.rs.length).toFixed(1) : "-" };
    }).sort((a, b) => b.total - a.total);
  }, [filtered]);

  const byDate = useMemo(() => {
    const m = new Map<string, { date: string; positif: number; negatif: number }>();
    for (const r of filtered) {
      const k = r.created_at.slice(0, 10);
      const e = m.get(k) ?? { date: k, positif: 0, negatif: 0 };
      e[r.sentiment as "positif" | "negatif"]++;
      m.set(k, e);
    }
    return [...m.values()].sort((a, b) => a.date.localeCompare(b.date));
  }, [filtered]);

  const years = [...new Set([new Date().getFullYear(), ...rows.map((r) => new Date(r.created_at).getFullYear())])].sort();
  const fname = `Evaluasi_Trainer_${new Date().toISOString().slice(0, 10)}`;

  const onExcel = () => exportExcel(fname, [
    { name: "Ringkasan", rows: [["Trainer", "Total", "Positif", "Negatif", "% Positif", "% Negatif", "Rating rata-rata"],
      ...perTrainer.map((p) => [p.name, p.total, p.positif, p.negatif, p.pctPos, p.pctNeg, p.avg])] },
    { name: "Komentar", rows: [["Tanggal", "Trainer", "Sentimen", "Kategori", "Komentar", "Rating", "Materi"],
      ...filtered.map((r) => [new Date(r.created_at).toLocaleString("id-ID"), r.trainer_name, r.sentiment, r.category, r.comment ?? "", r.rating ?? "", r.material_name ?? ""])] },
  ]);
  const onPdf = async () => {
    const img = chartRef.current ? await captureNode(chartRef.current) : undefined;
    exportPdf(fname, "Laporan Evaluasi Trainer", `${filtered.length} evaluasi · ${pct(pos)}% positif · ${pct(neg)}% negatif · rating ${avg.toFixed(1)}/5`, [
      { heading: "Ringkasan per Trainer", head: ["Trainer", "Total", "Positif", "Negatif", "% Positif", "% Negatif", "Rating"],
        body: perTrainer.map((p) => [p.name, p.total, p.positif, p.negatif, `${p.pctPos}%`, `${p.pctNeg}%`, p.avg]) },
      { heading: "Komentar Peserta", head: ["Tanggal", "Trainer", "Kategori", "Komentar", "Rating"],
        body: filtered.map((r) => [r.created_at.slice(0, 10), r.trainer_name, r.category, r.comment ?? "", r.rating ?? ""]) },
    ], img);
  };
  const downloadQr = () => {
    const c = document.getElementById("eval-qr") as HTMLCanvasElement | null;
    if (!c) return;
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = "QR_Evaluasi_Trainer.png";
    a.click();
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Evaluasi Trainer" description="Hasil evaluasi anonim dari peserta training."
        actions={<div className="flex gap-2">
          <Button variant="outline" className="gap-2" onClick={onExcel}><FileSpreadsheet className="h-4 w-4" /> Excel</Button>
          <Button className="gap-2" onClick={onPdf}><FileText className="h-4 w-4" /> Download Evaluasi PDF</Button>
        </div>} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="shadow-card border-0 lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Filter</CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1"><Label>Trainer</Label>
              <Select value={trainer} onValueChange={setTrainer}><SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="all">Semua trainer</SelectItem>{trainers.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1"><Label>Kategori</Label>
              <Select value={cat} onValueChange={setCat}><SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="all">Semua</SelectItem><SelectItem value="positif">Semua positif</SelectItem><SelectItem value="negatif">Semua negatif</SelectItem>
                  {[...POSITIVE_CATS, ...NEGATIVE_CATS].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1"><Label>Bulan</Label>
                <Select value={month} onValueChange={setMonth}><SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="all">Semua</SelectItem>{MONTHS.map((m, i) => <SelectItem key={m} value={String(i)}>{m}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label>Tahun</Label>
                <Select value={year} onValueChange={setYear}><SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="all">Semua</SelectItem>{years.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent></Select></div>
            </div>
            <div className="space-y-1"><Label>Dari tanggal</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
            <div className="space-y-1"><Label>Sampai tanggal</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          </CardContent>
        </Card>
        <Card className="shadow-card border-0">
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><QrCode className="h-4 w-4" /> QR Code Evaluasi</CardTitle></CardHeader>
          <CardContent className="flex flex-col items-center gap-3">
            <QRCodeCanvas id="eval-qr" value={url} size={160} marginSize={2} />
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="gap-1" onClick={() => { navigator.clipboard.writeText(url); toast.success("Link disalin"); }}><Copy className="h-3.5 w-3.5" /> Salin link</Button>
              <Button size="sm" className="gap-1" onClick={downloadQr}><Download className="h-3.5 w-3.5" /> Unduh QR</Button>
            </div>
            <p className="text-center text-[11px] text-muted-foreground">Peserta hanya melihat form evaluasi, tanpa login.</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        {[["Total komentar", filtered.length], ["Komentar positif", `${pos} (${pct(pos)}%)`], ["Komentar negatif", `${neg} (${pct(neg)}%)`], ["Rating rata-rata", `${avg.toFixed(1)} / 5`]].map(([l, v]) => (
          <Card key={l} className="shadow-card border-0"><CardContent className="p-5"><div className="text-xs text-muted-foreground">{l}</div><div className="mt-1 text-2xl font-bold text-primary">{v}</div></CardContent></Card>
        ))}
      </div>

      <div ref={chartRef} className="grid gap-4 bg-background lg:grid-cols-2">
        <Card className="shadow-card border-0"><CardHeader><CardTitle className="text-base">Positif vs Negatif per Trainer</CardTitle></CardHeader>
          <CardContent className="h-72"><ResponsiveContainer><BarChart data={perTrainer}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" fontSize={11} /><YAxis allowDecimals={false} /><Tooltip /><Legend />
            <Bar dataKey="positif" fill="var(--success)" name="Positif" /><Bar dataKey="negatif" fill="var(--destructive)" name="Negatif" /></BarChart></ResponsiveContainer></CardContent></Card>
        <Card className="shadow-card border-0"><CardHeader><CardTitle className="text-base">Komposisi Komentar</CardTitle></CardHeader>
          <CardContent className="h-72"><ResponsiveContainer><PieChart><Pie data={[{ name: "Positif", value: pos }, { name: "Negatif", value: neg }]} dataKey="value" nameKey="name" outerRadius={90} label>
            <Cell fill="var(--success)" /><Cell fill="var(--destructive)" /></Pie><Tooltip /><Legend /></PieChart></ResponsiveContainer></CardContent></Card>
        <Card className="shadow-card border-0 lg:col-span-2"><CardHeader><CardTitle className="text-base">Perkembangan per Tanggal</CardTitle></CardHeader>
          <CardContent className="h-72"><ResponsiveContainer><LineChart data={byDate}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" fontSize={11} /><YAxis allowDecimals={false} /><Tooltip /><Legend />
            <Line dataKey="positif" stroke="var(--success)" name="Positif" /><Line dataKey="negatif" stroke="var(--destructive)" name="Negatif" /></LineChart></ResponsiveContainer></CardContent></Card>
      </div>

      <Card className="shadow-card border-0"><CardHeader><CardTitle className="text-base">Ringkasan per Trainer</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {perTrainer.length === 0 && <p className="text-sm text-muted-foreground">Belum ada evaluasi.</p>}
          {perTrainer.map((p) => (
            <div key={p.name} className="rounded-lg border p-4">
              <div className="font-semibold">{p.name}</div>
              <div className="mt-1 text-sm text-muted-foreground">{p.total} komentar · <Star className="inline h-3.5 w-3.5 fill-warning text-warning" /> {p.avg}</div>
              <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-muted"><div className="bg-success" style={{ width: `${p.pctPos}%` }} /><div className="bg-destructive" style={{ width: `${p.pctNeg}%` }} /></div>
              <div className="mt-1 text-xs">Positif {p.pctPos}% · Negatif {p.pctNeg}%</div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="shadow-card border-0"><CardHeader><CardTitle className="text-base">Komentar Peserta</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {filtered.slice(0, 200).map((r) => (
            <div key={r.id} className="rounded-lg border p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{r.trainer_name}</span>
                <Badge variant={r.sentiment === "positif" ? "default" : "destructive"}>{r.category}</Badge>
                {r.rating && <span className="text-xs">{"★".repeat(r.rating)}</span>}
                <span className="ml-auto text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString("id-ID")}</span>
              </div>
              {r.comment && <p className="mt-1 text-foreground/80">{r.comment}</p>}
              {r.material_name && <p className="mt-1 text-xs text-muted-foreground">Materi: {r.material_name}</p>}
            </div>
          ))}
          {filtered.length === 0 && <p className="text-sm text-muted-foreground">Tidak ada komentar untuk filter ini.</p>}
        </CardContent>
      </Card>
    </div>
  );
}
