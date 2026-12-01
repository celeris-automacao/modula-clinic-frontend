import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Users,
  Stethoscope,
  Activity,
  CalendarDays,
  Menu,
  X,
  LogOut,
  CreditCard,
  Paintbrush,
  Building2,
  Check,
  ChevronsUpDown,
  MessageCircle,
  Headset,
  Globe,
  ExternalLink,
  Wallet,
  Rss,
  Shield,
  ClipboardList,
  Package,
  Pin,
  PinOff,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  useGetMe,
  useGetClinicSettings,
  useGetClinicBranding,
  useListMyClinics,
  useSelectClinic,
  useGetUnreadMessageCount,
  getGetUnreadMessageCountQueryKey,
  useGetClinicPublicPageLink,
} from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { UserAvatar } from "@/components/Avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { useChatEvents } from "@/hooks/useChatEvents";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const navItems = [
  { href: "/admin/clinics", label: "Gerenciar Clínicas", icon: Building2, roles: ["super_admin"] },
  { href: "/admin/leads", label: "Leads Comerciais", icon: ClipboardList, roles: ["super_admin"] },
  { href: "/dashboard", label: "Visão Geral", icon: LayoutDashboard, roles: ["clinic_owner", "profissional_saude", "secretaria"] },
  { href: "/patients", label: "Pacientes", icon: Users, roles: ["clinic_owner", "profissional_saude", "secretaria"] },
  { href: "/doctors", label: "Equipe de Saúde", icon: Stethoscope, roles: ["clinic_owner"] },
  { href: "/secretarias", label: "Secretárias", icon: Headset, roles: ["clinic_owner"] },
  { href: "/conversations", label: "Mensagens", icon: MessageCircle, roles: ["clinic_owner", "profissional_saude", "secretaria"] },
  { href: "/comunidade", label: "Comunidade", icon: Rss, roles: ["clinic_owner", "profissional_saude", "secretaria", "patient"] },
  { href: "/agenda", label: "Agenda", icon: CalendarDays, roles: ["clinic_owner", "profissional_saude", "secretaria"] },
  { href: "/leads", label: "Solicitações e Leads", icon: ClipboardList, roles: ["clinic_owner", "secretaria"] },
  { href: "/packages", label: "Programas", icon: Package, roles: ["clinic_owner", "secretaria"] },
  { href: "/forms", label: "Questionários", icon: ClipboardList, roles: ["clinic_owner", "profissional_saude"] },
  { href: "/activity", label: "Atividade", icon: Activity, roles: ["clinic_owner"] },
  { href: "/finance", label: "Financeiro", icon: Wallet, roles: ["clinic_owner"] },
  { href: "/billing", label: "Plano", icon: CreditCard, roles: ["clinic_owner"] },
  { href: "/lgpd", label: "Privacidade & LGPD", icon: Shield, roles: ["clinic_owner"] },
  { href: "/branding", label: "Identidade Visual", icon: Paintbrush, roles: ["clinic_owner"] },
  { href: "/public-page", label: "Página Pública", icon: Globe, roles: ["clinic_owner"] },
  { href: "/clinics", label: "Clínicas", icon: Building2, roles: ["clinic_owner"] },
];

interface AppShellProps {
  children: React.ReactNode;
}

const PLAN_BADGES: Record<string, { label: string; color: string }> = {
  basic: { label: "Basic", color: "bg-blue-100 text-blue-700" },
  pro: { label: "Pro", color: "bg-emerald-100 text-emerald-700" },
  professional: { label: "Professional", color: "bg-violet-100 text-violet-700" },
  enterprise: { label: "Enterprise", color: "bg-slate-100 text-slate-700" },
};

export function AppShell({ children }: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pinned, setPinned] = useState(() => {
    try {
      return localStorage.getItem("sidebar-pinned") === "1";
    } catch {
      return false;
    }
  });
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem("sidebar-collapsed") === "1";
    } catch {
      return false;
    }
  });
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("sidebar-collapsed", next ? "1" : "0");
      } catch {
        // storage unavailable: preference only lasts for this session
      }
      return next;
    });
  }
  // Icon-only rail applies whenever the sidebar is shown inline (desktop or pinned), never in the mobile drawer.
  const rail = collapsed && (pinned || isDesktop);
  function togglePinned() {
    setPinned((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("sidebar-pinned", next ? "1" : "0");
      } catch {
        // storage unavailable: pin only lasts for this session
      }
      return next;
    });
    setSidebarOpen(false);
  }
  const [location] = useLocation();
  useChatEvents();
  const { clinicId, setClinic, signOut } = useAuth();
  const { data: me } = useGetMe();
  const { data: clinicSettings } = useGetClinicSettings({
    query: { enabled: me?.role === "clinic_owner", queryKey: ["clinic-settings"] },
  });
  const { data: branding } = useGetClinicBranding(
    clinicId === null ? undefined : { clinicId },
    { query: { enabled: clinicId !== null, queryKey: ["clinic-branding", clinicId] } },
  );
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: myClinics } = useListMyClinics({
    query: { enabled: me?.role === "clinic_owner", queryKey: ["my-clinics"] },
  });
  const selectClinicMutation = useSelectClinic();
  const { data: unreadData } = useGetUnreadMessageCount({
    query: {
      enabled: me?.role === "profissional_saude" || me?.role === "secretaria",
      queryKey: getGetUnreadMessageCountQueryKey(),
      refetchInterval: 15_000,
    },
  });
  const unreadCount = unreadData?.count ?? 0;
  const { data: publicPageLink } = useGetClinicPublicPageLink({
    query: { enabled: !!me, queryKey: ["clinic-public-page-link"] },
  });

  const clinicName = branding?.clinicName ?? "";
  const visibleNav = navItems.filter((item) => me && item.roles.includes(me.role));

  function handleSwitchClinic(id: number, name: string) {
    if (id === clinicId || selectClinicMutation.isPending) return;
    selectClinicMutation.mutate(
      { data: { clinicId: id } },
      {
        onSuccess: (data) => {
          setClinic(id, name, data.token);
          queryClient.clear();
          setSidebarOpen(false);
        },
        onError: () => {
          toast({ title: "Não foi possível trocar de clínica", variant: "destructive" });
        },
      }
    );
  }

  return (
    <div className="flex min-h-[100dvh] bg-background">
      {/* Mobile overlay */}
      {sidebarOpen && !pinned && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-[100dvh] max-w-full flex-col overflow-y-auto bg-card border-r border-card-border transition-[transform,width] duration-300 lg:sticky lg:top-0 lg:self-start lg:translate-x-0 lg:z-auto",
          rail ? "w-16" : "w-64",
          pinned
            ? "sticky top-0 self-start shrink-0 translate-x-0 z-auto"
            : sidebarOpen
              ? "translate-x-0"
              : "-translate-x-full"
        )}
      >
        <div className={cn("flex shrink-0 items-center gap-2 border-b border-card-border", rail ? "flex-col px-2 py-3" : "px-6 py-5")}>
          {!rail && <p className="text-sm font-bold text-foreground leading-tight break-words flex-1 min-w-0">{clinicName}</p>}
          {(() => {
            const inline = pinned || isDesktop;
            // One button: drawer -> pin; inline -> minimize/expand; minimized on mobile -> unpin (back to drawer).
            const action = !inline ? "pin" : !collapsed ? "collapse" : isDesktop ? "expand" : "unpin";
            const config = {
              pin: { label: "Manter menu sempre visível", icon: Pin, run: togglePinned },
              collapse: { label: "Minimizar menu", icon: PanelLeftClose, run: toggleCollapsed },
              expand: { label: "Expandir menu", icon: PanelLeftOpen, run: toggleCollapsed },
              unpin: {
                label: "Ocultar menu",
                icon: PinOff,
                run: () => {
                  togglePinned();
                  toggleCollapsed();
                },
              },
            }[action];
            const Icon = config.icon;
            return (
              <button
                className={cn("text-muted-foreground flex-shrink-0 hover:text-foreground", rail ? "" : "ml-auto", action === "pin" && "lg:hidden")}
                onClick={config.run}
                title={config.label}
                aria-label={config.label}
                data-testid="button-sidebar-mode"
              >
                <Icon className="h-5 w-5" />
              </button>
            );
          })()}
          {!pinned && (
            <button
              className="lg:hidden text-muted-foreground flex-shrink-0"
              onClick={() => setSidebarOpen(false)}
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Clinic switcher */}
        {!rail && me?.role === "clinic_owner" && myClinics && myClinics.length > 1 && (
          <div className="shrink-0 px-4 pt-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="flex w-full items-center gap-2 rounded-lg border border-card-border px-3 py-2 text-left text-sm hover:bg-secondary transition-colors disabled:opacity-60"
                  disabled={selectClinicMutation.isPending}
                  title="Trocar clínica"
                >
                  <Building2 className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <span className="flex-1 min-w-0 break-words font-medium text-foreground">
                    {myClinics.find((c) => c.id === clinicId)?.name ?? "Selecionar clínica"}
                  </span>
                  <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                {myClinics.map((clinic) => (
                  <DropdownMenuItem
                    key={clinic.id}
                    onClick={() => handleSwitchClinic(clinic.id, clinic.name)}
                    className="gap-2"
                  >
                    <span className="flex-1 min-w-0 break-words">{clinic.name}</span>
                    {clinic.id === clinicId && <Check className="h-4 w-4 text-primary flex-shrink-0" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}

        {/* Nav */}
        <nav aria-label="Navegação principal" tabIndex={0} className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain py-4 space-y-1", rail ? "px-2" : "px-4")}>
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = location === item.href || location.startsWith(item.href + "/");
            const showBadge = item.href === "/conversations" && unreadCount > 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                title={rail ? item.label : undefined}
                className={cn(
                  "relative flex items-center gap-3 rounded-lg py-2.5 text-sm font-medium transition-colors",
                  rail ? "justify-center px-0" : "px-3",
                  active
                    ? "bg-primary text-white"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 flex-shrink-0" />
                {!rail && <span className="flex-1">{item.label}</span>}
                {showBadge && (
                  <span
                    className={cn(
                      "flex-shrink-0 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-semibold flex items-center justify-center",
                      rail && "absolute -top-1 -right-0.5",
                      active ? "bg-white text-primary" : "bg-primary text-white"
                    )}
                  >
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Plan badge for clinic_owner */}
        {!rail && me?.role === "clinic_owner" && clinicSettings && (() => {
          const badge = PLAN_BADGES[clinicSettings.plan] ?? PLAN_BADGES.basic;
          const limitReached = clinicSettings.doctorLimit != null &&
            clinicSettings.doctorCount >= clinicSettings.doctorLimit;
          return (
            <div className="shrink-0 px-4 pb-2">
              <div className={`flex items-center justify-between px-3 py-2 rounded-lg ${badge.color}`}>
                <div className="flex items-center gap-1.5">
                  <CreditCard className="h-3.5 w-3.5" />
                  <span className="text-xs font-semibold">{badge.label}</span>
                </div>
                <span className={`text-[10px] font-medium ${limitReached ? "text-red-600" : ""}`}>
                  {clinicSettings.doctorCount}/{clinicSettings.doctorLimit ?? "∞"}
                  {" "}médicos
                </span>
              </div>
            </div>
          );
        })()}

        {/* Public page shortcut */}
        {!rail && publicPageLink && (publicPageLink.published || me?.role === "clinic_owner") && (
          <div className="shrink-0 px-4 pb-2">
            {publicPageLink.published && publicPageLink.slug ? (
              <a
                href={`${BASE}/p/${publicPageLink.slug}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                data-testid="link-view-public-page"
              >
                <Globe className="h-4 w-4 flex-shrink-0" />
                <span className="flex-1">Ver página pública</span>
                <ExternalLink className="h-3.5 w-3.5 flex-shrink-0" />
              </a>
            ) : (
              <Link href="/public-page">
                <a
                  onClick={() => setSidebarOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                  data-testid="link-setup-public-page"
                >
                  <Globe className="h-4 w-4 flex-shrink-0" />
                  <span className="flex-1">Configurar página pública</span>
                </a>
              </Link>
            )}
          </div>
        )}

        {/* User info */}
        <div className={cn("flex shrink-0 items-center border-t border-card-border", rail ? "flex-col gap-2 px-2 py-3" : "gap-3 px-4 py-4")}>
          <Link href="/profile" className="flex-shrink-0" onClick={() => setSidebarOpen(false)} title="Meu Perfil">
            <UserAvatar
              name={me?.name}
              avatarUrl={me?.avatarUrl}
              size="sm"
              colorClass="bg-primary/10 text-primary"
            />
          </Link>
          {!rail && (
          <Link href="/profile" className="block flex-1 min-w-0" onClick={() => setSidebarOpen(false)}>
            <p className="text-sm font-medium text-foreground break-words hover:underline">{me?.name}</p>
            <p className="text-xs text-muted-foreground capitalize">
              {me?.role === "clinic_owner"
                ? "Proprietário"
                : me?.role === "profissional_saude"
                  ? "Profissional de Saúde"
                  : me?.role === "secretaria"
                    ? "Secretária"
                    : me?.role === "super_admin"
                      ? "Super Admin"
                      : "Paciente"}
            </p>
          </Link>
          )}
          <button
            onClick={() => signOut()}
            className="shrink-0 p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
            title="Sair"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile header */}
        <header className={cn("flex items-center gap-4 px-4 py-3 border-b border-border bg-card lg:hidden", pinned && "hidden")}>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </Button>
          <div className="min-w-0">
            <span className="text-sm font-bold text-foreground break-words">{clinicName}</span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
