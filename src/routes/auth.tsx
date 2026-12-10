import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Building2, Check, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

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

function TrainPlanLoginLogo() {
  return (
    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-md ring-1 ring-white/30">
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <path
          d="M6 12 H40 L31 21 H24 V42 L15 51 V21 H6 Z"
          fill="#081E44"
        />
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M44 12 H52 L58 18 V32 L50 40 H39 V43 L30 52 V26 Z M39 21 V31 H48 L50 29 V23 L48 21 Z"
          fill="#1565FA"
        />
      </svg>
    </div>
  );
}

type Mode = "in" | "up" | "forgot";

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("in");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);

  const isEmailValid = /\S+@\S+\.\S+/.test(email);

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
    if (busy) return;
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
          options: {
            emailRedirectTo: window.location.origin,
            data: { company_name: company.trim() },
          },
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
    <div className="relative min-h-screen w-full overflow-hidden bg-[#f4f7fb] text-slate-900">
      <style>{`
        @keyframes tpFloat {
          0%, 100% { transform: translate3d(0, 0, 0); }
          50% { transform: translate3d(0, -8px, 0); }
        }
        @keyframes tpFadeUp {
          from { opacity: 0; transform: translate3d(0, 14px, 0); }
          to { opacity: 1; transform: translate3d(0, 0, 0); }
        }
        .tp-float {
          animation: tpFloat 5.5s ease-in-out infinite;
          will-change: transform;
        }
        .tp-fade-up {
          animation: tpFadeUp 0.45s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>
      <div className="grid min-h-screen w-full grid-cols-1 lg:grid-cols-12">
        {/* KIRI: GELOMBANG BIRU ORGANIK + ILUSTRASI TRAINING */}
        <div className="relative flex min-h-[340px] flex-col justify-between overflow-hidden p-6 sm:p-10 lg:col-span-6 lg:min-h-screen lg:p-12">
          {/* Wave Desktop */}
          <svg
            viewBox="0 0 700 800"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
          >
            <defs>
              <linearGradient id="tpBlueWaveDesktop" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#004e9f" />
                <stop offset="55%" stopColor="#0284c7" />
                <stop offset="100%" stopColor="#0ea5e9" />
              </linearGradient>
            </defs>
            <path
              d="M0,0 L460,0 C400,150 520,240 610,330 C710,430 690,650 500,800 L0,800 Z"
              fill="url(#tpBlueWaveDesktop)"
            />
          </svg>

          {/* Wave Mobile */}
          <svg
            viewBox="0 0 400 280"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 block h-full w-full lg:hidden"
          >
            <defs>
              <linearGradient id="tpBlueWaveMobile" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#004e9f" />
                <stop offset="100%" stopColor="#0284c7" />
              </linearGradient>
            </defs>
            <path
              d="M0,0 L400,0 L400,205 C300,265 130,275 0,230 Z"
              fill="url(#tpBlueWaveMobile)"
            />
          </svg>

          {/* Brand Header (khusus halaman Login) */}
          <div className="relative z-10 flex items-center gap-3 text-white">
            <TrainPlanLoginLogo />
            <div>
              <div className="text-lg font-extrabold tracking-tight text-white">TrainPlan</div>
              <div className="text-xs font-medium text-sky-100">Training Scheduler K3 / HSE</div>
            </div>
          </div>

          {/* Ilustrasi Training */}
          <div className="relative z-10 flex flex-1 items-center justify-center py-4 lg:py-8">
            <img
              src="/training-illustration.png"
              alt="Ilustrasi Sesi Training K3 dan HSE"
              className="tp-float w-full max-w-[260px] object-contain drop-shadow-[0_20px_30px_rgba(0,47,101,0.35)] sm:max-w-[340px] lg:max-w-[430px]"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          </div>

          <div className="relative z-10 hidden flex-col gap-1 text-xs text-sky-100/80 lg:flex">
            <div>Platform penjadwalan pelatihan &amp; sertifikasi K3/HSE terpadu.</div>
            <div className="text-[11px] text-sky-100/50">Designed &amp; Developed by Sukarno M. Nur</div>
          </div>
        </div>

        {/* KANAN: FORM AUTH */}
        <div className="flex items-center justify-center p-6 sm:p-10 lg:col-span-6 lg:p-14">
          <div key={mode} className="tp-fade-up w-full max-w-md space-y-6">
            {/* Heading */}
            <div className="space-y-1.5">
              <h1 className="text-3xl font-extrabold tracking-tight text-[#004e9f] sm:text-4xl">
                {mode === "in" ? "Selamat Datang" : mode === "up" ? "Buat Akun Admin" : "Reset Password"}
              </h1>
              <p className="text-sm leading-relaxed text-slate-500">
                {mode === "in"
                  ? "Masuk sebagai admin untuk mengelola jadwal training K3/HSE perusahaan Anda."
                  : mode === "up"
                    ? "Daftarkan perusahaan Anda untuk mulai mengatur jadwal training K3/HSE."
                    : "Masukkan email Anda. Kami akan mengirim tautan untuk membuat password baru."}
              </p>
            </div>

            {/* Form */}
            <form onSubmit={submit} className="space-y-3.5">
              {mode === "up" && (
                <div className="space-y-1">
                  <label
                    htmlFor="company"
                    className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm transition-all focus-within:border-[#0284c7] focus-within:ring-2 focus-within:ring-[#0284c7]/15"
                  >
                    <Building2 className="h-5 w-5 shrink-0 text-slate-400" />
                    <div className="flex-1">
                      <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        Nama Perusahaan
                      </span>
                      <input
                        id="company"
                        required
                        placeholder="PT Contoh Sejahtera"
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        className="w-full border-0 bg-transparent p-0 text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-0"
                      />
                    </div>
                  </label>
                  <p className="px-1 text-xs text-slate-500">
                    Perusahaan baru otomatis mendapat Company ID, dan Anda menjadi admin-nya.
                  </p>
                </div>
              )}

              <label
                htmlFor="email"
                className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm transition-all focus-within:border-[#0284c7] focus-within:ring-2 focus-within:ring-[#0284c7]/15"
              >
                <Mail className="h-5 w-5 shrink-0 text-slate-400" />
                <div className="flex-1">
                  <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Email
                  </span>
                  <input
                    id="email"
                    type="email"
                    required
                    placeholder="nama@perusahaan.co.id"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full border-0 bg-transparent p-0 text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-0"
                  />
                </div>
                {isEmailValid && (
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                )}
              </label>

              {mode !== "forgot" && (
                <label
                  htmlFor="pw"
                  className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm transition-all focus-within:border-[#0284c7] focus-within:ring-2 focus-within:ring-[#0284c7]/15"
                >
                  <Lock className="h-5 w-5 shrink-0 text-slate-400" />
                  <div className="flex-1">
                    <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Kata Sandi
                    </span>
                    <input
                      id="pw"
                      type={showPw ? "text" : "password"}
                      required
                      minLength={6}
                      placeholder="Minimal 6 karakter"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full border-0 bg-transparent p-0 text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-0"
                    />
                  </div>
                  <button
                    type="button"
                    aria-label={showPw ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                    onClick={() => setShowPw(!showPw)}
                    className="rounded-lg p-1 text-slate-400 transition-colors hover:text-[#0284c7]"
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </label>
              )}

              {mode === "in" && (
                <div className="flex justify-end px-1">
                  <button
                    type="button"
                    onClick={() => setMode("forgot")}
                    className="text-xs font-semibold text-[#0284c7] transition-colors hover:text-[#004e9f] hover:underline"
                  >
                    Lupa password?
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-full bg-gradient-to-r from-[#004e9f] to-[#0284c7] px-6 text-sm font-bold text-white shadow-lg shadow-sky-600/25 transition-all hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {mode === "in" ? "Masuk" : mode === "up" ? "Daftar" : "Kirim Tautan Reset"}
                </button>
                {mode !== "forgot" ? (
                  <button
                    type="button"
                    onClick={() => setMode(mode === "in" ? "up" : "in")}
                    className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-full border border-slate-200 bg-white px-6 text-sm font-semibold text-slate-700 shadow-sm transition-all hover:border-[#0284c7]/40 hover:bg-sky-50/50 hover:text-[#004e9f] active:scale-[0.98]"
                  >
                    {mode === "in" ? "Daftar" : "Masuk"}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setMode("in")}
                    className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 shadow-sm transition-all hover:bg-slate-50"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Kembali
                  </button>
                )}
              </div>
            </form>

            {mode !== "forgot" && (
              <p className="pt-2 text-xs text-slate-400">
                Setiap perusahaan memiliki data yang terpisah.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
