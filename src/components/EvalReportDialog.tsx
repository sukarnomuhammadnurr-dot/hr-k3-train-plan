import { useMemo, useRef, useState } from "react";
import { FileSpreadsheet, FileText, Loader2, Star } from "lucide-react";
import { toast } from "sonner";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AppLogo } from "@/components/AppLayout";
import { Avatar, useSettings } from "@/lib/appearance";
import { ASPECTS, COMMENT_CATS, aspectsOf, evalCategories, evalMaterials } from "@/lib/evaluation";
import { exportExcel, exportLongPdf } from "@/lib/export";
import type { Trainer } from "@/lib/types";

export const MONTHS = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];

export type EvalRow = {
  id: string; created_at: string; trainer_id: string | null; trainer_name: string; sentiment: string; category: string;
  categories?: string[] | null; comment: string | null; rating: number | null; material_name: string | null;
  materials?: string[] | null; aspects?: unknown;
};

const avgOf = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const fmt = (n: number) => (n ? n.toFixed(1) : "-");

export const rowRating = (r: EvalRow) => {
  const v = Object.values(aspectsOf(r)).filter((x): x is number => !!x);
  return v.length ? avgOf(v) : r.rating ?? 0;
};

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  rows: EvalRow[];
  trainers: Trainer[];
  monthly?: boolean;
  periodLabel?: string;
};

export function EvalReportDialog({ open, onOpenChange, rows, trainers, monthly, periodLabel }: Props) {
  const company = useSettings();
  const [sel, setSel] = useState<string[]>([]); // kosong = semua trainer sesuai data aktif
  const [busy, setBusy] = useState(false);
  const pagesRef = useRef<HTMLDivElement>(null);

  const list = useMemo(
    () => trainers.filter((t) => rows.some((r) => r.trainer_id === t.id) || (t.name !== "HSE Compliance" && !monthly)),
    [trainers, rows, monthly],
  );

  const filtered = useMemo(
    () => (sel.length && !monthly ? rows.filter((r) => sel.includes(r.trainer_id ?? "")) : rows),
    [rows, sel, monthly],
  );

  const period = periodLabel || `${MONTHS[new Date().getMonth()]} ${new Date().getFullYear()}`;

  const sections = useMemo(() => {
    const chosen = sel.length && !monthly ? list.filter((t) => sel.includes(t.id)) : list;
    return chosen
      .map((t) => {
        const rs = filtered.filter((r) => r.trainer_id === t.id);
        const pos = rs.filter((r) => r.sentiment === "positif").length;
        const ratings = rs.map(rowRating).filter(Boolean);
        const byDate = new Map<string, { date: string; jumlah: number; rs: number[] }>();
        for (const r of rs) {
          const k = r.created_at.slice(0, 10);
          const e = byDate.get(k) ?? { date: k, jumlah: 0, rs: [] };
          e.jumlah++;
          const v = rowRating(r);
          if (v) e.rs.push(v);
          byDate.set(k, e);
        }
        const aspects = ASPECTS.map((a) => {
          const v = rs.map((r) => aspectsOf(r)[a.key]).filter((x): x is number => !!x);
          return { name: a.label, rating: +avgOf(v).toFixed(2) };
        });
        const catCount = COMMENT_CATS.map((c) => ({
          name: c,
          jumlah: rs.filter((r) => evalCategories(r).includes(c)).length,
        })).filter((c) => c.jumlah);
        return {
          t,
          rs,
          pos,
          neg: rs.length - pos,
          avg: avgOf(ratings),
          aspects,
          catCount,
          trend: [...byDate.values()]
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((e) => ({ date: e.date.slice(5), jumlah: e.jumlah, rating: +avgOf(e.rs).toFixed(2) })),
        };
      })
      .filter((s) => s.rs.length || (sel.length && !monthly));
  }, [filtered, sel, list, monthly]);

  const overview = sections.map((s) => ({
    name: s.t.name,
    evaluasi: s.rs.length,
    rating: +s.avg.toFixed(2),
    positif: s.pos,
    negatif: s.neg,
  }));

  const title =
    sel.length === 1
      ? `Laporan Evaluasi Trainer — ${sections[0]?.t.name ?? ""}`
      : monthly
      ? `Laporan Evaluasi Bulanan — ${period}`
      : "Laporan Evaluasi Trainer";

  const fname = `Laporan_Evaluasi_${period.replace(/\s+/g, "_")}`;

  const onPdf = async () => {
    const nodes = [...(pagesRef.current?.querySelectorAll<HTMLElement>("[data-report-page]") ?? [])];
    setBusy(true);
    try {
      await exportLongPdf(fname, nodes);
    } catch {
      toast.error("Gagal membuat PDF");
    } finally {
      setBusy(false);
    }
  };

  const onExcel = () =>
    exportExcel(fname, [
      {
        name: "Ringkasan Evaluasi",
        rows: [
          ["Nama Trainer", "Jumlah Evaluasi", "Rating Rata-rata", "Jumlah Positif", "Jumlah Negatif"],
          ...sections.map((s) => [s.t.name, s.rs.length, fmt(s.avg), s.pos, s.neg]),
        ],
      },
      {
        name: "Detail Komentar",
        rows: [
          ["Nama Trainer", "Materi", "Kategori Komentar", "Jenis", "Komentar Peserta", "Rating", "Tanggal"],
          ...sections.flatMap((s) =>
            s.rs.map((r) => [
              s.t.name,
              evalMaterials(r).join(", "),
              evalCategories(r).join(", "),
              r.sentiment,
              r.comment ?? "",
              fmt(rowRating(r)),
              new Date(r.created_at).toLocaleDateString("id-ID"),
            ]),
          ),
        ],
      },
    ]);

  const toggle = (id: string) => setSel((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto">
        <DialogHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pr-6">
          <div>
            <DialogTitle>{monthly ? "Laporan Evaluasi Bulanan" : "Download Laporan Evaluasi"}</DialogTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {monthly ? `Periode: ${period}` : `Mengikuti filter aktif halaman (${period} · ${filtered.length} data)`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button className="gap-2" disabled={busy || filtered.length === 0} onClick={onPdf}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />} Download PDF
            </Button>
            <Button variant="outline" className="gap-2" disabled={filtered.length === 0} onClick={onExcel}>
              <FileSpreadsheet className="h-4 w-4" /> Download Excel
            </Button>
          </div>
        </DialogHeader>

        {/* Chip pilih trainer cepat (1 klik, tanpa modal tambahan) */}
        {!monthly && list.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border bg-muted/30 px-3 py-2">
            <span className="mr-1 text-xs font-medium text-muted-foreground">Trainer:</span>
            <button
              type="button"
              onClick={() => setSel([])}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                sel.length === 0 ? "bg-primary text-primary-foreground" : "bg-background text-foreground hover:bg-muted"
              }`}
            >
              Semua ({list.length})
            </button>
            {list.map((t) => {
              const active = sel.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => toggle(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                    active ? "border-primary bg-primary text-primary-foreground" : "bg-background text-foreground hover:bg-muted"
                  }`}
                >
                  <Avatar name={t.name} photo={t.photo_url} size={16} />
                  {t.name}
                </button>
              );
            })}
          </div>
        )}

        <div className="overflow-x-auto rounded-lg border bg-muted/40 p-3">
          <div ref={pagesRef} className="mx-auto w-[760px] space-y-4">
            <div data-report-page className="space-y-4 bg-background p-6">
              <div className="flex items-center gap-4 border-b-2 border-primary pb-4">
                <AppLogo className="h-14 w-14" />
                <div className="flex-1">
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {company?.name ?? "TrainPlan"}{company?.address ? ` · ${company.address}` : ""}
                  </div>
                  <h2 className="text-xl font-bold text-primary">{title}</h2>
                  <div className="text-sm text-muted-foreground">Periode: {period} · Dibuat {new Date().toLocaleDateString("id-ID")}</div>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-3">
                {[
                  ["Total evaluasi", filtered.length],
                  ["Positif", filtered.filter((r) => r.sentiment === "positif").length],
                  ["Negatif", filtered.filter((r) => r.sentiment !== "positif").length],
                  ["Rating rata-rata", `${fmt(avgOf(filtered.map(rowRating).filter(Boolean)))} / 5`],
                ].map(([l, v]) => (
                  <div key={l} className="rounded-lg bg-primary-soft p-3">
                    <div className="text-[11px] text-muted-foreground">{l}</div>
                    <div className="text-lg font-bold text-primary">{v}</div>
                  </div>
                ))}
              </div>
              {overview.length > 1 && (
                <div>
                  <div className="mb-1 text-sm font-semibold">Grafik Kinerja Trainer</div>
                  <BarChart width={710} height={220} data={overview}>
                    <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" fontSize={10} /><YAxis yAxisId="l" allowDecimals={false} fontSize={10} /><YAxis yAxisId="r" orientation="right" domain={[0, 5]} fontSize={10} /><Tooltip /><Legend />
                    <Bar yAxisId="l" dataKey="evaluasi" name="Jumlah evaluasi" fill="var(--chart-1)" isAnimationActive={false} />
                    <Bar yAxisId="r" dataKey="rating" name="Rating" fill="var(--warning)" isAnimationActive={false} />
                  </BarChart>
                </div>
              )}
              {sections.length === 0 && <p className="text-sm text-muted-foreground">Tidak ada evaluasi pada periode/filter ini.</p>}
            </div>

            {sections.map((s) => (
              <div key={s.t.id} data-report-page className="space-y-4 bg-background p-6">
                <div className="flex items-center gap-3 border-b pb-3">
                  <Avatar name={s.t.name} photo={s.t.photo_url} size={52} />
                  <div className="flex-1">
                    <div className="text-lg font-bold">{s.t.name}</div>
                    <div className="text-xs text-muted-foreground">Status: {s.t.status} · Periode: {period}</div>
                  </div>
                  <div className="text-right text-sm"><Star className="inline h-4 w-4 fill-warning text-warning" /> <b>{fmt(s.avg)}</b> / 5</div>
                </div>
                <div className="grid grid-cols-4 gap-3">
                  {[["Total evaluasi", s.rs.length], ["Positif", s.pos], ["Negatif", s.neg], ["Rating rata-rata", fmt(s.avg)]].map(([l, v]) => (
                    <div key={l} className="rounded-lg border p-2"><div className="text-[11px] text-muted-foreground">{l}</div><div className="font-bold text-primary">{v}</div></div>
                  ))}
                </div>
                {s.rs.length > 0 && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="text-xs font-semibold">Positif vs Negatif</div>
                      <BarChart width={345} height={170} data={[{ name: "Komentar", positif: s.pos, negatif: s.neg }]}>
                        <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" fontSize={10} /><YAxis allowDecimals={false} fontSize={10} /><Legend />
                        <Bar dataKey="positif" fill="var(--success)" isAnimationActive={false} /><Bar dataKey="negatif" fill="var(--destructive)" isAnimationActive={false} />
                      </BarChart>
                    </div>
                    <div>
                      <div className="text-xs font-semibold">Rating per Aspek</div>
                      <BarChart width={345} height={170} data={s.aspects} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" /><XAxis type="number" domain={[0, 5]} fontSize={10} /><YAxis type="category" dataKey="name" width={120} fontSize={9} />
                        <Bar dataKey="rating" fill="var(--warning)" isAnimationActive={false} />
                      </BarChart>
                    </div>
                    <div>
                      <div className="text-xs font-semibold">Perkembangan Evaluasi per Tanggal</div>
                      <LineChart width={345} height={170} data={s.trend}>
                        <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" fontSize={10} /><YAxis allowDecimals={false} fontSize={10} /><Legend />
                        <Line dataKey="jumlah" stroke="var(--chart-1)" isAnimationActive={false} /><Line dataKey="rating" stroke="var(--warning)" isAnimationActive={false} />
                      </LineChart>
                    </div>
                    <div>
                      <div className="text-xs font-semibold">Kategori Komentar</div>
                      <BarChart width={345} height={170} data={s.catCount} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" /><XAxis type="number" allowDecimals={false} fontSize={10} /><YAxis type="category" dataKey="name" width={120} fontSize={9} />
                        <Bar dataKey="jumlah" fill="var(--chart-2)" isAnimationActive={false} />
                      </BarChart>
                    </div>
                  </div>
                )}
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="bg-primary text-left text-primary-foreground">
                      <th className="p-1.5">Tanggal</th><th className="p-1.5">Materi</th><th className="p-1.5">Kategori</th><th className="p-1.5">Jenis</th><th className="p-1.5">Komentar</th><th className="p-1.5">Rating</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.rs.map((r, i) => (
                      <tr key={r.id} className={i % 2 ? "bg-primary-soft" : ""}>
                        <td className="whitespace-nowrap p-1.5 align-top">{new Date(r.created_at).toLocaleDateString("id-ID")}</td>
                        <td className="p-1.5 align-top">{evalMaterials(r).join(", ") || "-"}</td>
                        <td className="p-1.5 align-top">{evalCategories(r).join(", ")}</td>
                        <td className="p-1.5 align-top">{r.sentiment === "positif" ? "Positif" : "Negatif"}</td>
                        <td className="p-1.5 align-top">{r.comment ?? "-"}</td>
                        <td className="whitespace-nowrap p-1.5 align-top">{fmt(rowRating(r))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
