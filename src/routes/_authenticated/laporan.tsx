import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { FileSpreadsheet, FileText, Printer } from "lucide-react";
import { TrainerAvatar } from "@/lib/appearance";
import { PageHeader } from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { allSessionsQuery, formatDate, historyQuery, schedulesQuery, trainersQuery } from "@/lib/queries";
import { exportExcel, exportPdf } from "@/lib/export";
import { useUserRole } from "@/hooks/useUserRole";

export const Route = createFileRoute("/_authenticated/laporan")({
  head: () => ({
    meta: [
      { title: "Laporan — TrainPlan" },
      { name: "description", content: "Laporan rekap sesi trainer, materi yang diampu, dan riwayat penggantian pemateri." },
    ],
  }),
  component: LaporanPage,
});

function LaporanPage() {
  const { data: user } = useUserRole();
  const isTrainer = user?.role === "trainer";
  const trainerId = user?.trainerId;

  const now = new Date();
  const [from, setFrom] = useState(new Date(now.getFullYear(), now.getMonth(), 1).toLocaleDateString("sv-SE"));
  const [to, setTo] = useState(new Date(now.getFullYear(), now.getMonth() + 1, 0).toLocaleDateString("sv-SE"));
  
  const { data: allTrainers = [] } = useQuery(trainersQuery);
  const { data: allSessions = [] } = useQuery(allSessionsQuery);
  const { data: schedules = [] } = useQuery(schedulesQuery);
  const { data: allHistory = [] } = useQuery(historyQuery());

  // 🔑 Filter data kalau trainer
  const trainers = isTrainer ? allTrainers.filter(t => t.id === trainerId) : allTrainers;
  const sessions = isTrainer ? allSessions.filter(s => s.trainer_id === trainerId) : allSessions;
  const history = isTrainer ? allHistory.filter(h => h.trainer_id === trainerId) : allHistory; 

  const inRange = sessions.filter((s) => s.session_date >= from && s.session_date <= to && s.trainer_id);
  const materialNames = [...new Set(sessions.map((s) => s.material_name))];
  const recap = trainers.map((t) => {
    const mine = inRange.filter((s) => s.trainer_id === t.id);
    return {
      name: t.name,
      status: t.status,
      total: mine.length,
      days: new Set(mine.map((s) => s.session_date)).size,
      byMaterial: materialNames.map((m) => mine.filter((s) => s.material_name === m).length),
    };
  });
  const histRange = history.filter((h) => !h.session_date || (h.session_date >= from && h.session_date <= to));
  const period = `${formatDate(from)} – ${formatDate(to)}`;
  const filename = `laporan_${isTrainer ? "saya_" : ""}${from}_${to}`;

  const recapHead = ["Trainer", "Status", "Total Sesi", "Hari Mengajar", ...materialNames];
  const recapRows = recap.map((r) => [r.name, r.status, r.total, r.days, ...r.byMaterial]);
  const histHead = ["Tanggal", "Kelas", "Materi", "Perubahan", "Dicatat"];
  const histRows = histRange.map((h) => [h.session_date ? formatDate(h.session_date) : "-", h.class_label ?? "-", h.material_name ?? "-", h.note, new Date(h.created_at).toLocaleString("id-ID")]);
  const schedRows = schedules.map((s) => [s.title, formatDate(s.start_date), s.days, s.class_count, allSessions.filter((x) => x.schedule_id === s.id).length]);

  return (
    <div>
      <PageHeader
        title={isTrainer ? "Laporan Saya" : "Laporan"}
        description={isTrainer ? "Rekap kinerja Anda dan riwayat penggantian pemateri." : "Rekap kinerja trainer, jadwal, dan riwayat penggantian pemateri."}
        actions={
          <>
            <Button variant="outline" size="sm" className="gap-2" onClick={() => exportExcel(filename, [
              { name: "Rekap Trainer", rows: [recapHead, ...recapRows] },
              { name: "Jadwal", rows: [["Judul", "Mulai", "Hari", "Kelas", "Sesi"], ...schedRows] },
              { name: "History", rows: [histHead, ...histRows] },
            ])}><FileSpreadsheet className="h-4 w-4 text-success" /> Export Excel</Button>
            <Button variant="outline" size="sm" className="gap-2" onClick={() => exportPdf(filename, isTrainer ? "Laporan Kinerja Saya" : "Laporan Kinerja Trainer", period, [
              { heading: "Rekap Trainer", head: recapHead, body: recapRows },
              { heading: "Daftar Jadwal", head: ["Judul", "Mulai", "Hari", "Kelas", "Sesi"], body: schedRows },
              { heading: "History Perubahan Pemateri", head: histHead, body: histRows },
            ])}><FileText className="h-4 w-4 text-destructive" /> Export PDF</Button>
            <Button variant="outline" size="sm" className="gap-2" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print</Button>
          </>
        }
      />

      <Card className="shadow-card no-print mb-4 border-0">
        <CardContent className="flex flex-wrap items-end gap-4 p-4">
          <div className="space-y-1.5"><Label>Dari tanggal</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Sampai tanggal</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          <div className="text-sm text-muted-foreground">{inRange.length} sesi dalam periode</div>
        </CardContent>
      </Card>

      <Card className="shadow-card mb-4 overflow-hidden border-0">
        <CardHeader><CardTitle className="text-base">{isTrainer ? "Rekap Sesi Anda" : "Rekap Sesi Trainer"} · {period}</CardTitle></CardHeader>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-primary-soft/60 hover:bg-primary-soft/60">
                {recapHead.map((h) => <TableHead key={h} className="whitespace-nowrap">{h}</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {recap.map((r) => (
                <TableRow key={r.name}>
                  <TableCell className="font-medium"><span className="flex items-center gap-3"><TrainerAvatar name={r.name} size={40} />{r.name}</span></TableCell>
                  <TableCell>{r.status}</TableCell>
                  <TableCell className="font-semibold">{r.total}</TableCell>
                  <TableCell>{r.days}</TableCell>
                  {r.byMaterial.map((n, i) => <TableCell key={i}>{n}</TableCell>)}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="shadow-card overflow-hidden border-0">
          <CardHeader><CardTitle className="text-base">Daftar Jadwal</CardTitle></CardHeader>
          <Table>
            <TableHeader><TableRow><TableHead>Judul</TableHead><TableHead>Mulai</TableHead><TableHead>Hari</TableHead><TableHead>Kelas</TableHead><TableHead>Sesi</TableHead></TableRow></TableHeader>
            <TableBody>
              {schedules.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Belum ada jadwal</TableCell></TableRow>}
              {schedules.map((s) => (
                <TableRow key={s.id}>
                  <TableCell><Link to="/jadwal/$id" params={{ id: s.id }} className="font-medium text-primary hover:underline">{s.title}</Link></TableCell>
                  <TableCell>{formatDate(s.start_date)}</TableCell>
                  <TableCell>{s.days}</TableCell>
                  <TableCell>{s.class_count}</TableCell>
                  <TableCell>{allSessions.filter((x) => x.schedule_id === s.id).length}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
        <Card className="shadow-card overflow-hidden border-0">
          <CardHeader><CardTitle className="text-base">History Perubahan Pemateri</CardTitle></CardHeader>
          <Table>
            <TableHeader><TableRow><TableHead>Tanggal</TableHead><TableHead>Materi</TableHead><TableHead>Perubahan</TableHead></TableRow></TableHeader>
            <TableBody>
              {histRange.length === 0 && <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground">Belum ada perubahan</TableCell></TableRow>}
              {histRange.slice(0, 50).map((h) => (
                <TableRow key={h.id}>
                  <TableCell className="whitespace-nowrap">{h.session_date ? formatDate(h.session_date) : "-"}</TableCell>
                  <TableCell>{h.material_name}</TableCell>
                  <TableCell>{h.note}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>
    </div>
  );
}
