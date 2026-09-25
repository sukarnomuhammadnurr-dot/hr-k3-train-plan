import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { AppLogo } from "@/components/AppLayout";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Masuk Admin — TrainPlan" },
      { name: "description", content: "Halaman masuk admin TrainPlan Training Scheduler K3/HSE." },
      { property: "og:title", content: "Masuk Admin — TrainPlan" },
      { property: "og:description", content: "Halaman masuk admin TrainPlan Training Scheduler K3/HSE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: "/" });
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        toast.success("Cek email Anda untuk konfirmasi akun, lalu masuk.");
        setMode("in");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="gradient-sidebar flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm border-0 shadow-xl">
        <CardContent className="space-y-5 p-6">
          <div className="flex items-center gap-3">
            <AppLogo />
            <div>
              <div className="text-lg font-bold text-primary">TrainPlan</div>
              <div className="text-xs text-muted-foreground">{mode === "in" ? "Masuk sebagai admin" : "Daftar akun admin"}</div>
            </div>
          </div>
          <form onSubmit={submit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pw">Kata sandi</Label>
              <Input id="pw" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {mode === "in" ? "Masuk" : "Daftar"}
            </Button>
          </form>
          <button type="button" className="w-full text-center text-xs text-muted-foreground hover:text-primary" onClick={() => setMode(mode === "in" ? "up" : "in")}>
            {mode === "in" ? "Belum punya akun? Daftar" : "Sudah punya akun? Masuk"}
          </button>
          <p className="text-[11px] text-muted-foreground">Akun pertama yang mendaftar otomatis menjadi admin.</p>
        </CardContent>
      </Card>
    </div>
  );
}
