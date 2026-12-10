import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, Info, Loader2, Shuffle, Sparkles, XCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
  type HistoryRow,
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
  const [pickedIds, setPickedIds] = useState<string[] | null>(null);
  const [seedOffset, setSeedOffset] = useState(0);
  const [historyCache, setHistoryCache] = useState<HistoryRow[]>([]);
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

  const activeTrainers = useMemo(
    () => (trainers ?? []).filter((t) => t.status === "Aktif"),
    [trainers],
  );
  const nonHseActive = useMemo(
    () => activeTrainers.filter((t) => !isHse(t)),
    [activeTrainers],
  );

  useEffect(() => {
    if (pickedIds === null && nonHseActive.length > 0) {
      setPickedIds(nonHseActive.map((t) => t.id));
    }
  }, [nonHseActive, pickedIds]);

  const selectedTrainers = useMemo(() => {
    const ids = new Set(pickedIds ?? nonHseActive.map((t) => t.id));
    return activeTrainers.filter((t) => isHse(t) || ids.has(t.id));
  }, [activeTrainers, nonHseActive, pickedIds]);

  const activeCount = selectedTrainers.filter((t) => !isHse(t)).length;
  const effectiveDays = weekdays.filter((d) => d !== 4 || thursday === "ya");

  const toggleDay = (d: number) =>
    setWeekdays((w) => (w.includes(d) ? w.filter((x) => x !== d) : [...w, d]));

  const toggleTrainer = (id: string) =>
    setPickedIds((prev) => {
      const cur = prev ?? nonHseActive.map((t) => t.id);
      return cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    });

  const buildDraft = (hist: HistoryRow[], offset: number) => {
    if (!materials) return;
    const dates = buildTrainingDates(startDate, days, effectiveDays);
    if (!dates.length) throw new Error("Tidak ada hari training yang bisa dibuat");
    const sessions = generateSchedule({
      startDate,
      days,
      classCount: Number(classCount),
      trainers: selectedTrainers,
      materials,
      weekdays: effectiveDays,
      history: hist,
      seedOffset: offset,
    });
    const checks = validateSchedule(sessions, {
      trainers: selectedTrainers,
      dates,
      classCount: Number(classCount),
      materials,
    });
    setDraft({ sessions, checks, dates });
  };

  const prepare = async () => {
    try {
      if (!trainers || !materials) throw new Error("Data belum siap");
      if (activeCount < 2) throw new Error("Pilih minimal 2 trainer untuk batch ini");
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
      const hist = history ?? [];
      setHistoryCache(hist);
      setSeedOffset(0);
      buildDraft(hist, 0);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setChecking(false);
    }
  };

  const reshuffle = () => {
    const next = seedOffset + 1;
    setSeedOffset(next);
    buildDraft(historyCache, next);
  };

  const updateSessionTrainer = (sortOrder: number, newTrainerId: string) => {
    if (!draft || !materials) return;
    const picked = activeTrainers.find((t) => t.id === newTrainerId) ?? null;
    const updated = draft.sessions.map((s) =>
      s.sort_order === sortOrder
        ? { ...s, trainer_id: picked?.id ?? null, trainer_name: picked?.name ?? null }
        : s,
    );
    const checks = validateSchedule(updated, {
      trainers: selectedTrainers,
      dates: draft.dates,
      classCount: Number(classCount),
      materials,
    });
    setDraft({ ...draft, sessions: updated, checks });
  };

  const workload = useMemo(() => {
    if (!draft) return [];
    const counts = new Map<string, number>();
    for (const t of selectedTrainers) if (!isHse(t)) counts.set(t.name, 0);
    for (const s of draft.sessions) {
      if (s.trainer_name) counts.set(s.trainer_name, (counts.get(s.trainer_name) ?? 0) + 1);
    }
    return [...counts.entries()];
  }, [draft, selectedTrainers]);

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
      <DialogContent className={cn("max-h-[92vh] overflow-y-auto", draft ? "sm:max-w-[780px]" : "sm:max-w-[540px]")}>
        <DialogHeader>
          <div className="mb-1 inline-flex w-fit items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
            <Sparkles className="h-3 w-3" />
            {draft ? "Langkah 2 dari 2" : "Langkah 1 dari 2"}
          </div>
          <DialogTitle>{draft ? "Preview & Sesuaikan Jadwal" : "Buat Jadwal Otomatis"}</DialogTitle>
          <DialogDescription>
            {draft
              ? "Periksa pembagian trainer, acak ulang, atau tukar langsung pemateri sebelum disimpan."
              : `Sistem meratakan jumlah sesi per hari secara adil. ${activeCount} trainer terpilih akan dirotasi.`}
          </DialogDescription>
        </DialogHeader>

        {draft ? (
          <div className="space-y-4">
            {/* Rekap Beban per Trainer */}
            <div className="rounded-xl border border-primary/15 bg-primary-soft/50 p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-muted-foreground">
                  Rekap Beban ({draft.dates.length} Hari · {classCount} Kelas)
                </span>
                <Button type="button" size="sm" variant="outline" className="h-7 gap-1.5 rounded-lg text-xs" onClick={reshuffle}>
                  <Shuffle className="h-3.5 w-3.5" /> Acak Ulang
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {workload.map(([name, count]) => (
                  <Badge key={name} variant="secondary" className="font-medium">
                    {name}: <b className="ml-1 text-primary">{count} sesi</b>
                  </Badge>
                ))}
              </div>
            </div>

            {/* Preview & Ganti Pemateri Langsung */}
            <div className="max-h-[300px] space-y-3 overflow-y-auto rounded-xl border p-3">
              {draft.dates.map((d, dayIdx) => {
                const dayList = draft.sessions.filter((s) => s.session_date === d);
                const classes = [...new Set(dayList.map((s) => s.class_label))];
                return (
                  <div key={d} className="space-y-2">
                    <div className="sticky top-0 z-10 rounded-md bg-muted/90 px-2.5 py-1 text-xs font-bold text-foreground backdrop-blur-xs">
                      Hari {dayIdx + 1} · {formatLongDate(d)}
                    </div>
                    <div className={cn("grid gap-3", classes.length > 1 ? "md:grid-cols-2" : "grid-cols-1")}>
                      {classes.map((cls) => (
                        <div key={cls} className="space-y-1.5 rounded-lg border bg-card p-2.5">
                          <div className="text-xs font-semibold text-primary">Kelas {cls}</div>
                          {dayList
                            .filter((s) => s.class_label === cls)
                            .map((s) => (
                              <div key={s.sort_order} className="flex items-center justify-between gap-2 border-b pb-1.5 last:border-0 last:pb-0">
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-xs font-medium">{s.material_name}</div>
                                  <div className="text-[10px] text-muted-foreground">
                                    {s.start_time} - {s.end_time}
                                  </div>
                                </div>
                                <Select
                                  value={s.trainer_id ?? ""}
                                  onValueChange={(v) => updateSessionTrainer(s.sort_order, v)}
                                >
                                  <SelectTrigger className="h-7 w-[155px] text-xs">
                                    <SelectValue placeholder="Pilih pemateri" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {activeTrainers.map((t) => (
                                      <SelectItem key={t.id} value={t.id} className="text-xs">
                                        {t.name}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            ))}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Checklist Validasi */}
            <div className="space-y-1.5">
              <Label className="text-xs">Checklist Validasi</Label>
              <ul className="grid gap-1.5 rounded-xl border border-border/70 bg-muted/25 p-3 sm:grid-cols-2">
                {draft.checks.map((c) => (
                  <li key={c.label} className="flex gap-2 text-xs">
                    {c.ok ? (
                      c.detail ? (
                        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
                      ) : (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                      )
                    ) : (
                      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" />
                    )}
                    <span className="leading-snug">
                      {c.label}
                      {c.detail && (
                        <span className="mt-0.5 block text-[11px] text-muted-foreground">{c.detail}</span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {!valid && (
              <p className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                Ada aturan yang belum terpenuhi (cek checklist merah di atas sebelum menyimpan).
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
              <Label>Trainer yang Ikut Batch Ini ({activeCount} dipilih)</Label>
              <div className="flex flex-wrap gap-2">
                {nonHseActive.map((t) => {
                  const on = (pickedIds ?? nonHseActive.map((x) => x.id)).includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTrainer(t.id)}
                      className={cn(
                        "rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer active:scale-95",
                        on
                          ? "border-primary bg-primary text-primary-foreground shadow-xs"
                          : "border-input/90 bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
                      )}
                    >
                      {t.name}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground">
                Klik nama untuk mengecualikan trainer yang sedang libur/berhalangan di jadwal ini.
              </p>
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
                  <Sparkles className="h-4 w-4" /> Lanjut & Preview Jadwal
                </>
              )}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
