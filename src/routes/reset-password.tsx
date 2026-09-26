import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { AppLogo } from "@/components/AppLayout";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Atur Password Baru — TrainPlan" },
      { name: "description", content: "Atur password baru untuk akun admin TrainPlan Training Scheduler K3/HSE." },
      { property: "og:title", content: "Atur Password Baru — TrainPlan" },
      { property: "og:description", content: "Atur password baru untuk akun admin TrainPlan Training Scheduler K3/HSE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const search = useSearch({ from: "/reset-password" });
  const recovery = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("type") === "recovery";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) { toast.error("Password minimal 6 karakter"); return; }
    if (password !== confirm) { toast.error("Password dan konfirmasi password tidak sama"); return; }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast.success("Password berhasil diubah. Silakan masuk dengan password baru.");
      await supabase.auth.signOut();
      navigate({ to: "/auth" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengubah password");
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
              <div className="text-xs text-muted-foreground">Atur password baru</div>
            </div>
          </div>
          {!recovery && !search.type ? (
            <div className="space-y-3 text-sm">
              <p className="text-foreground">Tautan reset tidak valid atau sudah kedaluwarsa.</p>
              <Button variant="outline" className="w-full" onClick={() => navigate({ to: "/auth" })}>Kembali ke halaman masuk</Button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="new-pw">Password baru</Label>
                <div className="relative">
                  <Input id="new-pw" type={show ? "text" : "password"} required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="pr-10" />
                  <button type="button" aria-label={show ? "Sembunyikan password" : "Tampilkan password"} onClick={() => setShow(!show)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-primary">
                    {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm-pw">Konfirmasi password baru</Label>
                <Input id="confirm-pw" type={show ? "text" : "password"} required minLength={6} value={confirm} onChange={(e) => setConfirm(e.target.value)} className="pr-10" />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Menyimpan…" : "Simpan Password Baru"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

import { Eye, EyeOff } from "lucide-react";
