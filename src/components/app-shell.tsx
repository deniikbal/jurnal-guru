"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Library,
  Loader2,
  LogOut,
  NotebookPen,
  School,
  Users,
  UsersRound,
} from "lucide-react";
import { toast } from "sonner";
import {
  changePassword,
  logout,
  type ChangePasswordState,
} from "@/app/(app)/account-actions";
import type { SessionPayload } from "@/lib/session-token";
import { initials } from "@/lib/format";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialPasswordState: ChangePasswordState = null;

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

function ChangePasswordDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [state, formAction, pending] = useActionState(
    changePassword,
    initialPasswordState,
  );

  useEffect(() => {
    if (state?.ok) {
      toast.success("Password berhasil diubah.");
      onOpenChange(false);
    } else if (state?.error) {
      toast.error(state.error);
    }
  }, [state, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ubah Password</DialogTitle>
          <DialogDescription>
            Masukkan password lama dan password baru Anda.
          </DialogDescription>
        </DialogHeader>
        <form
          action={formAction}
          key={open ? "open" : "closed"}
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label htmlFor="currentPassword">Password lama</Label>
            <Input
              id="currentPassword"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="newPassword">Password baru</Label>
            <Input
              id="newPassword"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              minLength={6}
              placeholder="Minimal 6 karakter"
              required
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              Simpan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AccountMenu({
  session,
  variant,
  onPasswordOpen,
}: {
  session: SessionPayload;
  variant: "sidebar" | "mobile";
  onPasswordOpen: () => void;
}) {
  const [isLoggingOut, startLogout] = useTransition();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {variant === "sidebar" ? (
          <Button
            variant="ghost"
            className="h-auto w-full justify-start gap-2 px-2 py-2"
          >
            <Avatar className="size-8">
              <AvatarFallback className="text-xs">
                {initials(session.name)}
              </AvatarFallback>
            </Avatar>
            <span className="min-w-0 flex-1 text-left">
              <span className="block truncate text-sm font-medium">
                {session.name}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {session.email}
              </span>
            </span>
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
          </Button>
        ) : (
          <Button variant="ghost" className="h-9 gap-1.5 px-2">
            <Avatar className="size-7">
              <AvatarFallback className="text-xs">
                {initials(session.name)}
              </AvatarFallback>
            </Avatar>
            <ChevronDown className="size-4" />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={variant === "sidebar" ? "start" : "end"}
        side={variant === "sidebar" ? "top" : "bottom"}
        className="w-60"
      >
        <DropdownMenuLabel className="space-y-1">
          <div className="text-sm font-medium">{session.name}</div>
          <div className="text-xs font-normal text-muted-foreground">
            {session.email}
          </div>
          <Badge variant="secondary" className="mt-1">
            {session.role === "admin" ? "Admin" : "Guru"}
          </Badge>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onPasswordOpen}>
          <KeyRound className="size-4" />
          Ubah Password
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={isLoggingOut}
          onSelect={() =>
            startLogout(async () => {
              await logout();
            })
          }
        >
          {isLoggingOut ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <LogOut className="size-4" />
          )}
          Keluar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NavLink({
  item,
  active,
  compact = false,
}: {
  item: NavItem;
  active: boolean;
  compact?: boolean;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      className={`flex items-center gap-2 rounded-md text-sm whitespace-nowrap transition-colors ${
        compact ? "px-2.5 py-1.5" : "px-2.5 py-2"
      } ${
        active
          ? "bg-muted font-medium text-foreground"
          : "text-muted-foreground hover:bg-muted hover:text-foreground"
      }`}
    >
      <Icon className="size-4" />
      {item.label}
    </Link>
  );
}

export function AppShell({
  session,
  children,
}: {
  session: SessionPayload;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [passwordOpen, setPasswordOpen] = useState(false);

  const isAdmin = session.role === "admin";

  const mainItems: NavItem[] = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/activities", label: "Kegiatan", icon: BookOpen },
    { href: "/schedules", label: "Jadwal", icon: CalendarDays },
    { href: "/attendance", label: "Kehadiran", icon: ClipboardCheck },
    { href: "/journals", label: "Jurnal Harian", icon: NotebookPen },
  ];

  const masterItems: NavItem[] = isAdmin
    ? [
        { href: "/classes", label: "Kelas", icon: School },
        { href: "/students", label: "Student", icon: UsersRound },
        { href: "/subjects", label: "Mapel", icon: Library },
      ]
    : [];

  const adminItems: NavItem[] = isAdmin
    ? [
        { href: "/teachers", label: "Guru", icon: Users },
        { href: "/reports", label: "Laporan", icon: BarChart3 },
      ]
    : [];

  const sections: { title: string; items: NavItem[] }[] = [
    { title: "Utama", items: mainItems },
    ...(masterItems.length
      ? [{ title: "Master Data", items: masterItems }]
      : []),
    ...(adminItems.length
      ? [{ title: "Administrasi", items: adminItems }]
      : []),
  ];

  const allItems = [...mainItems, ...masterItems, ...adminItems];

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="min-h-svh bg-muted/20">
      {/* Sidebar (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r bg-background md:flex">
        <Link
          href="/dashboard"
          className="flex h-14 shrink-0 items-center gap-2 border-b px-5 font-semibold"
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <GraduationCap className="size-4" />
          </span>
          <span>Jurnal Guru</span>
        </Link>

        <nav className="flex-1 space-y-5 overflow-y-auto p-3">
          {sections.map((section) => (
            <div key={section.title} className="space-y-1">
              <p className="px-2.5 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                {section.title}
              </p>
              {section.items.map((item) => (
                <NavLink
                  key={item.href}
                  item={item}
                  active={isActive(item.href)}
                />
              ))}
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t p-3">
          <AccountMenu
            session={session}
            variant="sidebar"
            onPasswordOpen={() => setPasswordOpen(true)}
          />
        </div>
      </aside>

      {/* Header (mobile) */}
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur md:hidden">
        <div className="flex h-14 items-center gap-2 px-4">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 font-semibold"
          >
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <GraduationCap className="size-4" />
            </span>
            <span>Jurnal Guru</span>
          </Link>
          <div className="ml-auto">
            <AccountMenu
              session={session}
              variant="mobile"
              onPasswordOpen={() => setPasswordOpen(true)}
            />
          </div>
        </div>
        <nav className="flex items-center gap-1 overflow-x-auto border-t px-3 py-1.5">
          {allItems.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              active={isActive(item.href)}
              compact
            />
          ))}
        </nav>
      </header>

      {/* Content */}
      <div className="md:pl-64">
        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
      </div>

      <ChangePasswordDialog
        open={passwordOpen}
        onOpenChange={setPasswordOpen}
      />
    </div>
  );
}
