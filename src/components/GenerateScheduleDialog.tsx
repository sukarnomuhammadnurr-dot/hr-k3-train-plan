import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Sparkles } from "lucide-react";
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
import { supabase } from "@/integrations/supabase/client";
import { materialsQuery, trainersQuery } from "@/lib/queries";
import { addDays, generateSchedule, isHse, WEEKDAYS } from "@/lib/scheduler";

export function GenerateScheduleDialog({ trigger }: { trigger?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [days, setDays] = useState(5);
  const [classCount, setClassCount] = useState("1");
  const [weekdays, setWeekdays] = useState<number[]>([1, 2, 3, 4, 5, 6, 0]);
  const [thursday, setThursday] = useState("ya");
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data: trainers } = useQuery(trainersQuery);
  const { data: materials } = useQuery(materialsQuery);
  const activeCount = trainers?.filter((t) => t.status === "Aktif" && !isHse(t)).length ?? 0;
  const effectiveDays = weekdays.filter((d) => d !== 4 || thursday === "ya");
  const toggleDay = (d: number) =>
    setWeekdays((w) => (w.includes(d) ? w.filter((x) => x !== d) : [...w, d]));

  const mutation = useMutation({
    mutationFn: async () => {
      if (!trainers || !materials) throw new Error("Data belum siap");
      if (activeCount < 2) throw new Error("Minimal 2 trainer aktif diperlukan");
      if (!effectiveDays.length) throw new Error("Pilih minimal satu hari training");
      const { data: history, error: he } = await supabase
        .from("schedule_sessions")
        .select("session_date, trainer_id, role_key")
        .lt("session_date", startDate)
        .gte("session_date", addDays(startDate, -60))
        .order("session_date")
        .limit(5000);
      if (he) throw he;
      const sessions = generateSchedule({
        startDate,
        days,
        classCount: Number(classCount),
        trainers,
        materials,
        weekdays: effectiveDays,
        history: history ?? [],
      });
      if (!sessions.length) throw new Error("Tidak ada hari training yang bisa dibuat");
      const { data: schedule, error } = await supabase
        .from("schedules")
        .insert({ title: title || `Jadwal ${startDate}`, start_date: startDate, days, class_count: Number(classCount) })
        .select()
        .single();
      if (error) throw error;
      const { error: e2 } = await supabase
        .from("schedule_sessions")
        .insert(sessions.map((s) => ({ ...s, schedule_id: schedule.id })));
      if (e2) throw e2;
      return schedule;
    },
    onSuccess: (schedule) => {
      qc.invalidateQueries({ queryKey: ["schedules"] });
      qc.invalidateQueries({ queryKey: ["sessions"] });
      toast.success("Jadwal berhasil dibuat");
      setOpen(false);
      navigate({ to: "/jadwal/$id", params: { id: schedule.id } });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button size="lg" className="gap-2">
            <Sparkles className="h-4 w-4" /> Buat Jadwal Otomatis
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Buat Jadwal Otomatis</DialogTitle>
          <DialogDescription>
            Sistem membagi trainer secara round robin. {activeCount} trainer aktif akan dirotasi.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="title">Judul Jadwal</Label>
            <Input id="title" placeholder="Contoh: Induksi K3 Batch 12" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="start">Tanggal Mulai</Label>
              <Input id="start" type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="days">Jumlah Hari</Label>
              <Input id="days" type="number" min={1} max={60} required value={days} onChange={(e) => setDays(Number(e.target.value))} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Jumlah Kelas</Label>
            <RadioGroup value={classCount} onValueChange={setClassCount} className="grid grid-cols-2 gap-3">
              {["1", "2"].map((v) => (
                <Label
                  key={v}
                  htmlFor={`cls-${v}`}
                  className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 has-[button[data-state=checked]]:border-primary has-[button[data-state=checked]]:bg-primary-soft"
                >
                  <RadioGroupItem id={`cls-${v}`} value={v} />
                  <span className="font-medium">{v} Kelas</span>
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
                  <Button key={d} type="button" size="sm" variant={on ? "default" : "outline"} onClick={() => toggleDay(d)}>
                    {WEEKDAYS[d]}
                  </Button>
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
              <RadioGroup value={thursday} onValueChange={setThursday} className="grid grid-cols-2 gap-3">
                {[
                  ["ya", "Ya, buat jadwal Kamis"],
                  ["tidak", "Tidak ada jadwal Kamis"],
                ].map(([v, l]) => (
                  <Label
                    key={v}
                    htmlFor={`kamis-${v}`}
                    className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 has-[button[data-state=checked]]:border-primary has-[button[data-state=checked]]:bg-primary-soft"
                  >
                    <RadioGroupItem id={`kamis-${v}`} value={v!} />
                    <span className="text-sm font-medium">{l}</span>
                  </Label>
                ))}
              </RadioGroup>
            </div>
          )}
          <Button type="submit" className="w-full" disabled={mutation.isPending}>
            {mutation.isPending ? "Membuat jadwal…" : "Generate Jadwal"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
