import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import {
  Download,
  FileSpreadsheet,
  FileText,
  QrCode,
  Star,
  Copy,
  Trash2,
  SlidersHorizontal,
  RotateCcw,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useUserRole } from "@/hooks/useUserRole";
import { PageHeader } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { trainersQuery } from "@/lib/queries";
import {
  ASPECTS,
  COMMENT_CATS,
  EVAL_MATERIALS,
  POSITIVE_CATS,
  NEGATIVE_CATS,
  LEGACY_CATS,
  evalCategories,
  aspectsOf,
  evalMaterials,
  yearOptions,
} from "@/lib/evaluation";
import { EvalReportDialog, MONTHS, rowRating, type EvalRow } from "@/components/EvalReportDialog";
import { useSettings, superAdminQuery } from "@/lib/appearance";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/evaluasi-trainer")({
  head: () => ({
    meta: [
      { title: "Evaluasi Trainer — TrainPlan" },
      { name: "description", content: "Hasil evaluasi anonim peserta terhadap trainer: grafik, rating, komentar, dan QR Code." },
    ],
  }),
  component: EvalAdmin,
});

const avgOf = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const fmt = (n: number) => (n ? n.toFixed(1) : "-");
type Row = EvalRow;

function EvalAdmin() {
  const { data: user } = useUserRole();
  const isTrainer = user?.role === "trainer";
  const myTrainerId = user?.trainerId;

  const { data: allTrainers = [] } = useQuery(trainersQuery);
  const { data: allRows = [] } = useQuery({
    queryKey: ["evaluations", isTrainer ? myTrainerId : "all"],
    queryFn: async () => {
      let q = supabase.from("evaluations").select("*").order("created_at", { ascending: false }).limit(10000);
      if (isTrainer && myTrainerId) {
        q = q.eq("trainer_id", myTrainerId);
      }
      const { data, error } = await q;
      if (error) throw error;
      return data as Row[];
    },
  });

  const { data: isSuper } = useQuery(superAdminQuery);
  const { data: companies = [] } = useQuery({
    queryKey: ["companies-lite"],
    enabled: !!isSuper,
    queryFn: async () => {
      const { data, error } = await supabase.from("companies").select("id,code,name").order("name");
      if (error) throw error;
      return data;
    },
  });

  const ownCompany = useSettings();
  const [companyFilter, setCompanyFilter] = useState<string>("own");
  const activeCompanyId = companyFilter === "own" ? ownCompany?.id : companyFilter;
  const rows = useMemo(
    () => allRows.filter((r) => (companyFilter === "all" ? true : (r as Row & { company_id: string }).company_id === activeCompanyId)),
    [allRows, companyFilter, activeCompanyId],
  );

  const trainers = useMemo(() => {
    if (isTrainer) return allTrainers;
    if (companyFilter === "own" || activeCompanyId === ownCompany?.id) return allTrainers;
    const m = new Map<string, { id: string; name: string; photo_url: string | null; status: string }>();
    for (const r of rows) if (r.trainer_id && !m.has(r.trainer_id)) m.set(r.trainer_id, { id: r.trainer_id, name: r.trainer_name, photo_url: null, status: "Aktif" });
    return [...m.values()] as unknown as typeof allTrainers;
  }, [companyFilter, activeCompanyId, ownCompany?.id, allTrainers, rows, isTrainer]);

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
  const [showMore, setShowMore] = useState(false);

  const extraCount = [mat !== "all", cat !== "all", minRating !== "all", !!from, !!to].filter(Boolean).length;
  const hasAnyFilter =
    trainer !== "all" ||
    sent !== "all" ||
    extraCount > 0 ||
    month !== String(now.getMonth()) ||
    year !== String(now.getFullYear());

  const resetFilters = () => {
    setTrainer("all");
    setMat("all");
    setCat("all");
    setSent("all");
    setMinRating("all");
    setMonth(String(now.getMonth()));
    setYear(String(now.getFullYear()));
    setFrom("");
    setTo("");
  };

  const chartRef = useRef<HTMLDivElement>(null);
  const company = useSettings();
  const [report, setReport] = useState<null | "custom" | "monthly">(null);

  const url = `https://hr-k3-train-plan.lovable.app/evaluasi-peserta/${company?.code ?? ""}`;

  const filtered = useMemo(
    () =>
      rows.filter((r) => {
        const d = new Date(r.created_at);
        const ds = r.created_at.slice(0, 10);
        if (trainer !== "all" && r.trainer_id !== trainer) return false;
        if (mat !== "all" && !evalMaterials(r).includes(mat)) return false;
        if (cat !== "all" && !evalCategories(r).includes(cat)) return false;
        if (sent !== "all" && r.sentiment !== sent) return false;
        if (minRating !== "all" && Math.round(rowRating(r)) !== Number(minRating)) return false;
        if (year !== "all" && d.getFullYear() !== Number(year)) return false;
        if (month !== "all" && d.getMonth() !== Number(month)) return false;
        if (from && ds < from) return false;
        if (to && ds > to) return false;
        return true;
      }),
    [rows, trainer, mat, cat, sent, minRating, month, year, from, to],
  );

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
      for (const mt of evalMaterials(r)) {
        const l = e.mats.get(mt) ?? [];
        if (rr) l.push(rr);
        e.mats.set(mt, l);
      }
      m.set(r.trainer_name, e);
    }
    return [...m.values()]
      .map((e) => {
        const tot = e.positif + e.negatif;
        const aspectPct: Record<string, number> = Object.fromEntries(ASPECTS.map((a) => [a.key, e.asp[a.key] ? Math.round((avgOf(e.asp[a.key]!) / 5) * 100) : 0]));
        return {
          ...e,
          total: tot,
          pctPos: Math.round((e.positif / tot) * 100),
          pctNeg: Math.round((e.negatif / tot) * 100),
          avgNum: avgOf(e.rs),
          avg: fmt(avgOf(e.rs)),
          aspectPct,
          matRatings: [...e.mats.entries()].map(([name, l]) => ({ name, count: l.length, avg: avgOf(l) })).sort((a, b) => b.avg - a.avg),
        };
      })
      .sort((a, b) => b.total - a.total);
  }, [filtered]);

  const aspectChart = perTrainer.map((p) => ({ name: p.name, ...p.aspectPct }));
  const ASPECT_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

  const years = yearOptions(rows.map((r) => new Date(r.created_at).getFullYear()));
  const period = `${month === "all" ? "Semua bulan" : MONTHS[Number(month)]} ${year === "all" ? "" : year}`.trim();
  const matsText = (r: Row) => evalMaterials(r).join(", ");
  const catChart = [...COMMENT_CATS, ...LEGACY_CATS].map((c) => ({ name: c, jumlah: filtered.filter((r) => evalCategories(r).includes(c)).length })).filter((c) => c.jumlah);

  const downloadQr = () => {
    const c = document.getElementById("eval-qr") as HTMLCanvasElement | null;
    if (!c) return;
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = "QR_Evaluasi_Trainer.png";
    a.click();
  };

  const sel = (label: string, value: string, set: (v: string) => void, items: [string, string][]) => (
    <div className="space-y-1">
      <Label>{label}</Label>
      <Select value={value} onValueChange={set}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>{items.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title={isTrainer ? "Evaluasi Saya" : "Evaluasi Trainer"}
        description={isTrainer ? "Penilaian kinerja Anda dari masukan peserta training." : "Penilaian kinerja trainer dari masukan peserta training."}
        actions={
          !isTrainer ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="gap-2" onClick={() => setReport("monthly")}>
                <FileSpreadsheet className="h-4 w-4" /> Generate Laporan Bulanan
              </Button>
              <Button className="gap-2" onClick={() => setReport("custom")}>
                <FileText className="h-4 w-4" /> Download Laporan Evaluasi
              </Button>
            </div>
          ) : undefined
        }
      />

         <EvalReportDialog
        key={report ?? "none"}
        open={!!report}
        onOpenChange={(v) => !v && setReport(null)}
        rows={report === "monthly" ? rows.filter((r) => {
          const d = new Date(r.created_at);
          return (year === "all" || d.getFullYear() === Number(year)) && (month === "all" || d.getMonth() === Number(month));
        }) : filtered}
        trainers={trainers}
        monthly={report === "monthly"}
        periodLabel={period}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="shadow-card border-0 lg:col-span-2">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
            <CardTitle className="text-base">Filter</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              {isSuper && !isTrainer && (
                <Select value={companyFilter} onValueChange={(v) => { setCompanyFilter(v); setTrainer("all"); }}>
                  <SelectTrigger className="h-8 w-[200px] text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="own">Perusahaan saya ({ownCompany?.code})</SelectItem>
                    <SelectItem value="all">Semua perusahaan</SelectItem>
                    {companies.filter((c) => c.id !== ownCompany?.id).map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.code} — {c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <Button
                type="button"
                size="sm"
                variant={showMore || extraCount ? "secondary" : "outline"}
                className="h-8 gap-1.5 text-xs"
                onClick={() => setShowMore((v) => !v)}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Filter Lanjutan
                {extraCount > 0 && <Badge className="ml-0.5 h-4 px-1.5 text-[10px]">{extraCount}</Badge>}
              </Button>
              {hasAnyFilter && (
                <Button type="button" size="sm" variant="ghost" className="h-8 gap-1 text-xs text-muted-foreground" onClick={resetFilters}>
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </Button>
              )}
            </div>
          </CardHeader>

          <CardContent className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
              {!isTrainer && sel("Trainer", trainer, setTrainer, [["all", "Semua trainer"], ...trainers.map((t) => [t.id, t.name] as [string, string])])}
              {sel("Bulan", month, setMonth, [["all", "Semua"], ...MONTHS.map((m, i) => [String(i), m] as [string, string])])}
              {sel("Tahun", year, setYear, [["all", "Semua"], ...years.map((y) => [String(y), String(y)] as [string, string])])}
              {sel("Jenis", sent, setSent, [["all", "Semua"], ["positif", "🟢 Positif"], ["negatif", "🔴 Negatif"]])}
            </div>

            {showMore && (
              <div className="grid gap-3 border-t pt-3 sm:grid-cols-2 md:grid-cols-3">
                {sel("Materi", mat, setMat, [["all", "Semua materi"], ...EVAL_MATERIALS.map((m) => [m, m] as [string, string])])}
                {sel("Kategori", cat, setCat, [["all", "Semua kategori"], ...[...COMMENT_CATS, ...LEGACY_CATS, ...POSITIVE_CATS, ...NEGATIVE_CATS].map((c) => [c, c] as [string, string])])}
                {sel("Rating", minRating, setMinRating, [["all", "Semua"], ...[5, 4, 3, 2, 1].map((n) => [String(n), "★".repeat(n)] as [string, string])])}
                <div className="space-y-1"><Label>Dari tanggal</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
                <div className="space-y-1"><Label>Sampai tanggal</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
              </div>
            )}
          </CardContent>
        </Card>

        {!isTrainer && (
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
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        {[["Jumlah evaluasi", filtered.length], ["Komentar positif", `${pos} (${pct(pos)}%)`], ["Komentar negatif", `${neg} (${pct(neg)}%)`], ["Rating rata-rata", `${fmt(avg)} / 5`]].map(([l, v]) => (
          <Card key={l} className="shadow-card border-0"><CardContent className="p-5"><div className="text-xs text-muted-foreground">{l}</div><div className="mt-1 text-2xl font-bold text-primary">{v}</div></CardContent></Card>
        ))}
      </div>

      <div ref={chartRef} className="grid gap-4 bg-background lg:grid-cols-2">
        <Card className="shadow-card border-0 lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Kinerja Trainer Bulanan — {period}</CardTitle></CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer>
              <BarChart data={perTrainer}>
                <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" fontSize={11} /><YAxis yAxisId="l" allowDecimals={false} /><YAxis yAxisId="r" orientation="right" domain={[0, 5]} /><Tooltip /><Legend />
                <Bar yAxisId="l" dataKey="total" fill="var(--chart-1)" name="Jumlah evaluasi" />
                <Bar yAxisId="r" dataKey="avgNum" fill="var(--warning)" name="Rating rata-rata" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card className="shadow-card border-0">
          <CardHeader><CardTitle className="text-base">% Positif vs Negatif per Trainer</CardTitle></CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer>
              <BarChart data={perTrainer}>
                <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" fontSize={11} /><YAxis unit="%" domain={[0, 100]} /><Tooltip /><Legend />
                <Bar dataKey="pctPos" stackId="s" fill="var(--success)" name="% Positif" />
                <Bar dataKey="pctNeg" stackId="s" fill="var(--destructive)" name="% Negatif" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card className="shadow-card border-0 lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Penilaian per Aspek (%)</CardTitle></CardHeader>
          <CardContent className="h-80">
            <ResponsiveContainer>
              <BarChart data={aspectChart}>
                <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" fontSize={11} /><YAxis unit="%" domain={[0, 100]} /><Tooltip /><Legend />
                {ASPECTS.map((a, i) => <Bar key={a.key} dataKey={a.key} name={a.label} fill={ASPECT_COLORS[i]} />)}
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card className="shadow-card border-0 lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Jumlah Komentar per Kategori</CardTitle></CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer>
              <BarChart data={catChart}>
                <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" fontSize={10} /><YAxis allowDecimals={false} /><Tooltip />
                <Bar dataKey="jumlah" name="Komentar" fill="var(--chart-2)" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card className="shadow-card border-0">
        <CardHeader><CardTitle className="text-base">Ringkasan per Trainer & Materi</CardTitle></CardHeader>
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

      {!isTrainer && <CommentHistory list={filtered.slice(0, 300)} matsText={matsText} empty={filtered.length === 0} />}
    </div>
  );
}

function CommentHistory({ list, matsText, empty }: { list: Row[]; matsText: (r: Row) => string; empty: boolean }) {
  const qc = useQueryClient();
  const [picked, setPicked] = useState<string[]>([]);
  const [confirm, setConfirm] = useState(false);
  const withComment = list.filter((r) => r.comment);
  const del = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("clear_evaluation_comments", { _ids: picked });
      if (error) throw error;
      return data as number;
    },
    onSuccess: (n) => { toast.success(`${n} komentar dihapus`); setPicked([]); qc.invalidateQueries({ queryKey: ["evaluations"] }); },
    onError: (e: Error) => toast.error(`Gagal menghapus: ${e.message}`),
  });
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  return (
    <Card className="shadow-card border-0">
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Riwayat Evaluasi</CardTitle>
        <Button size="sm" variant="destructive" className="gap-1.5" disabled={!picked.length || del.isPending} onClick={() => setConfirm(true)}>
          <Trash2 className="h-3.5 w-3.5" /> Hapus Komentar Terpilih{picked.length ? ` (${picked.length})` : ""}
        </Button>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="w-8 py-2 pr-2">
                <Checkbox
                  checked={withComment.length > 0 && withComment.every((r) => picked.includes(r.id))}
                  onCheckedChange={(v) => setPicked(v ? withComment.map((r) => r.id) : [])}
                  aria-label="Pilih semua komentar"
                />
              </th>
              <th className="py-2 pr-3">Tanggal</th><th className="pr-3">Trainer</th><th className="pr-3">Materi</th><th className="pr-3">Rating</th><th className="pr-3">Kategori</th><th>Komentar</th>
            </tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id} className="border-b align-top">
                <td className="py-2 pr-2">{r.comment && <Checkbox checked={picked.includes(r.id)} onCheckedChange={() => toggle(r.id)} aria-label="Pilih komentar" />}</td>
                <td className="whitespace-nowrap py-2 pr-3">{new Date(r.created_at).toLocaleDateString("id-ID")}</td>
                <td className="pr-3 font-medium">{r.trainer_name}</td>
                <td className="pr-3 text-xs">{matsText(r) || "-"}</td>
                <td className="whitespace-nowrap pr-3">{rowRating(r) ? `★ ${fmt(rowRating(r))}` : "-"}</td>
                <td className="pr-3"><div className="flex flex-wrap gap-1">{evalCategories(r).map((c) => <Badge key={c} variant={r.sentiment === "positif" ? "default" : "destructive"}>{c}</Badge>)}</div></td>
                <td className="text-foreground/80">{r.comment ?? "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {empty && <p className="py-4 text-sm text-muted-foreground">Tidak ada evaluasi untuk filter ini.</p>}
      </CardContent>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus {picked.length} komentar?</AlertDialogTitle>
            <AlertDialogDescription>Hanya teks komentar yang dipilih yang dihapus. Rating dan data evaluasi lainnya tetap tersimpan.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={() => del.mutate()}>Ya, hapus</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
