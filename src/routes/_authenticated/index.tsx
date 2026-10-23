import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Users, CalendarDays, Layers, Clock, Trophy, ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/AppLayout";
import { GenerateScheduleDialog } from "@/components/GenerateScheduleDialog";
import { StatusBadge } from "@/components/StatusBadge";
import { allSessionsQuery, schedulesQuery, trainersQuery, formatDate } from "@/lib/queries";
import { TrainerAvatar, useSettings } from "@/lib/appearance";
import { useUserRole } from "@/hooks/useUserRole";
import bannerAsset from "@/assets/training-banner.jpg.asset.json";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: "Dashboard — TrainPlan Training Scheduler" },
      { name: "description", content: "Ringkasan jadwal training K3/HSE, trainer aktif, dan statistik sesi." },
      { property: "og:title", content: "Dashboard — TrainPlan Training Scheduler" },
      { property: "og:description", content: "Ringkasan jadwal training K3/HSE, trainer aktif, dan statistik sesi." },
    ],
  }),
  component: Dashboard,
});

function StatCard({ icon: Icon, label, value, hint }: { icon: typeof Users; label: string; value: string | number; hint: string }) {
  return (
    <Card className="shadow-card border-0">
      <CardContent className="flex items-center gap-4 p-5">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <Icon className="h-6 w-6" />
        </div>
        <div className="min-w-0">
          <div className="text-sm text-muted-foreground">{label}</div>
          <div className="text-2xl font-bold">{value}</div>
          <div className="truncate text-xs text-muted-foreground">{hint}</div>
        </div>
      </CardContent>
    </Card>
  );
}

function Dashboard() {
  const { data: user } = useUserRole();
  const isTrainer = user?.role === "trainer";
  const trainerId = user?.trainerId;

  const { data: allTrainers = [] } = useQuery(trainersQuery);
  const { data: allSchedules = [] } = useQuery(schedulesQuery);
  const { data: allSessions = [] } = useQuery(allSessionsQuery);
  const settings = useSettings();

  // 🔑 FILTER DATA KALAU TRAINER
  const trainers = isTrainer ? allTrainers.filter(t => t.id === trainerId) : allTrainers;
  const sessions = isTrainer ? allSessions.filter(s => s.trainer_id === trainerId) : allSessions;
  const schedules = allSchedules; // Jadwal global tetap ditampilin biar tau konteksnya

  const today = new Date().toISOString().slice(0, 10);
  const todaySessions = sessions.filter((s) => s.session_date === today && s.trainer_id);
  const totalClasses = schedules.reduce((a, s) => a + s.class_count, 0);
  const activeSchedules = schedules.filter((s) => {
    const end = new Date(s.start_date + "T00:00:00");
    end.setDate(end.getDate() + s.days - 1);
    return s.start_date <= today && end.toISOString().slice(0, 10) >= today;
  });

  const perTrainer = trainers
    .map((t) => ({ ...t, count: sessions.filter((s) => s.trainer_id === t.id).length }))
    .sort((a, b) => b.count - a.count);
  const max = perTrainer[0]?.count || 1;
  const top = perTrainer[0];

  return (
    <div>
      <PageHeader 
        title={isTrainer ? "Dashboard Saya" : "Dashboard"} 
        description={isTrainer ? "Ringkasan jadwal dan performa training Anda." : "Ringkasan manajemen jadwal training K3/HSE"} 
      />

      {/* Banner Hero: Sembunyikan tombol buat trainer */}
      <div
        className="relative mb-6 flex flex-col gap-5 overflow-hidden rounded-2xl p-6 text-primary-foreground shadow-lg md:flex-row md:items-center md:justify-between md:p-8"
        style={{
          backgroundImage: `linear-gradient(105deg, color-mix(in oklab, var(--primary) 96%, transparent) 0%, color-mix(in oklab, var(--primary) 82%, transparent) 45%, color-mix(in oklab, var(--primary) 55%, transparent) 100%), linear-gradient(180deg, color-mix(in oklab, var(--foreground) 30%, transparent), color-mix(in oklab, var(--foreground) 45%, transparent)), url("${settings?.cover_url ?? bannerAsset.url}")`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div className="relative z-10" style={{ textShadow: "0 1px 8px rgba(0,0,0,0.35)" }}>
          <div className="text-xs font-semibold uppercase tracking-widest opacity-80">TrainPlan</div>
          <h2 className="mt-1 text-2xl font-bold md:text-3xl">{isTrainer ? "Jadwal Training Anda" : "Manajemen Jadwal Training"}</h2>
          <p className="mt-2 max-w-xl text-sm opacity-90">
            {isTrainer 
              ? "Lihat jadwal mengajar Anda dan pantau hasil evaluasi dari peserta."
              : "Susun jadwal harian secara otomatis dengan rotasi trainer round robin yang adil dan seimbang."}
          </p>
        </div>
        
        {/* Tombol Buat Jadwal cuma buat Admin */}
        {!isTrainer && (
          <div className="relative z-10">
            <GenerateScheduleDialog
              trigger={
                <Button size="lg" variant="secondary" className="gap-2 font-semibold shadow-lg">
                  Buat Jadwal Otomatis <ArrowRight className="h-4 w-4" />
                </Button>
              }
            />
          </div>
        )}
      </div>

      {/* Card Statistik */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isTrainer ? (
          <>
            <StatCard icon={CalendarDays} label="Jadwal Aktif" value={activeSchedules.length} hint="Jadwal sedang berjalan" />
            <StatCard icon={Clock} label="Sesi Anda Hari Ini" value={todaySessions.length} hint={`Hari ini, ${formatDate(today)}`} />
            <StatCard icon={Layers} label="Total Sesi Anda" value={sessions.length} hint="Sepanjang waktu" />
            <StatCard icon={Trophy} label="Total Kelas" value={totalClasses} hint="Seluruh perusahaan" />
          </>
        ) : (
          <>
            <StatCard icon={Users} label="Total Trainer" value={trainers.length} hint={`${trainers.filter((t) => t.status === "Aktif").length} aktif`} />
            <StatCard icon={Layers} label="Jumlah Kelas" value={totalClasses} hint={`${activeSchedules.length} jadwal sedang berjalan`} />
            <StatCard icon={Clock} label="Total Sesi Trainer / Hari" value={todaySessions.length} hint={`Hari ini, ${formatDate(today)}`} />
            <StatCard icon={CalendarDays} label="Jumlah Jadwal Dibuat" value={schedules.length} hint={`${sessions.length} total sesi tercatat`} />
          </>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="shadow-card border-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><Trophy className="h-4 w-4 text-warning" /> {isTrainer ? "Performa Anda" : "Trainer Terbanyak Mengisi Materi"}</CardTitle>
          </CardHeader>
          <CardContent>
            {top && top.count > 0 ? (
              <div className="rounded-xl bg-primary-soft p-5 text-center">
                <TrainerAvatar name={top.name} size={56} className="mx-auto mb-3" />
                <div className="text-lg font-bold">{top.name}</div>
                <div className="text-sm text-muted-foreground">{top.count} sesi</div>
                <div className="mt-2"><StatusBadge status={top.status} /></div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Belum ada data sesi.</p>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-card border-0">
          <CardHeader><CardTitle className="text-base">{isTrainer ? "Sesi Anda" : "Jumlah Sesi per Trainer"}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {perTrainer.map((t) => (
              <div key={t.id}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="flex items-center gap-2 font-medium"><TrainerAvatar name={t.name} size={28} />{t.name}</span>
                  <span className="text-muted-foreground">{t.count} sesi</span>
                </div>
                <Progress value={(t.count / max) * 100} className="h-2" />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="shadow-card border-0">
          <CardHeader><CardTitle className="text-base">Statistik Training Berjalan</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {activeSchedules.length === 0 && <p className="text-sm text-muted-foreground">Tidak ada training yang berjalan hari ini.</p>}
            {activeSchedules.map((s) => {
              const ss = sessions.filter((x) => x.schedule_id === s.id);
              const done = ss.filter((x) => x.session_date < today).length;
              return (
                <Link key={s.id} to="/jadwal/$id" params={{ id: s.id }} className="block rounded-lg border p-3 transition-colors hover:bg-accent">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{s.title}</span>
                    <span className="text-xs text-muted-foreground">{s.class_count} kelas</span>
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">{formatDate(s.start_date)} · {s.days} hari</div>
                  <Progress value={ss.length ? (done / ss.length) * 100 : 0} className="mt-2 h-1.5" />
                </Link>
              );
            })}
            {!isTrainer && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                {trainers.filter((t) => t.status !== "Aktif").map((t) => (
                  <div key={t.id} className="flex items-center justify-between rounded-md bg-muted px-2 py-1.5 text-xs">
                    <TrainerAvatar name={t.name} size={22} /><span className="truncate">{t.name}</span>
                    <StatusBadge status={t.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
