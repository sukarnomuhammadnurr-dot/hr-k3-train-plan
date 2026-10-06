import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Star, CheckCircle2, ChevronLeft, User } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppLogo } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ASPECTS, COMMENT_CATS, todayJakarta, type Aspects } from "@/lib/evaluation";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

function Stars({
  value,
  onChange,
  size = "h-7 w-7",
}: {
  value: number;
  onChange: (n: number) => void;
  size?: string;
}) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-label={`${n} bintang`}
          onClick={() => onChange(n === value ? 0 : n)}
        >
          <Star
            className={cn(
              size,
              n <= value ? "fill-warning text-warning" : "text-muted-foreground/40",
            )}
          />
        </button>
      ))}
    </div>
  );
}

/** Public anonymous evaluation form. `code` is the company code (e.g. IWIP001). */
export function EvalForm({ code }: { code: string }) {
  const today = todayJakarta();

  // ---------- FETCH ----------
  const { data: company, isLoading: loadingCompany } = useQuery({
    queryKey: ["public-company", code],
    enabled: !!code,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("companies")
        .select("id,code,name,logo_url")
        .eq("code", code.toUpperCase())
        .eq("is_active", true)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: trainers = [] } = useQuery({
    queryKey: ["public-trainers", company?.id],
    enabled: !!company,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("trainers")
        .select("id,name,status")
        .eq("company_id", company!.id)
        .eq("status", "Aktif")
        .neq("name", "HSE Compliance")
        .order("name");
      if (error) throw error;
      return data;
    },
  });

  // Ambil SEMUA sesi trainer di company ini (bukan cuma hari ini)
  // biar materi tiap trainer keliatan lengkap
  const { data: allSessions = [] } = useQuery({
    queryKey: ["public-sessions", company?.id],
    enabled: !!company,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("schedule_sessions")
        .select("trainer_id, material_name, session_date, start_time")
        .eq("company_id", company!.id)
        .order("session_date", { ascending: false })
        .order("start_time");
      if (error) throw error;
      return data;
    },
  });

  // ---------- DERIVED DATA ----------
  // Group materi per trainer (unique, urut by kemunculan terbaru)
  const materiByTrainer = new Map<string, { name: string; lastDate: string }[]>();
  for (const s of allSessions) {
    if (!s.trainer_id || !s.material_name) continue;
    const list = materiByTrainer.get(s.trainer_id) ?? [];
    if (!list.some((m) => m.name === s.material_name)) {
      list.push({ name: s.material_name, lastDate: s.session_date });
    }
    materiByTrainer.set(s.trainer_id, list);
  }

  // Trainer hari ini (punya sesi tanggal today)
  const todayTrainerIds = new Set(
    allSessions
      .filter((s) => s.session_date === today)
      .map((s) => s.trainer_id)
      .filter(Boolean),
  );

  const todayTrainers = trainers.filter((t) => todayTrainerIds.has(t.id));
  const otherTrainers = trainers.filter((t) => !todayTrainerIds.has(t.id));

  // ---------- STATE ----------
  const [selectedTrainerId, setSelectedTrainerId] = useState<string | null>(null);
  const [mats, setMats] = useState<string[]>([]);
  const [aspects, setAspects] = useState<Aspects>({});
  const [cats, setCats] = useState<string[]>([]);
  const [sentiment, setSentiment] = useState<"positif" | "negatif" | "">("");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const selectedTrainer = trainers.find((t) => t.id === selectedTrainerId) ?? null;
  const selectedTrainerMats = selectedTrainerId
    ? (materiByTrainer.get(selectedTrainerId) ?? [])
    : [];

  // 🔑 Pilih trainer & auto-set materinya dari jadwal
  const pickTrainer = (trainerId: string) => {
    setSelectedTrainerId(trainerId);
    const m = materiByTrainer.get(trainerId) ?? [];
    setMats(m.map((x) => x.name)); // auto-isi semua materi trainer ini
  };

  const reset = () => {
    setDone(false);
    setSelectedTrainerId(null);
    setMats([]);
    setAspects({});
    setCats([]);
    setSentiment("");
    setComment("");
  };

  const backToTrainers = () => {
    setSelectedTrainerId(null);
    setMats([]);
    setAspects({});
    setCats([]);
    setSentiment("");
    setComment("");
  };

  const toggleCat = (c: string) =>
    setCats((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));

  const submit = async () => {
    const t = selectedTrainer;
    if (!t) {
      toast.error("Pilih nama trainer");
      return;
    }
    if (mats.length === 0) {
      toast.error("Trainer ini belum punya materi di jadwal");
      return;
    }
    if (cats.length === 0 || !sentiment) {
      toast.error("Pilih minimal satu kategori dan jenis komentar");
      return;
    }
    const vals = Object.values(aspects).filter((v): v is number => !!v);
    setBusy(true);
    const ordered = mats;
    const { error } = await supabase.from("evaluations").insert({
      company_id: company!.id,
      trainer_id: t.id,
      trainer_name: t.name,
      sentiment,
      category: COMMENT_CATS.filter((c) => cats.includes(c)).join(", "),
      categories: COMMENT_CATS.filter((c) => cats.includes(c)),
      comment: comment.trim().slice(0, 1000) || null,
      rating: vals.length
        ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)
        : null,
      aspects: vals.length ? aspects : null,
      materials: ordered,
      material_name: ordered.join(", "),
    });
    setBusy(false);
    if (error) {
      toast.error("Gagal mengirim, coba lagi");
      return;
    }
    setDone(true);
  };

  // ---------- RENDER ----------
  return (
    <div className="gradient-sidebar flex min-h-screen items-start justify-center p-4 sm:py-10">
      <Card className="w-full max-w-xl border-0 shadow-xl">
        <CardContent className="space-y-5 p-6">
          <div className="flex items-center gap-3">
            {company?.logo_url ? (
              <img
                src={company.logo_url}
                alt="Logo"
                className="h-10 w-10 object-contain"
              />
            ) : (
              <AppLogo />
            )}
            <div>
              <h1 className="text-lg font-bold text-primary">
                Evaluasi Trainer Training
              </h1>
              <p className="text-xs text-muted-foreground">
                {company ? `${company.name} · ` : ""}Anonim · tidak perlu nama atau
                email
              </p>
            </div>
          </div>

          {!loadingCompany && !company ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Tautan evaluasi tidak valid. Silakan scan ulang QR Code dari
              penyelenggara training.
            </p>
          ) : done ? (
            <div className="space-y-3 py-6 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
              <p className="font-semibold">
                Terima kasih! Evaluasi Anda sudah terkirim.
              </p>
              <Button variant="outline" onClick={reset}>
                Isi evaluasi lain
              </Button>
            </div>
          ) : !selectedTrainer ? (
            // ============ STEP 1: PILIH TRAINER (KARTU) ============
            <div className="space-y-4">
              <div>
                <Label className="text-base">Pilih Trainer</Label>
                <p className="text-xs text-muted-foreground">
                  Klik nama trainer untuk melihat materi yang dia sampaikan.
                </p>
              </div>

              {todayTrainers.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Mengajar hari ini
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {todayTrainers.map((t) => (
                      <TrainerButton
                        key={t.id}
                        name={t.name}
                        materiCount={materiByTrainer.get(t.id)?.length ?? 0}
                        highlight
                        onClick={() => pickTrainer(t.id)}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {todayTrainers.length > 0 && (
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Trainer lain
                  </p>
                )}
                <div className="grid gap-2 sm:grid-cols-2">
                  {otherTrainers.map((t) => (
                    <TrainerButton
                      key={t.id}
                      name={t.name}
                      materiCount={materiByTrainer.get(t.id)?.length ?? 0}
                      onClick={() => pickTrainer(t.id)}
                    />
                  ))}
                </div>
              </div>
            </div>
          ) : (
            // ============ STEP 2: MATERI + FORM EVALUASI ============
            <>
              <button
                type="button"
                onClick={backToTrainers}
                className="flex items-center gap-1 text-sm text-primary hover:underline"
              >
                <ChevronLeft className="h-4 w-4" /> Ganti trainer
              </button>

              <div className="rounded-md border bg-muted/30 p-3">
                <p className="text-xs text-muted-foreground">Trainer</p>
                <p className="font-semibold">{selectedTrainer.name}</p>
              </div>

              {/* MATERI yang dia sampaikan — dari jadwal (read-only) */}
              <div className="space-y-1.5">
                <Label>
                  Materi yang Disampaikan{" "}
                  <span className="font-normal text-muted-foreground">
                    (otomatis dari jadwal)
                  </span>
                </Label>
                {selectedTrainerMats.length === 0 ? (
                  <p className="rounded border border-dashed p-3 text-center text-xs text-muted-foreground">
                    Belum ada data materi untuk trainer ini di jadwal. Silakan
                    pilih trainer lain.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {selectedTrainerMats.map((m) => (
                      <span
                        key={m.name}
                        className="inline-flex items-center rounded-full border border-primary/30 bg-primary/5 px-3 py-1 text-xs font-medium text-primary"
                      >
                        {m.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Sisa form sama persis */}
              <div className="space-y-2">
                <Label>
                  Penilaian Trainer{" "}
                  <span className="font-normal text-muted-foreground">
                    (bintang 1-5)
                  </span>
                </Label>
                <div className="divide-y rounded-md border">
                  {ASPECTS.map((a) => (
                    <div
                      key={a.key}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                    >
                      <span className="text-sm">{a.label}</span>
                      <Stars
                        size="h-6 w-6"
                        value={aspects[a.key] ?? 0}
                        onChange={(n) =>
                          setAspects((p) => ({ ...p, [a.key]: n || undefined }))
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>
                  Kategori Masukan{" "}
                  <span className="font-normal text-muted-foreground">
                    (boleh lebih dari satu)
                  </span>
                </Label>
                <div className="grid gap-2 sm:grid-cols-2">
                  {COMMENT_CATS.map((c) => (
                    <label
                      key={c}
                      className={cn(
                        "flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm",
                        cats.includes(c) && "border-primary bg-primary/5",
                      )}
                    >
                      <Checkbox
                        checked={cats.includes(c)}
                        onCheckedChange={() => toggleCat(c)}
                      />
                      {c}
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Jenis Komentar</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant={sentiment === "positif" ? "default" : "outline"}
                    className={cn(
                      sentiment === "positif" && "bg-success hover:bg-success/90",
                    )}
                    onClick={() => setSentiment("positif")}
                  >
                    🟢 Positif
                  </Button>
                  <Button
                    type="button"
                    variant={sentiment === "negatif" ? "destructive" : "outline"}
                    onClick={() => setSentiment("negatif")}
                  >
                    🔴 Negatif
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Komentar</Label>
                <Textarea
                  rows={4}
                  maxLength={1000}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Tulis pengalaman, masukan, atau saran Anda terkait trainer dan materi yang disampaikan."
                />
                <p className="text-xs text-muted-foreground">
                  Contoh: Materi mudah dipahami, trainer komunikatif, atau perlu
                  tambahan contoh kasus lapangan.
                </p>
                <p className="text-xs text-primary">
                  Masukan Anda membantu meningkatkan kualitas training. Tidak
                  perlu mencantumkan nama.
                </p>
              </div>

              <Button className="w-full" onClick={submit} disabled={busy}>
                {busy ? "Mengirim..." : "Kirim Evaluasi"}
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ---------- SUB COMPONENT ----------
function TrainerButton({
  name,
  materiCount,
  highlight,
  onClick,
}: {
  name: string;
  materiCount: number;
  highlight?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-md border px-3 py-3 text-left transition hover:border-primary hover:bg-primary/5",
        highlight && "border-primary/40 bg-primary/5",
      )}
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <User className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{name}</p>
        <p className="text-xs text-muted-foreground">
          {materiCount > 0 ? `${materiCount} materi` : "Belum ada materi"}
        </p>
      </div>
    </button>
  );
}
