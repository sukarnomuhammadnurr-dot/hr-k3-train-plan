import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Users, CalendarDays, Layers, Clock, Trophy, ArrowRight, CalendarCheck2 } from "lucide-react";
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

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Users;
  label: string;
  value: string | number;
  hint: string;
}) {
  return (
    <Card className="group hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md transition-all duration-200">
      <CardContent className="flex items-center gap-4 p-5">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-primary-foreground">
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-muted-foreground">{label}</div>
          <div className="mt-0.5 text-2xl font-bold tracking-tight tabular-nums text-foreground">
            {value}
          </div>
          <div className="mt-0.5 truncate text-xs text-muted-foreground/85">{hint}</div>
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

  const trainers = isTrainer ? allTrainers.filter((t) => t.id === trainerId) : allTrainers;
  const sessions = isTrainer ? allSessions.filter((s) => s.trainer_id === trainerId) : allSessions;
  const schedules = allSchedules;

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
        description={
          isTrainer
            ? "Ringkasan jadwal dan performa training Anda."
            : "Ringkasan manajemen jadwal training K3/HSE"
        }
      />

      {/* Banner Hero */}
      <div
        className="relative mb-6 flex flex-col gap-5 overflow-hidden rounded-2xl p-6 text-primary-foreground shadow-lg ring-1 ring-white/10 md:flex-row md:items-center md:justify-between md:p-8"
        style={{
          backgroundImage: `linear-gradient(105deg, color-mix(in oklab, var(--primary) 96%, transparent) 0%, color-mix(in oklab, var(--primary) 84%, transparent) 48%, color-mix(in oklab, var(--primary) 58%, transparent) 100%), linear-gradient(180deg, color-mix(in oklab, var(--foreground) 25%, transparent), color-mix(in oklab, var(--foreground) 40%, transparent)), url("${settings?.cover_url ?? bannerAsset.url}")`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div className="relative z-10" style={{ textShadow: "0 1px 8px rgba(0,0,0,0.3)" }}>
          <span className="inline-flex items-center rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-widest text-white/95 backdrop-blur-sm">
            TrainPlan · K3 / HSE
          </span>
          <h2 className="mt-2.5 text-2xl font-bold tracking-tight md:text-3xl">
            {isTrainer ? "Jadwal Training Anda" : "Manajemen Jadwal Training"}
          </h2>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-white/90">
            {isTrainer
              ? "Lihat jadwal mengajar Anda dan pantau hasil evaluasi dari peserta."
              : "Susun jadwal harian secara otomatis dengan rotasi trainer round robin yang adil dan seimbang."}
          </p>
        </div>

        {!isTrainer && (
          <div className="relative z-10 shrink-0">
            <GenerateScheduleDialog
              trigger={
                <Button
                  size="lg"
                  variant="secondary"
                  className="gap-2 rounded-xl bg-white px-5 font-semibold text-primary shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/95 hover:shadow-lg active:scale-[0.98]"
                >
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
            <StatCard
              icon={CalendarDays}
              label="Jadwal Aktif"
              value={activeSchedules.length}
              hint="Jadwal sedang berjalan"
            />
            <StatCard
              icon={Clock}
              label="Sesi Anda Hari Ini"
              value={todaySessions.length}
              hint={`Hari ini, ${formatDate(today)}`}
            />
            <StatCard
              icon={Layers}
              label="Total Sesi Anda"
              value={sessions.length}
              hint="Sepanjang waktu"
            />
            <StatCard
              icon={Trophy}
              label="Total Kelas"
              value={totalClasses}
              hint="Seluruh perusahaan"
            />
          </>
        ) : (
          <>
            <StatCard
              icon={Users}
              label="Total Trainer"
              value={trainers.length}
              hint={`${trainers.filter((t) => t.status === "Aktif").length} aktif`}
            />
            <StatCard
              icon={Layers}
              label="Jumlah Kelas"
              value={totalClasses}
              hint={`${activeSchedules.length} jadwal sedang berjalan`}
            />
            <StatCard
              icon={Clock}
              label="Total Sesi Trainer / Hari"
              value={todaySessions.length}
              hint={`Hari ini, ${formatDate(today)}`}
            />
            <StatCard
              icon={CalendarDays}
              label="Jumlah Jadwal Dibuat"
              value={schedules.length}
              hint={`${sessions.length} total sesi tercatat`}
            />
          </>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Card Top Performer */}
        <Card className="flex flex-col">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-warning/15 text-warning">
                <Trophy className="h-4 w-4" />
              </span>
              {isTrainer ? "Performa Anda" : "Trainer Terbanyak Mengisi Materi"}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col">
            {top && top.count > 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-primary/10 bg-primary-soft/75 p-6 text-center">
                <div className="rounded-full p-1 ring-2 ring-primary/20">
                  <TrainerAvatar name={top.name} size={64} />
                </div>
                <div className="mt-3 text-lg font-bold tracking-tight text-foreground">
                  {top.name}
                </div>
                <div className="mt-0.5 text-sm font-medium tabular-nums text-muted-foreground">
                  {top.count} sesi tercatat
                </div>
                <div className="mt-3">
                  <StatusBadge status={top.status} />
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border p-6 text-center">
                <Trophy className="h-8 w-8 text-muted-foreground/40" />
                <p className="mt-2 text-sm text-muted-foreground">Belum ada data sesi.</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Card Jumlah Sesi per Trainer */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base">
              {isTrainer ? "Sesi Anda" : "Jumlah Sesi per Trainer"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3.5">
            {perTrainer.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada data trainer.</p>
            ) : (
              perTrainer.map((t) => (
                <div key={t.id} className="group">
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="flex min-w-0 items-center gap-2.5 font-medium text-foreground">
                      <TrainerAvatar name={t.name} size={26} />
                      <span className="truncate">{t.name}</span>
                    </span>
                    <span className="shrink-0 pl-2 text-xs font-medium tabular-nums text-muted-foreground">
                      {t.count} sesi
                    </span>
                  </div>
                  <Progress value={(t.count / max) * 100} className="h-2" />
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Card Statistik Training Berjalan */}
        <Card className="flex flex-col">
          <CardHeader className="pb-4">
            <CardTitle className="text-base">Statistik Training Berjalan</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col space-y-3">
            {activeSchedules.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border p-6 text-center">
                <CalendarCheck2 className="h-8 w-8 text-muted-foreground/40" />
                <p className="mt-2 text-sm font-medium text-foreground">Tidak ada jadwal aktif</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Tidak ada training yang berjalan hari ini.
                </p>
              </div>
            ) : (
              activeSchedules.map((s) => {
                const ss = sessions.filter((x) => x.schedule_id === s.id);
                const done = ss.filter((x) => x.session_date < today).length;
                const pct = ss.length ? Math.round((done / ss.length) * 100) : 0;
                return (
                  <Link
                    key={s.id}
                    to="/jadwal/$id"
                    params={{ id: s.id }}
                    className="block rounded-xl border border-border/80 bg-background/40 p-3.5 transition-all duration-200 hover:border-primary/30 hover:bg-accent/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-foreground">{s.title}</span>
                      <span className="shrink-0 rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary tabular-nums">
                        {s.class_count} kelas
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
                      <span>
                        {formatDate(s.start_date)} · {s.days} hari
                      </span>
                      <span className="tabular-nums">{pct}%</span>
                    </div>
                    <Progress value={pct} className="mt-2.5 h-1.5" />
                  </Link>
                );
              })
            )}

            {!isTrainer && trainers.some((t) => t.status !== "Aktif") && (
              <div className="grid grid-cols-2 gap-2 pt-2">
                {trainers
                  .filter((t) => t.status !== "Aktif")
                  .map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-1.5 rounded-lg border border-border/60 bg-muted/60 px-2.5 py-1.5 text-xs"
                    >
                      <TrainerAvatar name={t.name} size={20} />
                      <span className="truncate font-medium">{t.name}</span>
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
