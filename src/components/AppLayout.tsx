import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import {
  LayoutDashboard, Users, BookOpen, CalendarDays, BarChart3, FileText,
  Menu, ShieldCheck, Palette, MessageSquareHeart, LogOut, Building2,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { superAdminQuery, useSettings } from "@/lib/appearance";
import { supabase } from "@/integrations/supabase/client";
import { useUserRole } from "@/hooks/useUserRole";

function SignOutButton() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={async () => {
        await qc.cancelQueries();
        qc.clear();
        await supabase.auth.signOut();
        navigate({ to: "/auth", replace: true });
      }}
      className="mx-3 mt-2 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent"
    >
      <LogOut className="h-4 w-4" /> Keluar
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

  return (
    <nav className="flex flex-col gap-1 px-3">
      {NAV.filter((i) => {
        if ("superOnly" in i && i.superOnly) return !!isSuper;
        if ("adminOnly" in i && i.adminOnly) return !isTrainer;
        return true;
      }).map((item) => {
        const active = item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              active
                ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-md"
                : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            )}
          >
            <item.icon className="h-4.5 w-4.5 shrink-0" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AppLogo({ className }: { className?: string }) {
  const s = useSettings();
  if (s?.logo_url)
    return <img src={s.logo_url} alt="Logo" className={cn("h-10 w-10 shrink-0 object-contain", className)} />;
  return (
    <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground shadow-md", className)}>
      <ShieldCheck className="h-5 w-5" />
    </div>
  );
}

function Brand() {
  const s = useSettings();
  return (
    <div className="flex items-center gap-3 px-5 py-6">
      <AppLogo />
      <div>
        <div className="text-base font-bold leading-tight text-sidebar-primary-foreground">{s?.name ?? "TrainPlan"}</div>
        <div className="text-[11px] tracking-wide text-sidebar-foreground/80">TrainPlan · {s?.code ?? "Training Scheduler"}</div>
      </div>
    </div>
  );
}

export function AppLayout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-screen">
      <aside className="no-print gradient-sidebar sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-sidebar-border md:flex">
        <Brand />
        <NavItems />
        <SignOutButton />
        <div className="mt-auto px-5 py-5 text-[11px] text-sidebar-foreground/60">
          © 2026 TrainPlan · Sistem Manajemen Training
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-card/80 px-4 backdrop-blur md:hidden">
          <Button variant="ghost" size="icon" onClick={() => setOpen(true)} aria-label="Buka menu">
            <Menu className="h-5 w-5" />
          </Button>
          <AppLogo className="h-8 w-8" />
          <span className="font-bold text-primary">TrainPlan</span>
        </header>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="left" className="gradient-sidebar w-72 border-sidebar-border p-0 text-sidebar-foreground">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <Brand />
            <NavItems onNavigate={() => setOpen(false)} />
            <SignOutButton />
          </SheetContent>
        </Sheet>
        <main className="print-area flex-1 p-4 md:p-8">{children}</main>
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
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
