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
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-[0_6px_18px_rgba(0,40,90,0.22)]">
        <svg
          viewBox="0 0 64 64"
          className="h-7 w-7"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M11 16H36V23.5H27.25V48H19.75V23.5H11V16Z"
            fill="#081E44"
          />
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M32 16H45.5C51.8513 16 56 19.95 56 26C56 32.05 51.8513 36 45.5 36H39.5V48H32V16ZM39.5 23V29H45C47.5 29 48.8 27.85 48.8 26C48.8 24.15 47.5 23 45 23H39.5Z"
            fill="#1565FA"
          />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span className="text-[18px] font-bold tracking-tight text-white">
          TrainPlan
        </span>
        <span className="mt-1 text-[11px] font-medium text-sky-100/85">
          Training Scheduler K3 / HSE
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
    <div className="relative flex min-h-screen w-full flex-col overflow-hidden bg-[#f8fafc] lg:flex-row">
      <style>{`
        @keyframes tp-float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-8px); }
        }
        .tp-float {
          animation: tp-float 6s ease-in-out infinite;
        }
      `}</style>

      {/* Partial Faded Dot-Grid Background (Right / Outer Area Only) */}
      <div
        className="pointer-events-none absolute inset-0 z-0 hidden lg:block"
        style={{
          backgroundImage:
            "radial-gradient(rgba(148, 163, 184, 0.36) 1.3px, transparent 1.3px)",
          backgroundSize: "20px 20px",
          WebkitMaskImage:
            "radial-gradient(ellipse 62% 85% at 92% 42%, rgba(0,0,0,1) 20%, rgba(0,0,0,0.45) 55%, rgba(0,0,0,0) 88%)",
          maskImage:
            "radial-gradient(ellipse 62% 85% at 92% 42%, rgba(0,0,0,1) 20%, rgba(0,0,0,0.45) 55%, rgba(0,0,0,0) 88%)",
        }}
        aria-hidden="true"
      />

      {/* Desktop Left Blue S-Curve Wave Background */}
      <div className="pointer-events-none absolute inset-y-0 left-0 z-0 hidden w-[56%] lg:block">
        <svg
          viewBox="0 0 800 1000"
          preserveAspectRatio="none"
          className="h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="tpWaveGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#004999" />
              <stop offset="50%" stopColor="#0069C0" />
              <stop offset="100%" stopColor="#0089DF" />
            </linearGradient>
          </defs>
          <path
            d="M0,0 L560,0 C495,190 545,350 675,540 C795,715 745,875 615,1000 L0,1000 Z"
            fill="url(#tpWaveGrad)"
          />
        </svg>
      </div>

      {/* Left Column Content */}
      <div className="relative z-10 flex w-full shrink-0 flex-col justify-between bg-gradient-to-br from-[#004999] via-[#0069C0] to-[#0089DF] px-6 py-7 text-white lg:w-[48%] lg:bg-none lg:px-11 lg:py-9">
        {/* Mobile Bottom Curve */}
        <svg
          viewBox="0 0 1440 80"
          preserveAspectRatio="none"
          className="pointer-events-none absolute -bottom-[1px] left-0 z-20 h-8 w-full text-[#f8fafc] lg:hidden"
          aria-hidden="true"
        >
          <path
            d="M0,32 C360,88 1080,-16 1440,40 L1440,80 L0,80 Z"
            fill="currentColor"
          />
        </svg>

        {/* Top-Left Brand Logo (Login Only) */}
        <div className="relative z-10">
          <TrainPlanLoginLogo />
        </div>

        {/* Center Illustration + Soft Ambient Glow */}
        <div className="relative z-10 my-6 flex flex-1 items-center justify-center lg:my-0 lg:pr-6">
          <div className="relative flex items-center justify-center">
            <div
              className="pointer-events-none absolute h-[78%] w-[78%] rounded-full bg-sky-200/30 blur-3xl"
              aria-hidden="true"
            />
            {!imgError ? (
              <img
                src="/training-illustration.png"
                alt="Ilustrasi Pelatihan K3/HSE TrainPlan"
                onError={() => setImgError(true)}
                className="tp-float relative z-10 w-full max-w-[260px] object-contain drop-shadow-[0_22px_36px_rgba(0,38,90,0.35)] sm:max-w-[340px] lg:max-w-[460px]"
              />
            ) : (
              <div className="relative z-10 flex h-60 w-60 items-center justify-center rounded-3xl border border-white/20 bg-white/10 text-sm text-sky-100 backdrop-blur-md">
                TrainPlan K3 / HSE
              </div>
            )}
          </div>
        </div>

        {/* Bottom-Left 2-Line Footer */}
        <div className="relative z-10 hidden flex-col gap-1 text-xs text-sky-100/80 lg:flex">
          <div>Platform penjadwalan pelatihan &amp; sertifikasi K3/HSE terpadu.</div>
          <div className="text-[11px] text-sky-100/50">
            Designed &amp; Developed by Sukarno M. Nur
          </div>
        </div>
      </div>

      {/* Right Column Form */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 py-10 sm:px-10 lg:px-16">
        <div className="w-full max-w-[420px]">
          {mode === "forgot" && (
            <button
              type="button"
              onClick={() => setMode("in")}
              className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-[#004999]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke halaman masuk
            </button>
          )}

          {/* Heading */}
          <div className="mb-7">
            <h1 className="text-[28px] font-bold tracking-tight text-[#0A2E5C] sm:text-[32px]">
              {mode === "in"
                ? "Selamat Datang"
                : mode === "up"
                ? "Buat Akun Admin"
                : "Reset Password"}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
              {mode === "in"
                ? "Masuk sebagai admin untuk mengelola jadwal training K3/HSE perusahaan Anda."
                : mode === "up"
                ? "Daftarkan akun admin baru untuk perusahaan Anda."
                : "Masukkan email terdaftar untuk menerima tautan pemulihan."}
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            {mode === "up" && (
              <div className="group flex items-center gap-3.5 rounded-2xl border border-slate-200/75 bg-white px-4 py-3 shadow-[0_6px_22px_rgba(15,23,42,0.05)] transition focus-within:border-[#0069C0] focus-within:ring-4 focus-within:ring-[#0069C0]/10">
                <Building2 className="h-5 w-5 shrink-0 text-slate-400 transition group-focus-within:text-[#0069C0]" />
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="auth-company"
                    className="block text-[10px] font-semibold tracking-wider text-slate-400 uppercase"
                  >
                    Nama Perusahaan
                  </label>
                  <input
                    id="auth-company"
                    type="text"
                    required
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="PT Nusantara Energi"
                    className="mt-0.5 w-full bg-transparent text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* Email Card */}
            <div className="group flex items-center gap-3.5 rounded-2xl border border-slate-200/75 bg-white px-4 py-3 shadow-[0_6px_22px_rgba(15,23,42,0.05)] transition focus-within:border-[#0069C0] focus-within:ring-4 focus-within:ring-[#0069C0]/10">
              <Mail className="h-5 w-5 shrink-0 text-slate-400 transition group-focus-within:text-[#0069C0]" />
              <div className="min-w-0 flex-1">
                <label
                  htmlFor="auth-email"
                  className="block text-[10px] font-semibold tracking-wider text-slate-400 uppercase"
                >
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@perusahaan.co.id"
                  className="mt-0.5 w-full bg-transparent text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              {emailOk && (
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  <Check className="h-3.5 w-3.5" />
                </span>
              )}
            </div>

            {/* Password Card */}
            {mode !== "forgot" && (
              <div>
                <div className="group flex items-center gap-3.5 rounded-2xl border border-slate-200/75 bg-white px-4 py-3 shadow-[0_6px_22px_rgba(15,23,42,0.05)] transition focus-within:border-[#0069C0] focus-within:ring-4 focus-within:ring-[#0069C0]/10">
                  <Lock className="h-5 w-5 shrink-0 text-slate-400 transition group-focus-within:text-[#0069C0]" />
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor="auth-password"
                      className="block text-[10px] font-semibold tracking-wider text-slate-400 uppercase"
                    >
                      Kata Sandi
                    </label>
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
                      placeholder="Minimal 6 karakter"
                      className="mt-0.5 w-full bg-transparent text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>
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

                {mode === "in" && (
                  <div className="mt-2.5 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setMode("forgot")}
                      className="text-xs font-semibold text-[#0066CC] transition hover:text-[#004999]"
                    >
                      Lupa password?
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 50/50 Pill Buttons */}
            <div className="grid grid-cols-2 gap-3.5 pt-2">
              <button
                type="submit"
                disabled={busy}
                className={`inline-flex h-12 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0059A8] to-[#007AD9] px-6 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(0,105,192,0.28)] transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 ${
                  mode === "forgot" ? "col-span-2" : ""
                }`}
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {mode === "in"
                  ? "Masuk"
                  : mode === "up"
                  ? "Daftar"
                  : "Kirim Tautan Reset"}
              </button>

              {mode !== "forgot" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setMode(mode === "in" ? "up" : "in")}
                  className="inline-flex h-12 items-center justify-center rounded-full border border-slate-200/85 bg-white px-6 text-sm font-semibold text-slate-800 shadow-[0_4px_14px_rgba(15,23,42,0.04)] transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.99] disabled:opacity-60"
                >
                  {mode === "in" ? "Daftar" : "Masuk"}
                </button>
              )}
            </div>
          </form>

          <p className="mt-6 text-xs text-slate-400">
            Setiap perusahaan memiliki data yang terpisah.
          </p>

          {/* Mobile Footer */}
          <div className="mt-8 flex flex-col gap-0.5 text-center text-[11px] text-slate-400 lg:hidden">
            <div>Platform penjadwalan pelatihan &amp; sertifikasi K3/HSE terpadu.</div>
            <div>Designed &amp; Developed by Sukarno M. Nur</div>
          </div>
        </div>
      </div>
    </div>
  );
}
