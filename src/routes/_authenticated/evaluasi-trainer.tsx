import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Download, FileSpreadsheet, FileText, QrCode, Star, Copy } from "lucide-react";
import { toast } from "sonner";
import {
  Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis,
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
import { ASPECTS, COMMENT_CATS, EVAL_MATERIALS, POSITIVE_CATS, NEGATIVE_CATS, aspectsOf, evalMaterials, yearOptions } from "@/lib/evaluation";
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
const avgOf = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const fmt = (n: number) => (n ? n.toFixed(1) : "-");

type Row = {
  id: string; created_at: string; trainer_id: string | null; trainer_name: string; sentiment: string; category: string;
  comment: string | null; rating: number | null; material_name: string | null; materials?: string[] | null; aspects?: unknown;
};
const rowRating = (r: Row) => {
  const v = Object.values(aspectsOf(r)).filter((x): x is number => !!x);
  return v.length ? avgOf(v) : r.rating ?? 0;
};

function EvalAdmin() {
  const { data: trainers = [] } = useQuery(trainersQuery);
  const { data: rows = [] } = useQuery({
    queryKey: ["evaluations"],
    queryFn: async () => {
      const { data, error } = await supabase.from("evaluations").select("*").order("created_at", { ascending: false }).limit(10000);
      if (error) throw error;
      return data as Row[];
    },
  });
  const now = new Date();
  const [trainer, setTrainer] = useState("all");
  const [mat, setMat] = useState("all");
  const [cat, setCat] = useState("all");
  const [sent, setSent] = useState("all");
  const [minRating, setMinRating] = useState("all");
  const [month, setMonth] = useState(String(now.getMonth()));
  const [year, setYear] = useState(String(now.getFullYear()));
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const chartRef = useRef<HTMLDivElement>(null);
  const url = typeof window !== "undefined" ? `${window.location.origin}/evaluasi` : "/evaluasi";

  const filtered = useMemo(() => rows.filter((r) => {
    const d = new Date(r.created_at);
    const ds = r.created_at.slice(0, 10);
    if (trainer !== "all" && r.trainer_id !== trainer) return false;
    if (mat !== "all" && !evalMaterials(r).includes(mat)) return false;
    if (cat !== "all" && r.category !== cat) return false;
    if (sent !== "all" && r.sentiment !== sent) return false;
    if (minRating !== "all" && Math.round(rowRating(r)) !== Number(minRating)) return false;
    if (year !== "all" && d.getFullYear() !== Number(year)) return false;
    if (month !== "all" && d.getMonth() !== Number(month)) return false;
    if (from && ds < from) return false;
    if (to && ds > to) return false;
    return true;
  }), [rows, trainer, mat, cat, sent, minRating, month, year, from, to]);

  const pos = filtered.filter((r) => r.sentiment === "positif").length;
  const neg = filtered.length - pos;
  const avg = avgOf(filtered.map(rowRating).filter(Boolean));
  const pct = (n: number) => (filtered.length ? Math.round((n / filtered.length) * 100) : 0);

  const perTrainer = useMemo(() => {
    const m = new Map<string, { name: string; positif: number; negatif: number; rs: number[]; asp: Record<string, number[]>; mats: Map<string, number[]> }>();
    for (const r of filtered) {
      const e = m.get(r.trainer_name) ?? { name: r.trainer_name, positif: 0, negatif: 0, rs: [], asp: {} as Record<string, number[]>, mats: new Map<string, number[]>() };
      e[r.sentiment === "positif" ? "positif" : "negatif"]++;
      const rr = rowRating(r);
      if (rr) e.rs.push(rr);
      for (const [k, v] of Object.entries(aspectsOf(r))) if (v) (e.asp[k] ??= []).push(v);
      for (const mt of evalMaterials(r)) { const l = e.mats.get(mt) ?? []; if (rr) l.push(rr); e.mats.set(mt, l); }
      m.set(r.trainer_name, e);
    }
    return [...m.values()].map((e) => {
      const tot = e.positif + e.negatif;
      const aspectPct: Record<string, number> = Object.fromEntries(ASPECTS.map((a) => [a.key, e.asp[a.key] ? Math.round((avgOf(e.asp[a.key]!) / 5) * 100) : 0]));
      return { ...e, total: tot, pctPos: Math.round((e.positif / tot) * 100), pctNeg: Math.round((e.negatif / tot) * 100),
        avgNum: avgOf(e.rs), avg: fmt(avgOf(e.rs)), aspectPct,
        matRatings: [...e.mats.entries()].map(([name, l]) => ({ name, count: l.length, avg: avgOf(l) })).sort((a, b) => b.avg - a.avg) };
    }).sort((a, b) => b.total - a.total);
  }, [filtered]);

  const aspectChart = perTrainer.map((p) => ({ name: p.name, ...p.aspectPct }));
  const ASPECT_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

  const years = yearOptions(rows.map((r) => new Date(r.created_at).getFullYear()));
  const period = `${month === "all" ? "Semua bulan" : MONTHS[Number(month)]} ${year === "all" ? "" : year}`.trim();
  const fname = `Evaluasi_Trainer_${new Date().toISOString().slice(0, 10)}`;
  const matsText = (r: Row) => evalMaterials(r).join(", ");

  const onExcel = () => exportExcel(fname, [
    { name: "Ringkasan", rows: [["Trainer", "Jumlah Evaluasi", "Rating rata-rata", "% Positif", "% Negatif", ...ASPECTS.map((a) => `${a.label} (%)`)],
      ...perTrainer.map((p) => [p.name, p.total, p.avg, p.pctPos, p.pctNeg, ...ASPECTS.map((a) => p.aspectPct[a.key] || "")])] },
    { name: "Per Materi", rows: [["Trainer", "Materi", "Jumlah", "Rating"],
      ...perTrainer.flatMap((p) => p.matRatings.map((m) => [p.name, m.name, m.count, fmt(m.avg)]))] },
    { name: "Riwayat", rows: [["Tanggal", "Trainer", "Materi", "Rating", "Jenis", "Kategori", "Komentar"],
      ...filtered.map((r) => [new Date(r.created_at).toLocaleString("id-ID"), r.trainer_name, matsText(r), fmt(rowRating(r)), r.sentiment, r.category, r.comment ?? ""])] },
  ]);

  const onPdf = async () => {
    const img = chartRef.current ? await captureNode(chartRef.current) : undefined;
    const sel = trainer === "all" ? "Semua Trainer" : trainers.find((t) => t.id === trainer)?.name ?? "-";
    const saran = perTrainer.flatMap((p) => {
      const weak = ASPECTS.filter((a) => p.aspectPct[a.key]).sort((a, b) => p.aspectPct[a.key]! - p.aspectPct[b.key]!)[0];
      const out: (string | number)[][] = [];
      if (weak && p.aspectPct[weak.key]! < 90) out.push([p.name, `Tingkatkan aspek "${weak.label}" (${p.aspectPct[weak.key]!}%)`]);
      if (p.pctNeg >= 30) out.push([p.name, `Komentar negatif ${p.pctNeg}% — tinjau masukan peserta`]);
      return out;
    });
    exportPdf(fname, "LAPORAN KINERJA TRAINER",
      `Trainer: ${sel} · Periode: ${period} · Jumlah evaluasi: ${filtered.length} · Rating rata-rata: ${fmt(avg)}/5 · ${pct(pos)}% positif`, [
      { heading: "Kinerja per Trainer", head: ["Trainer", "Evaluasi", "Rating", "% Positif", "% Negatif", ...ASPECTS.map((a) => a.label.split(" ")[0] ?? a.label)],
        body: perTrainer.map((p) => [p.name, p.total, p.avg, `${p.pctPos}%`, `${p.pctNeg}%`, ...ASPECTS.map((a) => (p.aspectPct[a.key] ? `${p.aspectPct[a.key]}%` : "-"))]) },
      { heading: "Materi yang Dievaluasi", head: ["Trainer", "Materi", "Jumlah", "Rating"],
        body: perTrainer.flatMap((p) => p.matRatings.map((m) => [p.name, m.name, m.count, fmt(m.avg)])) },
      { heading: "Komentar Peserta", head: ["Tanggal", "Trainer", "Materi", "Jenis", "Kategori", "Komentar"],
        body: filtered.filter((r) => r.comment).map((r) => [r.created_at.slice(0, 10), r.trainer_name, matsText(r), r.sentiment, r.category, r.comment ?? ""]) },
      { heading: "Saran Perbaikan", head: ["Trainer", "Saran"], body: saran.length ? saran : [["-", "Tidak ada catatan perbaikan untuk periode ini"]] },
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

  const sel = (label: string, value: string, set: (v: string) => void, items: [string, string][]) => (
    <div className="space-y-1"><Label>{label}</Label>
      <Select value={value} onValueChange={set}><SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>{items.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select></div>
  );

  return (
    <div className="space-y-4">
      <PageHeader title="Evaluasi Trainer" description="Penilaian kinerja trainer dari masukan peserta training."
        actions={<div className="flex flex-wrap gap-2">
          <Button variant="outline" className="gap-2" onClick={onExcel}><FileSpreadsheet className="h-4 w-4" /> Excel</Button>
          <Button className="gap-2" onClick={onPdf}><FileText className="h-4 w-4" /> Download Laporan Evaluasi Trainer</Button>
        </div>} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="shadow-card border-0 lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Filter</CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
            {sel("Trainer", trainer, setTrainer, [["all", "Semua trainer"], ...trainers.map((t) => [t.id, t.name] as [string, string])])}
            {sel("Materi", mat, setMat, [["all", "Semua materi"], ...EVAL_MATERIALS.map((m) => [m, m] as [string, string])])}
            {sel("Kategori", cat, setCat, [["all", "Semua kategori"], ...[...COMMENT_CATS, ...POSITIVE_CATS, ...NEGATIVE_CATS].map((c) => [c, c] as [string, string])])}
            {sel("Jenis", sent, setSent, [["all", "Semua"], ["positif", "🟢 Positif"], ["negatif", "🔴 Negatif"]])}
            {sel("Rating", minRating, setMinRating, [["all", "Semua"], ...[5, 4, 3, 2, 1].map((n) => [String(n), "★".repeat(n)] as [string, string])])}
            {sel("Bulan", month, setMonth, [["all", "Semua"], ...MONTHS.map((m, i) => [String(i), m] as [string, string])])}
            {sel("Tahun", year, setYear, [["all", "Semua"], ...years.map((y) => [String(y), String(y)] as [string, string])])}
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
            <p className="text-center text-[11px] text-muted-foreground">Satu QR untuk semua jadwal. Peserta hanya melihat form evaluasi, tanpa login.</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        {[["Jumlah evaluasi", filtered.length], ["Komentar positif", `${pos} (${pct(pos)}%)`], ["Komentar negatif", `${neg} (${pct(neg)}%)`], ["Rating rata-rata", `${fmt(avg)} / 5`]].map(([l, v]) => (
          <Card key={l} className="shadow-card border-0"><CardContent className="p-5"><div className="text-xs text-muted-foreground">{l}</div><div className="mt-1 text-2xl font-bold text-primary">{v}</div></CardContent></Card>
        ))}
      </div>

      <div ref={chartRef} className="grid gap-4 bg-background lg:grid-cols-2">
        <Card className="shadow-card border-0"><CardHeader><CardTitle className="text-base">Kinerja Trainer Bulanan — {period}</CardTitle></CardHeader>
          <CardContent className="h-72"><ResponsiveContainer><BarChart data={perTrainer}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" fontSize={11} /><YAxis yAxisId="l" allowDecimals={false} /><YAxis yAxisId="r" orientation="right" domain={[0, 5]} /><Tooltip /><Legend />
            <Bar yAxisId="l" dataKey="total" fill="var(--chart-1)" name="Jumlah evaluasi" /><Bar yAxisId="r" dataKey="avgNum" fill="var(--warning)" name="Rating rata-rata" /></BarChart></ResponsiveContainer></CardContent></Card>
        <Card className="shadow-card border-0"><CardHeader><CardTitle className="text-base">% Positif vs Negatif per Trainer</CardTitle></CardHeader>
          <CardContent className="h-72"><ResponsiveContainer><BarChart data={perTrainer}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" fontSize={11} /><YAxis unit="%" domain={[0, 100]} /><Tooltip /><Legend />
            <Bar dataKey="pctPos" stackId="s" fill="var(--success)" name="% Positif" /><Bar dataKey="pctNeg" stackId="s" fill="var(--destructive)" name="% Negatif" /></BarChart></ResponsiveContainer></CardContent></Card>
        <Card className="shadow-card border-0 lg:col-span-2"><CardHeader><CardTitle className="text-base">Penilaian per Aspek (%)</CardTitle></CardHeader>
          <CardContent className="h-80"><ResponsiveContainer><BarChart data={aspectChart}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" fontSize={11} /><YAxis unit="%" domain={[0, 100]} /><Tooltip /><Legend />
            {ASPECTS.map((a, i) => <Bar key={a.key} dataKey={a.key} name={a.label} fill={ASPECT_COLORS[i]} />)}</BarChart></ResponsiveContainer></CardContent></Card>
      </div>

      <Card className="shadow-card border-0"><CardHeader><CardTitle className="text-base">Ringkasan per Trainer & Materi</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {perTrainer.length === 0 && <p className="text-sm text-muted-foreground">Belum ada evaluasi.</p>}
          {perTrainer.map((p) => (
            <div key={p.name} className="space-y-2 rounded-lg border p-4">
              <div className="font-semibold">{p.name}</div>
              <div className="text-sm text-muted-foreground">{p.total} evaluasi · <Star className="inline h-3.5 w-3.5 fill-warning text-warning" /> {p.avg}</div>
              <div className="flex h-2 overflow-hidden rounded-full bg-muted"><div className="bg-success" style={{ width: `${p.pctPos}%` }} /><div className="bg-destructive" style={{ width: `${p.pctNeg}%` }} /></div>
              <div className="text-xs">Positif {p.pctPos}% · Negatif {p.pctNeg}%</div>
              <div className="space-y-0.5 border-t pt-2 text-xs">
                {ASPECTS.map((a) => <div key={a.key} className="flex justify-between"><span>{a.label}</span><span className="font-medium">{p.aspectPct[a.key] ? `${p.aspectPct[a.key]}%` : "-"}</span></div>)}
              </div>
              {p.matRatings.length > 0 && (
                <div className="space-y-0.5 border-t pt-2 text-xs">
                  <div className="font-medium text-muted-foreground">Per materi</div>
                  {p.matRatings.map((m) => <div key={m.name} className="flex justify-between"><span>{m.name}</span><span className="font-medium">★ {fmt(m.avg)}</span></div>)}
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="shadow-card border-0"><CardHeader><CardTitle className="text-base">Riwayat Evaluasi</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead><tr className="border-b text-left text-xs text-muted-foreground">
              <th className="py-2 pr-3">Tanggal</th><th className="pr-3">Trainer</th><th className="pr-3">Materi</th><th className="pr-3">Rating</th><th className="pr-3">Kategori</th><th>Komentar</th></tr></thead>
            <tbody>
              {filtered.slice(0, 300).map((r) => (
                <tr key={r.id} className="border-b align-top">
                  <td className="whitespace-nowrap py-2 pr-3">{new Date(r.created_at).toLocaleDateString("id-ID")}</td>
                  <td className="pr-3 font-medium">{r.trainer_name}</td>
                  <td className="pr-3 text-xs">{matsText(r) || "-"}</td>
                  <td className="whitespace-nowrap pr-3">{rowRating(r) ? `★ ${fmt(rowRating(r))}` : "-"}</td>
                  <td className="pr-3"><Badge variant={r.sentiment === "positif" ? "default" : "destructive"}>{r.category}</Badge></td>
                  <td className="text-foreground/80">{r.comment ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && <p className="py-4 text-sm text-muted-foreground">Tidak ada evaluasi untuk filter ini.</p>}
        </CardContent>
      </Card>
    </div>
  );
}
