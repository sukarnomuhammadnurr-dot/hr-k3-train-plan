import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Users,
  BookOpen,
  CalendarDays,
  BarChart3,
  FileText,
  Menu,
  ShieldCheck,
  Palette,
  MessageSquareHeart,
  LogOut,
  Building2,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { superAdminQuery, useSettings } from "@/lib/appearance";
import { supabase } from "@/integrations/supabase/client";
import { useUserRole } from "@/hooks/useUserRole";

function SidebarBackground() {
  const s = useSettings() as { sidebar_bg_url?: string | null } | null | undefined;
  const bg = s?.sidebar_bg_url;
  if (!bg) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      <img
        src={bg}
        alt=""
        className="h-full w-full object-cover object-bottom opacity-90"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(7, 30, 74, 0.99) 0%, rgba(7, 30, 74, 0.94) 38%, rgba(7, 30, 74, 0.65) 68%, rgba(7, 30, 74, 0.30) 100%)",
        }}
      />
    </div>
  );
}

function SignOutButton({ onAfterSignOut }: { onAfterSignOut?: () => void }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  return (
    <button
      type="button"
      disabled={signingOut}
      onClick={async () => {
        setSigningOut(true);
        try {
          await qc.cancelQueries();
          qc.clear();
          await supabase.auth.signOut();
          onAfterSignOut?.();
          navigate({ to: "/auth", replace: true });
        } finally {
          setSigningOut(false);
        }
      }}
      className="group flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-sidebar-foreground/85 transition-all duration-200 hover:bg-rose-500/20 hover:text-white active:scale-[0.98] disabled:opacity-60"
    >
      <LogOut className="h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5" />
      <span>{signingOut ? "Keluar..." : "Keluar"}</span>
    </button>
  );
}

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/trainer", label: "Trainer", icon: Users, adminOnly: true },
  { to: "/program", label: "Program Training", icon: BookOpen },
  { to: "/jadwal", label: "Jadwal", icon: CalendarDays },
  { to: "/grafik", label: "Grafik Kinerja Trainer", icon: BarChart3 },
  { to: "/laporan", label: "Laporan", icon: FileText },
  { to: "/evaluasi-trainer", label: "Evaluasi Trainer", icon: MessageSquareHeart },
  { to: "/pengaturan", label: "Pengaturan Perusahaan", icon: Palette, adminOnly: true },
  { to: "/perusahaan", label: "Super Admin", icon: Building2, superOnly: true },
] as const;

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data: isSuper } = useQuery(superAdminQuery);
  const { data: user } = useUserRole();
  const isTrainer = user?.role === "trainer";

  const visibleNav = NAV.filter((i) => {
    if ("superOnly" in i && i.superOnly) return !!isSuper;
    if ("adminOnly" in i && i.adminOnly) return !isTrainer;
    return true;
  });

  const activeIndex = visibleNav.findIndex((item) =>
    item.to === "/" ? pathname === "/" : pathname.startsWith(item.to),
  );

  return (
    <nav className="relative z-10 flex-1 overflow-y-auto pt-6 pb-4 pl-3 pr-0">
      <div className="relative flex flex-col gap-1">
        {activeIndex >= 0 && (
          <div
            aria-hidden="true"
            style={{
              transform: `translate3d(0, ${activeIndex * 48}px, 0)`,
            }}
            className="pointer-events-none absolute left-0 right-0 top-0 z-0 h-11 rounded-l-full bg-background transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-5 right-0 h-5 w-5 bg-background"
              style={{
                WebkitMaskImage: "radial-gradient(circle at 0 0, transparent 20px, black 20.5px)",
                maskImage: "radial-gradient(circle at 0 0, transparent 20px, black 20.5px)",
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-5 right-0 h-5 w-5 bg-background"
              style={{
                WebkitMaskImage: "radial-gradient(circle at 0 100%, transparent 20px, black 20.5px)",
                maskImage: "radial-gradient(circle at 0 100%, transparent 20px, black 20.5px)",
              }}
            />
          </div>
        )}

        {visibleNav.map((item, idx) => {
          const active = idx === activeIndex;
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={cn(
                "group relative z-10 flex h-11 items-center gap-3 rounded-l-full pl-4 pr-4 text-sm transition-colors duration-200 active:scale-[0.98]",
                active
                  ? "font-semibold text-primary"
                  : "mr-3 rounded-r-full font-medium text-sidebar-foreground/85 hover:bg-white/10 hover:text-white",
              )}
            >
              <item.icon
                className={cn(
                  "h-[18px] w-[18px] shrink-0 transition-transform duration-200",
                  active ? "scale-110 text-primary" : "group-hover:translate-x-0.5",
                )}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function AppLogo({ className }: { className?: string }) {
  const s = useSettings();
  if (s?.logo_url) {
    return (
      <div
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/95 p-1 shadow-sm ring-1 ring-white/25 transition-transform duration-300",
          className,
        )}
      >
        <img src={s.logo_url} alt="Logo" className="h-full w-full object-contain" />
      </div>
    );
  }
  return (
    <div
      className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground shadow-sm ring-1 ring-white/20 transition-transform duration-300",
        className,
      )}
    >
      <ShieldCheck className="h-5 w-5" />
    </div>
  );
}

function Brand() {
  const s = useSettings();
  return (
    <div className="group relative z-10 flex items-center gap-3 border-b border-white/10 px-5 py-5">
      <AppLogo className="group-hover:scale-105" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-base font-bold leading-tight tracking-tight text-sidebar-primary-foreground">
          {s?.name ?? "TrainPlan"}
        </div>
        <div className="mt-0.5 truncate text-[11px] font-medium tracking-wide text-sidebar-foreground/70">
          TrainPlan · {s?.code ?? "Training Scheduler"}
        </div>
      </div>
    </div>
  );
}

export function AppLayout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <div className="flex min-h-screen bg-background">
      <style>{`
        @keyframes tpPageIn {
          from {
            opacity: 0;
            transform: translate3d(0, 8px, 0);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0);
          }
        }
        .tp-page-enter {
          animation: tpPageIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) both;
          will-change: transform, opacity;
        }
      `}</style>

      <aside className="no-print gradient-sidebar relative sticky top-0 hidden h-screen w-64 shrink-0 flex-col overflow-hidden md:flex">
        <SidebarBackground />
        <Brand />
        <NavItems />
        <div className="relative z-10 mt-auto border-t border-white/10 p-3">
          <SignOutButton />
          <div className="px-3.5 pt-2.5 pb-1 text-[11px] text-sidebar-foreground/60">
            © 2026 TrainPlan · Manajemen Training
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col bg-background">
        <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border/70 bg-card/85 px-4 backdrop-blur-md md:hidden">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setOpen(true)}
            aria-label="Buka menu"
            className="transition-transform active:scale-95"
          >
            <Menu className="h-5 w-5" />
          </Button>
          <AppLogo className="h-8 w-8 rounded-lg" />
          <span className="truncate font-bold tracking-tight text-primary">TrainPlan</span>
        </header>

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent
            side="left"
            className="gradient-sidebar relative flex w-72 flex-col overflow-hidden border-0 p-0 text-sidebar-foreground"
          >
            <SidebarBackground />
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <Brand />
            <NavItems onNavigate={() => setOpen(false)} />
            <div className="relative z-10 mt-auto border-t border-white/10 p-3">
              <SignOutButton onAfterSignOut={() => setOpen(false)} />
              <div className="px-3.5 pt-2.5 pb-1 text-[11px] text-sidebar-foreground/60">
                © 2026 TrainPlan · Manajemen Training
              </div>
            </div>
          </SheetContent>
        </Sheet>

        <main className="print-area flex-1 p-4 md:p-8">
          <div key={pathname} className="tp-page-enter w-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string | undefined;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 border-b border-border/70 pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-[28px]">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
