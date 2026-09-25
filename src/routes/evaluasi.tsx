import { createFileRoute } from "@tanstack/react-router";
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
import { POSITIVE_CATS, NEGATIVE_CATS, todayJakarta } from "@/lib/evaluation";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/evaluasi")({
  ssr: false,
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

function EvalPage() {
  const today = todayJakarta();
  const { data: trainers = [] } = useQuery({
    queryKey: ["public-trainers"],
    queryFn: async () => {
      const { data, error } = await supabase.from("trainers").select("id,name").order("name");
      if (error) throw error;
      return data;
    },
  });
  const { data: todaySessions = [] } = useQuery({
    queryKey: ["public-today", today],
    queryFn: async () => {
      const { data, error } = await supabase.from("schedule_sessions")
        .select("trainer_id,material_name,start_time").eq("session_date", today).order("start_time");
      if (error) throw error;
      return data;
    },
  });
  const activeIds = new Set(todaySessions.map((s) => s.trainer_id).filter(Boolean));
  const todayTrainers = trainers.filter((t) => activeIds.has(t.id));
  const others = trainers.filter((t) => !activeIds.has(t.id));

  const [trainerId, setTrainerId] = useState("");
  const [category, setCategory] = useState("");
  const [comment, setComment] = useState("");
  const [rating, setRating] = useState(0);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async () => {
    const t = trainers.find((x) => x.id === trainerId);
    if (!t || !category) { toast.error("Pilih trainer dan kategori komentar"); return; }
    setBusy(true);
    const mats = todaySessions.filter((s) => s.trainer_id === t.id).map((s) => s.material_name);
    const { error } = await supabase.from("evaluations").insert({
      trainer_id: t.id,
      trainer_name: t.name,
      sentiment: POSITIVE_CATS.includes(category) ? "positif" : "negatif",
      category,
      comment: comment.trim().slice(0, 1000) || null,
      rating: rating || null,
      material_name: mats.length ? [...new Set(mats)].join(", ") : null,
    });
    setBusy(false);
    if (error) { toast.error("Gagal mengirim, coba lagi"); return; }
    setDone(true);
  };

  return (
    <div className="gradient-sidebar flex min-h-screen items-start justify-center p-4 sm:items-center">
      <Card className="w-full max-w-lg border-0 shadow-xl">
        <CardContent className="space-y-5 p-6">
          <div className="flex items-center gap-3">
            <AppLogo />
            <div>
              <h1 className="text-lg font-bold text-primary">Evaluasi Trainer Training</h1>
              <p className="text-xs text-muted-foreground">Anonim · tidak perlu nama atau email</p>
            </div>
          </div>
          {done ? (
            <div className="space-y-3 py-6 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
              <p className="font-semibold">Terima kasih! Evaluasi Anda sudah terkirim.</p>
              <Button variant="outline" onClick={() => { setDone(false); setTrainerId(""); setCategory(""); setComment(""); setRating(0); }}>
                Isi evaluasi lain
              </Button>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label>Pilih Trainer</Label>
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
                <Label>Kategori Komentar</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger><SelectValue placeholder="Pilih kategori" /></SelectTrigger>
                  <SelectContent>
                    <SelectGroup><SelectLabel>Positif</SelectLabel>{POSITIVE_CATS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectGroup>
                    <SelectGroup><SelectLabel>Negatif</SelectLabel>{NEGATIVE_CATS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectGroup>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Komentar</Label>
                <Textarea rows={4} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)}
                  placeholder="Tolong lebih banyak memberikan contoh kasus di lapangan" />
              </div>
              <div className="space-y-1.5">
                <Label>Rating (opsional)</Label>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" aria-label={`${n} bintang`} onClick={() => setRating(n === rating ? 0 : n)}>
                      <Star className={cn("h-8 w-8", n <= rating ? "fill-warning text-warning" : "text-muted-foreground/40")} />
                    </button>
                  ))}
                </div>
              </div>
              <Button className="w-full" onClick={submit} disabled={busy}>Kirim Evaluasi</Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
