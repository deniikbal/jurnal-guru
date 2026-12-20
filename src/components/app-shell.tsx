"use client";

import { Fragment, useActionState, useEffect, useState, useTransition } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ChevronRight,
  ChevronsUpDown,
  ClipboardCheck,
  Database,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Library,
  Loader2,
  LogOut,
  NotebookPen,
  Percent,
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
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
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
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";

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

function MobileSidebarAutoClose() {
  const { isMobile, setOpenMobile } = useSidebar();
  const pathname = usePathname();

  useEffect(() => {
    if (isMobile) setOpenMobile(false);
  }, [pathname, isMobile, setOpenMobile]);

  return null;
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
  const [isLoggingOut, startLogout] = useTransition();

  const isAdmin = session.role === "admin";

  const isMasterPath = [
    "/classes",
    "/students",
    "/subjects",
    "/grade-weights",
  ].some((href) => pathname === href || pathname.startsWith(`${href}/`));
  const [masterOpen, setMasterOpen] = useState(isMasterPath);

  useEffect(() => {
    if (isMasterPath) setMasterOpen(true);
  }, [isMasterPath]);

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
        { href: "/students", label: "Siswa", icon: UsersRound },
        { href: "/subjects", label: "Mapel", icon: Library },
        { href: "/grade-weights", label: "Bobot Nilai", icon: Percent },
      ]
    : [];

  const adminItems: NavItem[] = isAdmin
    ? [
        { href: "/teachers", label: "Guru", icon: Users },
        { href: "/reports", label: "Laporan", icon: BarChart3 },
      ]
    : [];

  const sections: {
    title: string;
    items: NavItem[];
    withMasterData?: boolean;
  }[] = [
    { title: "Utama", items: mainItems },
    ...(adminItems.length
      ? [{ title: "Administrasi", items: adminItems, withMasterData: true }]
      : []),
  ];

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const isMasterActive = masterItems.some((item) => isActive(item.href));

  const detailLabels: Record<string, string> = {
    "/attendance/record": "Catat Kehadiran",
    "/journals/record": "Isi Jurnal",
  };

  const allItems = [...mainItems, ...masterItems, ...adminItems];
  const baseItem =
    allItems
      .filter((item) => isActive(item.href))
      .sort((a, b) => b.href.length - a.href.length)[0] ?? null;
  const detailLabel = detailLabels[pathname] ?? null;

  const crumbs: { label: string; href?: string }[] = [];
  if (pathname !== "/dashboard") {
    crumbs.push({ label: "Dashboard", href: "/dashboard" });
  }
  if (baseItem) {
    crumbs.push({
      label: baseItem.label,
      href: detailLabel ? baseItem.href : undefined,
    });
  }
  if (detailLabel) {
    crumbs.push({ label: detailLabel });
  }
  if (crumbs.length === 0) {
    crumbs.push({ label: "Dashboard" });
  }

  return (
    <SidebarProvider>
      <TooltipProvider>
        <MobileSidebarAutoClose />
        <Sidebar collapsible="icon">
          <SidebarHeader>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton size="lg" asChild>
                  <Link href="/dashboard">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                      <GraduationCap className="size-4" />
                    </span>
                    <span className="truncate font-semibold group-data-[collapsible=icon]:hidden">
                      Jurnal Guru
                    </span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarHeader>

          <SidebarContent>
            {sections.map((section) => (
              <SidebarGroup key={section.title}>
                <SidebarGroupLabel className="text-sidebar-foreground/80">
                  {section.title}
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {section.withMasterData && (
                      <Collapsible
                        asChild
                        open={masterOpen}
                        onOpenChange={setMasterOpen}
                        className="group/collapsible"
                      >
                        <SidebarMenuItem>
                          <CollapsibleTrigger asChild>
                            <SidebarMenuButton
                              tooltip="Master Data"
                              isActive={isMasterActive}
                            >
                              <Database aria-hidden="true" />
                              <span>Master Data</span>
                              <ChevronRight
                                aria-hidden="true"
                                className="ml-auto size-4 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90 group-data-[collapsible=icon]:hidden"
                              />
                            </SidebarMenuButton>
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <SidebarMenuSub>
                              {masterItems.map((item) => {
                                const Icon = item.icon;
                                return (
                                  <SidebarMenuSubItem key={item.href}>
                                    <SidebarMenuSubButton
                                      asChild
                                      isActive={isActive(item.href)}
                                    >
                                      <Link href={item.href}>
                                        <Icon aria-hidden="true" />
                                        <span>{item.label}</span>
                                      </Link>
                                    </SidebarMenuSubButton>
                                  </SidebarMenuSubItem>
                                );
                              })}
                            </SidebarMenuSub>
                          </CollapsibleContent>
                        </SidebarMenuItem>
                      </Collapsible>
                    )}
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <SidebarMenuItem key={item.href}>
                          <SidebarMenuButton
                            asChild
                            isActive={isActive(item.href)}
                            tooltip={item.label}
                          >
                            <Link href={item.href}>
                              <Icon />
                              <span>{item.label}</span>
                            </Link>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    })}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            ))}
          </SidebarContent>

          <SidebarFooter>
            <SidebarMenu>
              <SidebarMenuItem>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <SidebarMenuButton
                      size="lg"
                      className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                    >
                      <Avatar className="size-8 rounded-lg">
                        <AvatarFallback className="rounded-lg text-xs">
                          {initials(session.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="grid flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
                        <span className="truncate font-medium">
                          {session.name}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                          {session.email}
                        </span>
                      </div>
                      <ChevronsUpDown className="ml-auto size-4 group-data-[collapsible=icon]:hidden" />
                    </SidebarMenuButton>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    side="top"
                    align="start"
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
                    <DropdownMenuItem onSelect={() => setPasswordOpen(true)}>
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
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>

          <SidebarRail />
        </Sidebar>

        <SidebarInset>
          <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur">
            <SidebarTrigger
              className="-ml-1"
              aria-label="Buka atau tutup menu samping"
            />
            <Separator orientation="vertical" className="mr-1 h-4" />
            <Breadcrumb>
              <BreadcrumbList className="text-xs">
                {crumbs.map((crumb, index) => (
                  <Fragment key={`${crumb.label}-${index}`}>
                    {index > 0 && (
                      <BreadcrumbSeparator className="hidden sm:block" />
                    )}
                    <BreadcrumbItem
                      className={
                        index < crumbs.length - 1
                          ? "hidden sm:inline-flex"
                          : undefined
                      }
                    >
                      {crumb.href ? (
                        <BreadcrumbLink asChild>
                          <Link href={crumb.href}>{crumb.label}</Link>
                        </BreadcrumbLink>
                      ) : (
                        <BreadcrumbPage className="font-medium">
                          {crumb.label}
                        </BreadcrumbPage>
                      )}
                    </BreadcrumbItem>
                  </Fragment>
                ))}
              </BreadcrumbList>
            </Breadcrumb>
          </header>
          <div className="mx-auto w-full max-w-6xl px-4 py-6 md:px-6">
            {children}
          </div>
        </SidebarInset>

        <ChangePasswordDialog
          open={passwordOpen}
          onOpenChange={setPasswordOpen}
        />
      </TooltipProvider>
    </SidebarProvider>
  );
}
