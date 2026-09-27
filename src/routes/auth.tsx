import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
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

type Mode = "in" | "up" | "forgot";

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("in");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);

  const friendlyError = (err: unknown) => {
    const msg = err instanceof Error ? err.message : "";
    if (/invalid login credentials/i.test(msg)) return "Email atau password salah. Periksa kembali lalu coba lagi.";
    if (/email not confirmed/i.test(msg)) return "Email Anda belum dikonfirmasi. Cek email untuk tautan konfirmasi.";
    if (/user already registered/i.test(msg)) return "Email sudah terdaftar. Silakan masuk atau gunakan email lain.";
    if (/rate limit/i.test(msg)) return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
    return msg || "Gagal. Silakan coba lagi.";
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: "/" });
      } else if (mode === "up") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin, data: { company_name: company.trim() } },
        });
        if (error) throw error;
        toast.success("Cek email Anda untuk konfirmasi akun, lalu masuk.");
        setMode("in");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        toast.success("Tautan reset password sudah dikirim ke email Anda.");
        setMode("in");
      }
    } catch (err) {
      toast.error(friendlyError(err));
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
              <div className="text-xs text-muted-foreground">
                {mode === "in" ? "Masuk sebagai admin" : mode === "up" ? "Daftar akun admin" : "Lupa password"}
              </div>
            </div>
          </div>
          <form onSubmit={submit} className="space-y-3">
            {mode === "up" && (
              <div className="space-y-1.5">
                <Label htmlFor="company">Nama Perusahaan</Label>
                <Input id="company" required placeholder="PT Contoh Sejahtera" value={company} onChange={(e) => setCompany(e.target.value)} />
                <p className="text-xs text-muted-foreground">Perusahaan baru otomatis mendapat Company ID, dan Anda menjadi admin-nya.</p>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            {mode !== "forgot" && (
              <div className="space-y-1.5">
                <Label htmlFor="pw">Kata sandi</Label>
                <div className="relative">
                  <Input
                    id="pw"
                    type={showPw ? "text" : "password"}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    aria-label={showPw ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                    onClick={() => setShowPw(!showPw)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground transition-colors hover:text-primary"
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}
            {mode === "forgot" && (
              <p className="text-xs text-muted-foreground">
                Masukkan email Anda. Kami akan mengirim tautan untuk membuat password baru.
              </p>
            )}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {mode === "in" ? "Masuk" : mode === "up" ? "Daftar" : "Kirim Tautan Reset"}
            </Button>
          </form>
          <div className="space-y-1 text-center">
            {mode === "in" && (
              <button
                type="button"
                className="w-full text-center text-xs text-muted-foreground hover:text-primary"
                onClick={() => setMode("forgot")}
              >
                Lupa password?
              </button>
            )}
            {mode !== "forgot" && (
              <button
                type="button"
                className="w-full text-center text-xs text-muted-foreground hover:text-primary"
                onClick={() => setMode(mode === "in" ? "up" : "in")}
              >
                {mode === "in" ? "Belum punya akun? Daftar" : "Sudah punya akun? Masuk"}
              </button>
            )}
            {mode !== "in" && (
              <button
                type="button"
                className="w-full text-center text-xs text-muted-foreground hover:text-primary"
                onClick={() => setMode("in")}
              >
                Kembali ke halaman masuk
              </button>
            )}
          </div>
          {mode !== "forgot" && (
            <p className="text-[11px] text-muted-foreground">Akun pertama yang mendaftar otomatis menjadi admin.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
