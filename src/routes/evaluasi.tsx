import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Star, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppLogo } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ASPECTS, COMMENT_CATS, EVAL_MATERIALS, todayJakarta, type Aspects } from "@/lib/evaluation";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/evaluasi")({
  ssr: false,
  validateSearch: z.object({ c: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Evaluasi Trainer Training" },
      { name: "description", content: "Isi evaluasi anonim untuk trainer training K3/HSE." },
      { property: "og:title", content: "Evaluasi Trainer Training" },
      { property: "og:description", content: "Isi evaluasi anonim untuk trainer training K3/HSE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EvalPage,
});

function Stars({ value, onChange, size = "h-7 w-7" }: { value: number; onChange: (n: number) => void; size?: string }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" aria-label={`${n} bintang`} onClick={() => onChange(n === value ? 0 : n)}>
          <Star className={cn(size, n <= value ? "fill-warning text-warning" : "text-muted-foreground/40")} />
        </button>
      ))}
    </div>
  );
}

function EvalPage() {
  const today = todayJakarta();
  const { c: code } = Route.useSearch();
  const { data: company, isLoading: loadingCompany } = useQuery({
    queryKey: ["public-company", code],
    enabled: !!code,
    queryFn: async () => {
      const { data, error } = await supabase.from("companies").select("id,code,name,logo_url").eq("code", code!.toUpperCase()).eq("is_active", true).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const { data: trainers = [] } = useQuery({
    queryKey: ["public-trainers", company?.id],
    enabled: !!company,
    queryFn: async () => {
      const { data, error } = await supabase.from("trainers").select("id,name,status").eq("company_id", company!.id).eq("status", "Aktif").neq("name", "HSE Compliance").order("name");
      if (error) throw error;
      return data;
    },
  });
  const { data: todaySessions = [] } = useQuery({
    queryKey: ["public-today", today, company?.id],
    enabled: trainers.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("schedule_sessions")
        .select("trainer_id,material_name,start_time").eq("session_date", today).in("trainer_id", trainers.map((t) => t.id)).order("start_time");
      if (error) throw error;
      return data;
    },
  });
  const activeIds = new Set(todaySessions.map((s) => s.trainer_id).filter(Boolean));
  const todayTrainers = trainers.filter((t) => activeIds.has(t.id));
  const others = trainers.filter((t) => !activeIds.has(t.id));

  const [trainerId, setTrainerId] = useState("");
  const [mats, setMats] = useState<string[]>([]);
  const [aspects, setAspects] = useState<Aspects>({});
  const [cats, setCats] = useState<string[]>([]);
  const [sentiment, setSentiment] = useState<"positif" | "negatif" | "">("");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const reset = () => { setDone(false); setTrainerId(""); setMats([]); setAspects({}); setCats([]); setSentiment(""); setComment(""); };
  const toggleCat = (c: string) => setCats((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));
  const toggleMat = (m: string) => setMats((p) => (p.includes(m) ? p.filter((x) => x !== m) : [...p, m]));

  const submit = async () => {
    const t = trainers.find((x) => x.id === trainerId);
    if (!t) { toast.error("Pilih nama trainer"); return; }
    if (mats.length === 0) { toast.error("Pilih minimal satu materi"); return; }
    if (cats.length === 0 || !sentiment) { toast.error("Pilih minimal satu kategori dan jenis komentar"); return; }
    const vals = Object.values(aspects).filter((v): v is number => !!v);
    setBusy(true);
    const ordered = EVAL_MATERIALS.filter((m) => mats.includes(m));
    const { error } = await supabase.from("evaluations").insert({
      company_id: company!.id,
      trainer_id: t.id,
      trainer_name: t.name,
      sentiment,
      category: COMMENT_CATS.filter((c) => cats.includes(c)).join(", "),
      categories: COMMENT_CATS.filter((c) => cats.includes(c)),
      comment: comment.trim().slice(0, 1000) || null,
      rating: vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null,
      aspects: vals.length ? aspects : null,
      materials: ordered,
      material_name: ordered.join(", "),
    });
    setBusy(false);
    if (error) { toast.error("Gagal mengirim, coba lagi"); return; }
    setDone(true);
  };

  return (
    <div className="gradient-sidebar flex min-h-screen items-start justify-center p-4 sm:py-10">
      <Card className="w-full max-w-xl border-0 shadow-xl">
        <CardContent className="space-y-5 p-6">
          <div className="flex items-center gap-3">
            {company?.logo_url ? <img src={company.logo_url} alt="Logo" className="h-10 w-10 object-contain" /> : <AppLogo />}
            <div>
              <h1 className="text-lg font-bold text-primary">Evaluasi Trainer Training</h1>
              <p className="text-xs text-muted-foreground">{company ? `${company.name} · ` : ""}Anonim · tidak perlu nama atau email</p>
            </div>
          </div>
          {!loadingCompany && !company ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Tautan evaluasi tidak valid. Silakan scan ulang QR Code dari penyelenggara training.</p>
          ) : done ? (
            <div className="space-y-3 py-6 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
              <p className="font-semibold">Terima kasih! Evaluasi Anda sudah terkirim.</p>
              <Button variant="outline" onClick={reset}>Isi evaluasi lain</Button>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label>Nama Trainer</Label>
                <Select value={trainerId} onValueChange={setTrainerId}>
                  <SelectTrigger><SelectValue placeholder="Pilih trainer" /></SelectTrigger>
                  <SelectContent>
                    {todayTrainers.length > 0 && (
                      <SelectGroup>
                        <SelectLabel>Mengajar hari ini</SelectLabel>
                        {todayTrainers.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                      </SelectGroup>
                    )}
                    <SelectGroup>
                      {todayTrainers.length > 0 && <SelectLabel>Trainer lain</SelectLabel>}
                      {others.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Materi yang Disampaikan <span className="font-normal text-muted-foreground">(boleh lebih dari satu)</span></Label>
                <div className="grid gap-2 sm:grid-cols-2">
                  {EVAL_MATERIALS.map((m) => (
                    <label key={m} className={cn("flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm", mats.includes(m) && "border-primary bg-primary/5")}>
                      <Checkbox checked={mats.includes(m)} onCheckedChange={() => toggleMat(m)} />
                      {m}
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Penilaian Trainer <span className="font-normal text-muted-foreground">(bintang 1-5)</span></Label>
                <div className="divide-y rounded-md border">
                  {ASPECTS.map((a) => (
                    <div key={a.key} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                      <span className="text-sm">{a.label}</span>
                      <Stars size="h-6 w-6" value={aspects[a.key] ?? 0} onChange={(n) => setAspects((p) => ({ ...p, [a.key]: n || undefined }))} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Kategori Masukan <span className="font-normal text-muted-foreground">(boleh lebih dari satu)</span></Label>
                <div className="grid gap-2 sm:grid-cols-2">
                  {COMMENT_CATS.map((c) => (
                    <label key={c} className={cn("flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm", cats.includes(c) && "border-primary bg-primary/5")}>
                      <Checkbox checked={cats.includes(c)} onCheckedChange={() => toggleCat(c)} />
                      {c}
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Jenis Komentar</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Button type="button" variant={sentiment === "positif" ? "default" : "outline"} className={cn(sentiment === "positif" && "bg-success hover:bg-success/90")} onClick={() => setSentiment("positif")}>🟢 Positif</Button>
                  <Button type="button" variant={sentiment === "negatif" ? "destructive" : "outline"} onClick={() => setSentiment("negatif")}>🔴 Negatif</Button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Komentar</Label>
                <Textarea rows={4} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)}
                  placeholder="Tulis pengalaman, masukan, atau saran Anda terkait trainer dan materi yang disampaikan." />
                <p className="text-xs text-muted-foreground">Contoh: Materi mudah dipahami, trainer komunikatif, atau perlu tambahan contoh kasus lapangan.</p>
                <p className="text-xs text-primary">Masukan Anda membantu meningkatkan kualitas training. Tidak perlu mencantumkan nama.</p>
              </div>
              <Button className="w-full" onClick={submit} disabled={busy}>{busy ? "Mengirim..." : "Kirim Evaluasi"}</Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
