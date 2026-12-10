import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, Loader2, Sparkles, XCircle, Info } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { formatLongDate, materialsQuery, trainersQuery } from "@/lib/queries";
import {
  addDays,
  buildTrainingDates,
  generateSchedule,
  isHse,
  validateSchedule,
  WEEKDAYS,
  type CheckItem,
  type GeneratedSession,
} from "@/lib/scheduler";

const todayJakarta = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

export function GenerateScheduleDialog({ trigger }: { trigger?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [startDate, setStartDate] = useState(todayJakarta);
  const [days, setDays] = useState(5);
  const [classCount, setClassCount] = useState("1");
  const [weekdays, setWeekdays] = useState<number[]>([1, 2, 3, 4, 5, 6, 0]);
  const [thursday, setThursday] = useState("ya");
  const [draft, setDraft] = useState<{
    sessions: GeneratedSession[];
    checks: CheckItem[];
    dates: string[];
  } | null>(null);
  const [checking, setChecking] = useState(false);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data: trainers } = useQuery(trainersQuery);
  const { data: materials } = useQuery(materialsQuery);
  const activeCount = trainers?.filter((t) => t.status === "Aktif" && !isHse(t)).length ?? 0;
  const effectiveDays = weekdays.filter((d) => d !== 4 || thursday === "ya");
  const toggleDay = (d: number) =>
    setWeekdays((w) => (w.includes(d) ? w.filter((x) => x !== d) : [...w, d]));

  const prepare = async () => {
    try {
      if (!trainers || !materials) throw new Error("Data belum siap");
      if (activeCount < 2) throw new Error("Minimal 2 trainer aktif diperlukan");
      if (!effectiveDays.length) throw new Error("Pilih minimal satu hari training");
      setChecking(true);
      const { data: history, error: he } = await supabase
        .from("schedule_sessions")
        .select("session_date, trainer_id, role_key")
        .lt("session_date", startDate)
        .gte("session_date", addDays(startDate, -60))
        .order("session_date")
        .limit(5000);
      if (he) throw he;
      const dates = buildTrainingDates(startDate, days, effectiveDays);
      if (!dates.length) throw new Error("Tidak ada hari training yang bisa dibuat");
      const opts = {
        startDate,
        days,
        classCount: Number(classCount),
        trainers,
        materials,
        weekdays: effectiveDays,
        history: history ?? [],
      };
      const sessions = generateSchedule(opts);
      const checks = validateSchedule(sessions, {
        trainers,
        dates,
        classCount: Number(classCount),
        materials,
      });
      setDraft({ sessions, checks, dates });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setChecking(false);
    }
  };
  const valid = !!draft && draft.checks.every((c) => c.ok);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!draft || !valid)
        throw new Error("Jadwal tidak dapat dibuat karena aturan pembagian trainer belum terpenuhi.");
      const { data: schedule, error } = await supabase
        .from("schedules")
        .insert({
          title: title || `Jadwal ${formatLongDate(draft.dates[0]!)}`,
          start_date: draft.dates[0]!,
          days: draft.dates.length,
          class_count: Number(classCount),
        })
        .select()
        .single();
      if (error) throw error;
      const { error: e2 } = await supabase
        .from("schedule_sessions")
        .insert(draft.sessions.map((s) => ({ ...s, schedule_id: schedule.id })));
      if (e2) throw e2;
      return schedule;
    },
    onSuccess: (schedule) => {
      qc.invalidateQueries({ queryKey: ["schedules"] });
      qc.invalidateQueries({ queryKey: ["sessions"] });
      toast.success("Jadwal berhasil dibuat");
      setOpen(false);
      setDraft(null);
      navigate({ to: "/jadwal/$id", params: { id: schedule.id } });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) setDraft(null);
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? (
          <Button size="lg" className="gap-2 rounded-xl">
            <Sparkles className="h-4 w-4" /> Buat Jadwal Otomatis
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-[540px]">
        <DialogHeader>
          <div className="mb-1 inline-flex w-fit items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
            <Sparkles className="h-3 w-3" />
            {draft ? "Langkah 2 dari 2" : "Langkah 1 dari 2"}
          </div>
          <DialogTitle>{draft ? "Konfirmasi Jadwal" : "Buat Jadwal Otomatis"}</DialogTitle>
          <DialogDescription>
            {draft
              ? "Periksa tanggal dan hasil pengecekan sebelum jadwal disimpan."
              : `Sistem membagi trainer secara round robin. ${activeCount} trainer aktif akan dirotasi.`}
          </DialogDescription>
        </DialogHeader>

        {draft ? (
          <div className="space-y-5">
            <div className="grid gap-2.5 rounded-xl border border-primary/15 bg-primary-soft/50 p-4 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Tanggal Mulai</span>
                <b className="text-right text-foreground">{formatLongDate(draft.dates[0]!)}</b>
              </div>
              {draft.dates.length > 1 && (
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Sampai Tanggal</span>
                  <b className="text-right text-foreground">
                    {formatLongDate(draft.dates[draft.dates.length - 1]!)}
                  </b>
                </div>
              )}
              <div className="my-0.5 h-px bg-border/70" />
              <div className="flex justify-between">
                <span className="text-muted-foreground">Jumlah Hari</span>
                <b className="tabular-nums">{draft.dates.length} Hari</b>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Jumlah Kelas</span>
                <b className="tabular-nums">{classCount} Kelas</b>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Trainer Terpakai</span>
                <b className="tabular-nums">
                  {new Set(draft.sessions.map((s) => s.trainer_id).filter(Boolean)).size} orang
                </b>
              </div>
            </div>

            <div className="space-y-2.5">
              <Label>Checklist Validasi</Label>
              <ul className="space-y-2 rounded-xl border border-border/70 bg-muted/25 p-3.5">
                {draft.checks.map((c) => (
                  <li key={c.label} className="flex gap-2.5 text-sm">
                    {c.ok ? (
                      c.detail ? (
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                      ) : (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                      )
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                    )}
                    <span className="leading-snug">
                      {c.label}
                      {c.detail && (
                        <span className="mt-0.5 block text-xs text-muted-foreground">{c.detail}</span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {!valid && (
              <p className="rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-destructive">
                Jadwal tidak dapat dibuat karena aturan pembagian trainer belum terpenuhi.
              </p>
            )}

            <div className="flex gap-2.5 pt-1">
              <Button
                type="button"
                variant="outline"
                className="gap-2 rounded-xl"
                onClick={() => setDraft(null)}
              >
                <ArrowLeft className="h-4 w-4" /> Kembali
              </Button>
              <Button
                className="flex-1 gap-2 rounded-xl"
                disabled={!valid || mutation.isPending}
                onClick={() => mutation.mutate()}
              >
                {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {mutation.isPending ? "Menyimpan..." : "Simpan & Buat Jadwal"}
              </Button>
            </div>
          </div>
        ) : (
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              prepare();
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="title">Judul Jadwal</Label>
              <Input
                id="title"
                placeholder="Contoh: Induksi K3 Batch 12"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="start">Tanggal Mulai</Label>
                <Input
                  id="start"
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="days">Jumlah Hari</Label>
                <Input
                  id="days"
                  type="number"
                  min={1}
                  max={60}
                  required
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Jumlah Kelas</Label>
              <RadioGroup
                value={classCount}
                onValueChange={setClassCount}
                className="grid grid-cols-2 gap-3"
              >
                {["1", "2"].map((v) => (
                  <Label
                    key={v}
                    htmlFor={`cls-${v}`}
                    className="flex cursor-pointer items-center gap-3 rounded-xl border border-input/90 bg-card p-3.5 transition-all hover:border-primary/40 has-[button[data-state=checked]]:border-primary has-[button[data-state=checked]]:bg-primary-soft/60 has-[button[data-state=checked]]:ring-2 has-[button[data-state=checked]]:ring-primary/15"
                  >
                    <RadioGroupItem id={`cls-${v}`} value={v} />
                    <span className="font-semibold">{v} Kelas</span>
                  </Label>
                ))}
              </RadioGroup>
            </div>

            <div className="space-y-2">
              <Label>Hari Training</Label>
              <div className="flex flex-wrap gap-2">
                {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                  const on = weekdays.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleDay(d)}
                      className={cn(
                        "rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer active:scale-95",
                        on
                          ? "border-primary bg-primary text-primary-foreground shadow-xs"
                          : "border-input/90 bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
                      )}
                    >
                      {WEEKDAYS[d]}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground">
                Hari yang tidak dipilih dilewati. Minggu siang diisi trainer HSE Compliance.
              </p>
            </div>

            {weekdays.includes(4) && (
              <div className="space-y-2">
                <Label>Ada Jadwal Hari Kamis?</Label>
                <RadioGroup
                  value={thursday}
                  onValueChange={setThursday}
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                >
                  {[
                    ["ya", "Ya, buat jadwal Kamis"],
                    ["tidak", "Tidak ada jadwal Kamis"],
                  ].map(([v, l]) => (
                    <Label
                      key={v}
                      htmlFor={`kamis-${v}`}
                      className="flex cursor-pointer items-center gap-3 rounded-xl border border-input/90 bg-card p-3.5 transition-all hover:border-primary/40 has-[button[data-state=checked]]:border-primary has-[button[data-state=checked]]:bg-primary-soft/60 has-[button[data-state=checked]]:ring-2 has-[button[data-state=checked]]:ring-primary/15"
                    >
                      <RadioGroupItem id={`kamis-${v}`} value={v!} />
                      <span className="text-sm font-medium">{l}</span>
                    </Label>
                  ))}
                </RadioGroup>
              </div>
            )}

            <Button
              type="submit"
              size="lg"
              className="w-full gap-2 rounded-xl font-semibold"
              disabled={checking || mutation.isPending}
            >
              {checking ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Memeriksa ketersediaan...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" /> Lanjut & Cek Jadwal
                </>
              )}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
