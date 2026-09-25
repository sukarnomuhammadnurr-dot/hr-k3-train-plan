import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, FileSpreadsheet, FileText, Printer, UserRoundPen, History, AlertTriangle, Download, Loader2 } from "lucide-react";
import { TrainerAvatar, useSettings } from "@/lib/appearance";
import { PageHeader } from "@/components/AppLayout";
import { StatusBadge } from "@/components/StatusBadge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, historyQuery, scheduleSessionsQuery, schedulesQuery, trainersQuery } from "@/lib/queries";
import { exportExcel, exportPdf, exportWebViewPdf } from "@/lib/export";
import type { ScheduleSession } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/jadwal/$id")({
  head: () => ({
    meta: [
      { title: "Detail Jadwal — TrainPlan" },
      { name: "description", content: "Tabel jadwal training per hari dan kelas, edit pemateri, riwayat perubahan, dan ekspor." },
      { property: "og:title", content: "Detail Jadwal — TrainPlan" },
      { property: "og:description", content: "Tabel jadwal training per hari dan kelas, edit pemateri, riwayat perubahan, dan ekspor." },
    ],
  }),
  component: JadwalDetail,
});

function JadwalDetail() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const { data: schedules = [] } = useQuery(schedulesQuery);
  const schedule = schedules.find((s) => s.id === id);
  const { data: sessions = [], isLoading } = useQuery(scheduleSessionsQuery(id));
  const { data: trainers = [] } = useQuery(trainersQuery);
  const appSettings = useSettings();
  const { data: history = [] } = useQuery(historyQuery(id));
  const [editing, setEditing] = useState<ScheduleSession | null>(null);
  const [newTrainerId, setNewTrainerId] = useState<string>("");
  const [isExportingWebPdf, setIsExportingWebPdf] = useState(false);
  const exportPagesRef = useRef<Record<number, HTMLDivElement | null>>({});

  const days = [...new Set(sessions.map((s) => s.day_index))].sort((a, b) => a - b);
  const classes = [...new Set(sessions.map((s) => s.class_label))].sort();

  const replace = useMutation({
    mutationFn: async () => {
      if (!editing) return;
      const t = trainers.find((x) => x.id === newTrainerId);
      if (!t) throw new Error("Pilih pemateri pengganti");
      // Linked materials (Ketinggian -> Environmental) must always share a trainer
      const targets = editing.role_key === "ketinggian_env"
        ? sessions.filter((s) => s.day_index === editing.day_index && s.class_label === editing.class_label && s.role_key === "ketinggian_env")
        : [editing];
      const { error } = await supabase
        .from("schedule_sessions")
        .update({ trainer_id: t.id, trainer_name: t.name })
        .in("id", targets.map((x) => x.id));
      if (error) throw error;
      const oldName = editing.trainer_name ?? "Belum ditentukan";
      const { error: e2 } = await supabase.from("session_history").insert(
        targets.map((s) => ({
          schedule_id: id,
          session_id: s.id,
          session_date: s.session_date,
          class_label: s.class_label,
          material_name: s.material_name,
          old_trainer_name: s.trainer_name,
          new_trainer_name: t.name,
          note: `${oldName} diganti ${t.name}`,
        })),
      );
      if (e2) throw e2;
      return targets.length;
    },
    onSuccess: (n) => {
      qc.invalidateQueries({ queryKey: ["sessions"] });
      qc.invalidateQueries({ queryKey: ["history"] });
      toast.success(n && n > 1 ? "Pemateri diganti (termasuk materi lanjutan)" : "Pemateri berhasil diganti");
      setEditing(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const rows = sessions.map((s) => [
    formatDate(s.session_date),
    schedule && schedule.class_count > 1 ? `Kelas ${s.class_label}` : "Kelas A",
    `${s.start_time} – ${s.end_time}`,
    s.material_name,
    s.trainer_name ?? "-",
  ]);
  const head = ["Tanggal", "Kelas", "Jam", "Materi", "Pemateri"];
  const filename = (schedule?.title ?? "jadwal").replace(/[^\w-]+/g, "_");
  const perTrainer = trainers.map((t) => [t.name, sessions.filter((s) => s.trainer_id === t.id).length]);

  const onExcel = () =>
    exportExcel(filename, [
      { name: "Jadwal", rows: [head, ...rows] },
      { name: "Sesi per Trainer", rows: [["Trainer", "Jumlah Sesi"], ...perTrainer] },
      { name: "History", rows: [["Waktu", "Tanggal", "Materi", "Perubahan"], ...history.map((h) => [new Date(h.created_at).toLocaleString("id-ID"), h.session_date ?? "", h.material_name ?? "", h.note])] },
    ]);
  const onPdf = () =>
    exportPdf(filename, schedule?.title ?? "Jadwal", `${schedule?.days} hari · ${schedule?.class_count} kelas · mulai ${schedule ? formatDate(schedule.start_date) : ""}`, [
      { head, body: rows },
      { heading: "Jumlah Sesi per Trainer", head: ["Trainer", "Jumlah Sesi"], body: perTrainer },
    ]);
  const onWebPdf = async () => {
    setIsExportingWebPdf(true);
    try {
      const pages = days.map((day) => exportPagesRef.current[day]).filter((page): page is HTMLDivElement => Boolean(page));
      await exportWebViewPdf(filename, pages);
      toast.success("PDF tampilan web berhasil diunduh");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "PDF gagal dibuat");
    } finally {
      setIsExportingWebPdf(false);
    }
  };

  if (!isLoading && !schedule && schedules.length) return <p>Jadwal tidak ditemukan.</p>;

  return (
    <div>
      <Link to="/jadwal" className="no-print mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> Kembali ke daftar jadwal
      </Link>
      <PageHeader
        title={schedule?.title ?? "Jadwal"}
        description={schedule ? `${formatDate(schedule.start_date)} · ${schedule.days} hari · ${schedule.class_count} kelas` : undefined}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={onExcel} className="gap-2"><FileSpreadsheet className="h-4 w-4 text-success" /> Export Excel</Button>
            <Button variant="outline" size="sm" onClick={onPdf} className="gap-2"><FileText className="h-4 w-4 text-destructive" /> Export PDF</Button>
            <Button variant="outline" size="sm" onClick={onWebPdf} disabled={isExportingWebPdf || sessions.length === 0} className="gap-2">
              {isExportingWebPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4 text-primary" />}
              Download PDF Tampilan Web
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()} className="gap-2"><Printer className="h-4 w-4" /> Print Jadwal</Button>
          </>
        }
      />

      {sessions.some((s) => !s.trainer_id) && (
        <div className="no-print mb-4 flex items-center gap-2 rounded-lg border border-warning/50 bg-warning/15 px-4 py-3 text-sm">
          <AlertTriangle className="h-4 w-4 text-warning-foreground" />
          Ada sesi tanpa pemateri karena trainer aktif tidak mencukupi. Gunakan "Edit Pemateri" untuk mengisinya.
        </div>
      )}

      <div className="space-y-6">
        {days.map((d) => {
          const daySessions = sessions.filter((s) => s.day_index === d);
          const date = daySessions[0]?.session_date ?? "";
          return (
            <div key={d}>
              <div className="mb-2 flex items-center gap-3">
                <Badge className="rounded-md px-2.5 py-1 text-xs">Hari {d + 1}</Badge>
                <span className="font-semibold">{formatDate(date)}</span>
              </div>
              <div className={`grid gap-4 ${classes.length > 1 ? "xl:grid-cols-2" : ""}`}>
                {classes.map((c) => (
                  <Card key={c} className="shadow-card overflow-hidden border-0">
                    <CardHeader className="bg-primary-soft/60 py-3">
                      <CardTitle className="text-sm font-semibold text-primary-deep">Kelas {c}</CardTitle>
                    </CardHeader>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-32">Jam</TableHead>
                          <TableHead>Materi</TableHead>
                          <TableHead>Pemateri</TableHead>
                          <TableHead className="no-print w-36 text-right">Aksi</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {daySessions.filter((s) => s.class_label === c).map((s, i, arr) => {
                          const firstSiang = s.period === "siang" && arr[i - 1]?.period === "pagi";
                          return (
                            <TableRow key={s.id} className={firstSiang ? "border-t-2 border-t-primary/30" : ""}>
                              <TableCell className="font-mono text-xs">{s.start_time} – {s.end_time}</TableCell>
                              <TableCell className="font-medium">{s.material_name}</TableCell>
                              <TableCell>
                                {s.trainer_name ? (
                                  <span className="inline-flex items-center gap-2">
                                    <TrainerAvatar id={s.trainer_id} name={s.trainer_name} size={28} />
                                    {s.trainer_name}
                                  </span>
                                ) : (
                                  <span className="text-destructive">Belum ditentukan</span>
                                )}
                              </TableCell>
                              <TableCell className="no-print text-right">
                                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => { setEditing(s); setNewTrainerId(""); }}>
                                  <UserRoundPen className="h-3.5 w-3.5" /> Edit Pemateri
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </Card>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="pointer-events-none fixed left-[-12000px] top-0" aria-hidden="true">
        {days.map((d) => {
          const daySessions = sessions.filter((s) => s.day_index === d);
          const date = daySessions[0]?.session_date ?? "";
          return (
            <div
              key={`pdf-${d}`}
              ref={(node) => { exportPagesRef.current[d] = node; }}
              className="w-[1120px] bg-background p-8 text-foreground"
            >
              <div className="mb-6 overflow-hidden rounded-lg bg-primary-deep px-7 py-6 text-primary-foreground">
                <div className="flex items-center justify-between gap-8">
                  <div>
                    <div className="mb-3 flex items-center gap-3">
                      {appSettings?.logo_url ? <img src={appSettings.logo_url} alt="Logo" className="h-10 w-10 object-contain" /> : <span className="flex h-10 w-10 items-center justify-center rounded-md bg-primary-foreground text-sm font-bold text-primary-deep">TP</span>}
                      <div>
                        <p className="text-lg font-bold">TrainPlan</p>
                        <p className="text-xs text-primary-foreground/80">Training Scheduler K3 / HSE</p>
                      </div>
                    </div>
                    <h1 className="text-2xl font-bold">Jadwal Training</h1>
                    <p className="mt-1 text-sm text-primary-foreground/85">{schedule?.title ?? "Jadwal"}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold">{schedule ? `${schedule.days} hari · ${schedule.class_count} kelas` : ""}</p>
                    <p className="mt-1 text-xs text-primary-foreground/80">Mulai {schedule ? formatDate(schedule.start_date) : ""}</p>
                  </div>
                </div>
              </div>

              <div className="mb-3 flex items-center gap-3">
                <span className="rounded-md bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground">Hari {d + 1}</span>
                <span className="text-base font-bold">{formatDate(date)}</span>
              </div>

              <div className={`grid gap-4 ${classes.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
                {classes.map((c) => (
                  <div key={`pdf-${d}-${c}`} className="overflow-hidden rounded-lg border bg-card">
                    <div className="bg-primary-soft px-4 py-3 text-sm font-bold text-primary-deep">Kelas {c}</div>
                    <table className="w-full border-collapse text-left text-sm">
                      <thead className="bg-muted">
                        <tr className="border-b">
                          <th className="w-28 px-4 py-3 text-xs font-semibold">Jam</th>
                          <th className="px-4 py-3 text-xs font-semibold">Materi</th>
                          <th className="w-44 px-4 py-3 text-xs font-semibold">Pemateri</th>
                        </tr>
                      </thead>
                      <tbody>
                        {daySessions.filter((s) => s.class_label === c).map((s, i, arr) => {
                          const firstSiang = s.period === "siang" && arr[i - 1]?.period === "pagi";
                          return (
                            <tr key={`pdf-session-${s.id}`} className={`border-b last:border-b-0 ${firstSiang ? "border-t-2 border-t-primary/30" : ""}`}>
                              <td className="px-4 py-3 font-mono text-xs">{s.start_time} – {s.end_time}</td>
                              <td className="px-4 py-3 font-semibold">{s.material_name}</td>
                              <td className="px-4 py-3">
                                <span className="inline-flex items-center gap-2">
                                  {s.trainer_name && <TrainerAvatar id={s.trainer_id} name={s.trainer_name} size={26} />}
                                  <span>{s.trainer_name ?? "Belum ditentukan"}</span>
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex items-center justify-between border-t pt-3 text-[11px] text-muted-foreground">
                <span>Dokumen jadwal training perusahaan</span>
                <span>TrainPlan · Halaman {d + 1} dari {days.length}</span>
              </div>
            </div>
          );
        })}
      </div>

      <Card className="shadow-card mt-8 border-0">
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><History className="h-4 w-4 text-primary" /> History Perubahan Pemateri</CardTitle></CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada perubahan.</p>
          ) : (
            <ul className="divide-y">
              {history.map((h) => (
                <li key={h.id} className="flex flex-col gap-1 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <span className="font-medium">{h.note}</span>
                    <span className="text-muted-foreground"> · {h.material_name} · Kelas {h.class_label} · {h.session_date ? formatDate(h.session_date) : ""}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">{new Date(h.created_at).toLocaleString("id-ID")}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Pemateri</DialogTitle>
            <DialogDescription>
              {editing?.material_name} · Kelas {editing?.class_label} · {editing ? formatDate(editing.session_date) : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-lg bg-muted p-3 text-sm">
              <span className="text-muted-foreground">Pemateri saat ini: </span>
              <b>{editing?.trainer_name ?? "Belum ditentukan"}</b>
            </div>
            {editing?.role_key === "ketinggian_env" && (
              <p className="text-xs text-muted-foreground">Materi ini terhubung: pemateri Bekerja di Ketinggian &amp; Pengelasan dan Environmental akan diganti bersamaan.</p>
            )}
            <div className="space-y-1.5">
              <Label>Ganti menjadi</Label>
              <Select value={newTrainerId} onValueChange={setNewTrainerId}>
                <SelectTrigger><SelectValue placeholder="Pilih trainer pengganti" /></SelectTrigger>
                <SelectContent>
                  {trainers.filter((t) => t.id !== editing?.trainer_id).map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      <span className="flex items-center gap-2"><TrainerAvatar id={t.id} name={t.name} size={22} />{t.name} <StatusBadge status={t.status} /></span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button className="w-full" disabled={!newTrainerId || replace.isPending} onClick={() => replace.mutate()}>Simpan Perubahan</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
