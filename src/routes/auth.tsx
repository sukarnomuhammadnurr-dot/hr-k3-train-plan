import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowLeft,
  Building2,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Masuk Admin — TrainPlan" },
      {
        name: "description",
        content: "Halaman masuk admin TrainPlan Training Scheduler K3/HSE.",
      },
      { property: "og:title", content: "Masuk Admin — TrainPlan" },
      {
        property: "og:description",
        content: "Halaman masuk admin TrainPlan Training Scheduler K3/HSE.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "in" | "up" | "forgot";

function friendlyError(msg?: string) {
  if (!msg) return "Terjadi kesalahan. Silakan coba lagi.";
  const m = msg.toLowerCase();
  if (m.includes("invalid login credentials")) {
    return "Email atau kata sandi salah.";
  }
  if (m.includes("email not confirmed")) {
    return "Email belum dikonfirmasi. Cek inbox Anda terlebih dahulu.";
  }
  if (m.includes("user already registered")) {
    return "Email sudah terdaftar. Silakan masuk menggunakan akun Anda.";
  }
  if (m.includes("password should be at least")) {
    return "Kata sandi minimal 6 karakter.";
  }
  return msg;
}

function isEmailValid(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

function TrainPlanLoginLogo() {
  return (
    <div className="flex items-center gap-3 select-none">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white shadow-[0_8px_22px_rgba(8,30,68,0.22)] ring-1 ring-white/40">
        <svg
          viewBox="0 0 64 64"
          className="h-8 w-8"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Letter T - Deep Navy */}
          <path
            d="M11 16H36V23.5H27.25V48H19.75V23.5H11V16Z"
            fill="#081E44"
          />
          {/* Letter P - Electric Cobalt */}
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M32 16H45.5C51.8513 16 56 19.95 56 26C56 32.05 51.8513 36 45.5 36H39.5V48H32V16ZM39.5 23V29H45C47.5 29 48.8 27.85 48.8 26C48.8 24.15 47.5 23 45 23H39.5Z"
            fill="#1565FA"
          />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span className="text-[19px] font-bold tracking-tight text-white">
          TrainPlan
        </span>
        <span className="mt-1 text-[10px] font-semibold tracking-[0.18em] text-sky-200/80 uppercase">
          K3 / HSE Scheduler
        </span>
      </div>
    </div>
  );
}

function AuthPage() {
  const nav = useNavigate();
  const [mode, setMode] = useState<Mode>("in");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [company, setCompany] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [imgError, setImgError] = useState(false);

  const emailOk = isEmailValid(email);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;

    if (!emailOk) {
      toast.error("Format email tidak valid.");
      return;
    }

    if (mode !== "forgot" && pw.length < 6) {
      toast.error("Kata sandi minimal 6 karakter.");
      return;
    }

    if (mode === "up" && !company.trim()) {
      toast.error("Nama perusahaan wajib diisi.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password: pw,
        });
        if (error) {
          toast.error(friendlyError(error.message));
          return;
        }
        toast.success("Berhasil masuk.");
        nav({ to: "/" });
      } else if (mode === "up") {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password: pw,
          options: {
            data: {
              company_name: company.trim(),
            },
          },
        });
        if (error) {
          toast.error(friendlyError(error.message));
          return;
        }
        toast.success("Akun berhasil dibuat. Silakan cek email untuk verifikasi.");
        setMode("in");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo: `${window.location.origin}/auth`,
          }
        );
        if (error) {
          toast.error(friendlyError(error.message));
          return;
        }
        toast.success("Tautan reset password telah dikirim ke email Anda.");
        setMode("in");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="relative flex min-h-screen w-full flex-col overflow-hidden bg-[#f4f7fb] lg:flex-row"
      style={{
        backgroundImage:
          "radial-gradient(rgba(15, 23, 42, 0.075) 1px, transparent 1px)",
        backgroundSize: "22px 22px",
      }}
    >
      <style>{`
        @keyframes tp-float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }
        .tp-float {
          animation: tp-float 6s ease-in-out infinite;
        }
      `}</style>

      {/* Left Blue Wave Panel */}
      <div className="relative flex w-full shrink-0 flex-col justify-between overflow-hidden bg-gradient-to-br from-[#06183A] via-[#0B3175] to-[#1565FA] px-6 py-7 text-white lg:w-[50%] lg:px-12 lg:py-10">
        {/* Subtle decorative background glow */}
        <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-sky-400/15 blur-3xl" />
        <div className="pointer-events-none absolute right-0 bottom-0 h-96 w-96 rounded-full bg-blue-500/20 blur-3xl" />

        {/* Desktop Organic Wave Divider */}
        <svg
          viewBox="0 0 120 900"
          preserveAspectRatio="none"
          className="pointer-events-none absolute top-0 -right-[1px] z-20 hidden h-full w-24 text-[#f4f7fb] lg:block"
          aria-hidden="true"
        >
          <path
            d="M120,0 L120,900 L18,900 C78,740 8,570 52,410 C92,265 18,125 65,0 Z"
            fill="currentColor"
          />
        </svg>

        {/* Mobile Bottom Curve Divider */}
        <svg
          viewBox="0 0 1440 80"
          preserveAspectRatio="none"
          className="pointer-events-none absolute -bottom-[1px] left-0 z-20 h-8 w-full text-[#f4f7fb] lg:hidden"
          aria-hidden="true"
        >
          <path
            d="M0,32 C360,88 1080,-16 1440,40 L1440,80 L0,80 Z"
            fill="currentColor"
          />
        </svg>

        {/* Top Brand Logo (Login Only) */}
        <div className="relative z-10 flex items-center justify-between">
          <TrainPlanLoginLogo />
        </div>

        {/* Center Illustration with Soft Ambient Radial Glow */}
        <div className="relative z-10 my-6 flex flex-1 items-center justify-center lg:my-0 lg:pr-10">
          <div className="relative flex items-center justify-center">
            <div
              className="pointer-events-none absolute h-[76%] w-[76%] rounded-full bg-sky-300/25 blur-3xl"
              aria-hidden="true"
            />
            {!imgError ? (
              <img
                src="/training-illustration.png"
                alt="Ilustrasi Pelatihan K3/HSE TrainPlan"
                onError={() => setImgError(true)}
                className="tp-float relative z-10 w-full max-w-[270px] object-contain drop-shadow-[0_24px_40px_rgba(4,16,44,0.42)] sm:max-w-[350px] lg:max-w-[490px]"
              />
            ) : (
              <div className="relative z-10 flex h-64 w-64 items-center justify-center rounded-3xl border border-white/15 bg-white/10 text-center text-sm text-sky-100/80 backdrop-blur-md">
                TrainPlan K3 / HSE
              </div>
            )}
          </div>
        </div>

        {/* Bottom 2-Line Footer */}
        <div className="relative z-10 hidden flex-col gap-1 text-xs text-sky-100/80 lg:flex">
          <div>Platform penjadwalan pelatihan &amp; sertifikasi K3/HSE terpadu.</div>
          <div className="text-[11px] text-sky-100/50">
            Designed &amp; Developed by Sukarno M. Nur
          </div>
        </div>
      </div>

      {/* Right Clean Form Panel */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 py-10 sm:px-10 lg:px-16">
        <div className="w-full max-w-[430px]">
          {mode === "forgot" && (
            <button
              type="button"
              onClick={() => setMode("in")}
              className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-[#0B3175]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke halaman masuk
            </button>
          )}

          {/* Clean Heading (Without PORTAL ADMIN K3 / HSE badge) */}
          <div className="mb-7">
            <h1 className="text-[28px] font-bold tracking-tight text-[#081E44] sm:text-[32px]">
              {mode === "in"
                ? "Selamat Datang"
                : mode === "up"
                ? "Buat Akun Admin"
                : "Reset Password"}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
              {mode === "in"
                ? "Masuk untuk mengelola jadwal pelatihan dan sertifikasi."
                : mode === "up"
                ? "Daftarkan akun admin baru untuk perusahaan Anda."
                : "Masukkan email terdaftar untuk menerima tautan pemulihan."}
            </p>
          </div>

          {/* Floating Input Cards Form */}
          <form onSubmit={onSubmit} className="space-y-4">
            {mode === "up" && (
              <div className="group rounded-2xl border border-slate-200/85 bg-white/95 px-4 py-3 shadow-[0_6px_20px_rgba(15,23,42,0.04)] backdrop-blur-sm transition focus-within:border-[#1565FA] focus-within:ring-4 focus-within:ring-[#1565FA]/10">
                <label
                  htmlFor="auth-company"
                  className="block text-[11px] font-semibold tracking-wide text-slate-400 uppercase"
                >
                  Nama Perusahaan
                </label>
                <div className="mt-1 flex items-center gap-2.5">
                  <Building2 className="h-4 w-4 shrink-0 text-slate-400 transition group-focus-within:text-[#1565FA]" />
                  <input
                    id="auth-company"
                    type="text"
                    required
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="PT Nusantara Energi"
                    className="w-full bg-transparent text-sm font-medium text-slate-800 placeholder:text-slate-300 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* Email Input Card */}
            <div className="group rounded-2xl border border-slate-200/85 bg-white/95 px-4 py-3 shadow-[0_6px_20px_rgba(15,23,42,0.04)] backdrop-blur-sm transition focus-within:border-[#1565FA] focus-within:ring-4 focus-within:ring-[#1565FA]/10">
              <label
                htmlFor="auth-email"
                className="block text-[11px] font-semibold tracking-wide text-slate-400 uppercase"
              >
                Email
              </label>
              <div className="mt-1 flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-slate-400 transition group-focus-within:text-[#1565FA]" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@perusahaan.co.id"
                  className="w-full bg-transparent text-sm font-medium text-slate-800 placeholder:text-slate-300 focus:outline-none"
                />
                {emailOk && (
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                )}
              </div>
            </div>

            {/* Password Input Card */}
            {mode !== "forgot" && (
              <div className="group rounded-2xl border border-slate-200/85 bg-white/95 px-4 py-3 shadow-[0_6px_20px_rgba(15,23,42,0.04)] backdrop-blur-sm transition focus-within:border-[#1565FA] focus-within:ring-4 focus-within:ring-[#1565FA]/10">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="auth-password"
                    className="block text-[11px] font-semibold tracking-wide text-slate-400 uppercase"
                  >
                    Kata Sandi
                  </label>
                  {mode === "in" && (
                    <button
                      type="button"
                      onClick={() => setMode("forgot")}
                      className="text-[11px] font-semibold text-[#1565FA] transition hover:text-[#0B3175]"
                    >
                      Lupa password?
                    </button>
                  )}
                </div>
                <div className="mt-1 flex items-center gap-2.5">
                  <Lock className="h-4 w-4 shrink-0 text-slate-400 transition group-focus-within:text-[#1565FA]" />
                  <input
                    id="auth-password"
                    type={showPw ? "text" : "password"}
                    required
                    minLength={6}
                    autoComplete={
                      mode === "in" ? "current-password" : "new-password"
                    }
                    value={pw}
                    onChange={(e) => setPw(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-transparent text-sm font-medium text-slate-800 placeholder:text-slate-300 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((s) => !s)}
                    aria-label={
                      showPw
                        ? "Sembunyikan kata sandi"
                        : "Tampilkan kata sandi"
                    }
                    className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                  >
                    {showPw ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Action Pill Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0B3175] to-[#1565FA] px-7 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(21,101,250,0.28)] transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {mode === "in"
                  ? "Masuk"
                  : mode === "up"
                  ? "Daftar Sekarang"
                  : "Kirim Tautan Reset"}
              </button>

              {mode !== "forgot" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setMode(mode === "in" ? "up" : "in")}
                  className="inline-flex h-12 items-center justify-center rounded-full border border-slate-200 bg-white px-6 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.99] disabled:opacity-60"
                >
                  {mode === "in" ? "Daftar" : "Masuk"}
                </button>
              )}
            </div>
          </form>

          {/* Mobile Footer Fallback */}
          <div className="mt-10 flex flex-col gap-0.5 text-center text-[11px] text-slate-400 lg:hidden">
            <div>Platform penjadwalan pelatihan &amp; sertifikasi K3/HSE terpadu.</div>
            <div>Designed &amp; Developed by Sukarno M. Nur</div>
          </div>
        </div>
      </div>
    </div>
  );
}
