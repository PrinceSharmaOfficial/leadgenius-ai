import {
  BarChart3,
  Bell,
  Bot,
  Building2,
  Check,
  CheckSquare,
  ChevronDown,
  Kanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  UserCheck,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  Dialog,
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  Input,
  Label,
  useToast,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { ApiError } from '@/services/api';
import { automationApi, NotificationItem } from '@/services/automationApi';
import { cn } from '@/utils/cn';

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'Core' | 'Intelligence' | 'Workspace';
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard, group: 'Core' },
  { label: 'Leads', to: '/leads', icon: UserCheck, group: 'Core' },
  { label: 'Pipeline', to: '/pipeline', icon: Kanban, group: 'Core' },
  { label: 'Contacts', to: '/contacts', icon: Users, group: 'Core' },
  { label: 'Companies', to: '/companies', icon: Building2, group: 'Core' },
  { label: 'Tasks', to: '/tasks', icon: CheckSquare, group: 'Core' },
  { label: 'AI Assistant', to: '/ai-assistant', icon: Bot, group: 'Intelligence' },
  { label: 'Automations', to: '/automations', icon: Workflow, group: 'Intelligence' },
  { label: 'Analytics', to: '/analytics', icon: BarChart3, group: 'Intelligence' },
  { label: 'Team', to: '/team', icon: Users, group: 'Workspace' },
  { label: 'Settings', to: '/settings', icon: Settings, group: 'Workspace' },
];

export function AppShell() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [createWsOpen, setCreateWsOpen] = useState(false);
  const [newWsName, setNewWsName] = useState('');
  const [creatingWs, setCreatingWs] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const { user, workspaces, activeWorkspace, switchWorkspace, createWorkspace, logout } =
    useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const currentPage = useMemo(() => {
    const exact = NAV_ITEMS.find((item) => item.to === location.pathname);
    return exact?.label ?? 'Workspace';
  }, [location.pathname]);

  const filteredCommands = useMemo(() => {
    const q = commandQuery.trim().toLowerCase();
    if (!q) return NAV_ITEMS;
    return NAV_ITEMS.filter((item) => item.label.toLowerCase().includes(q));
  }, [commandQuery]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);


  useEffect(() => {
    let cancelled = false;
    const loadNotifications = async () => {
      try {
        const res = await automationApi.listNotifications();
        if (!cancelled) {
          setNotifications(res.data.items);
          setUnreadCount(res.data.unreadCount);
        }
      } catch {
        // ignore silent background poll errors
      }
    };
    loadNotifications();
    const timer = window.setInterval(loadNotifications, 30000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [activeWorkspace?.id]);

  const handleMarkNotificationRead = async (item: NotificationItem) => {
    if (!item.isRead) {
      try {
        await automationApi.markNotificationRead(item._id);
        setNotifications((prev) =>
          prev.map((n) => (n._id === item._id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // ignore
      }
    }
    if (item.link) {
      navigate(item.link);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await automationApi.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const handleSwitchWorkspace = async (workspaceId: string) => {
    if (workspaceId === activeWorkspace?.id) return;
    try {
      const ws = await switchWorkspace(workspaceId);
      toast({
        title: `Switched to ${ws.name}`,
        description: `Active role: ${ws.role}`,
        variant: 'success',
      });
    } catch (error) {
      toast({
        title: 'Unable to switch workspace',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    }
  };

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newWsName.trim().length < 2) return;
    setCreatingWs(true);
    try {
      const ws = await createWorkspace({ name: newWsName.trim() });
      setNewWsName('');
      setCreateWsOpen(false);
      toast({
        title: `Created "${ws.name}"`,
        description: 'You are now working in your new workspace.',
        variant: 'success',
      });
    } catch (error) {
      toast({
        title: 'Could not create workspace',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setCreatingWs(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    toast({
      title: 'Signed out',
      variant: 'info',
    });
    navigate('/login', { replace: true });
  };

  const userInitial = user?.name?.charAt(0).toUpperCase() || 'U';
  const wsInitials =
    activeWorkspace?.name
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'LG';

  const groups: Array<'Core' | 'Intelligence' | 'Workspace'> = [
    'Core',
    'Intelligence',
    'Workspace',
  ];

  const SidebarContent = ({ isMobile = false }: { isMobile?: boolean }) => (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center justify-between border-b border-border px-3.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-sm">
            <Sparkles className="h-4 w-4" />
          </div>
          {!collapsed || isMobile ? (
            <span className="text-sm font-semibold tracking-tight truncate">
              LeadGenius AI
            </span>
          ) : null}
        </div>
        {isMobile ? (
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </Button>
        ) : null}
      </div>

      {!collapsed || isMobile ? (
        <div className="border-b border-border p-3">
          <DropdownMenu
            align="left"
            className="w-full"
            trigger={
              <button
                type="button"
                className="flex w-full items-center justify-between rounded-md border border-border bg-background px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-accent"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-primary/10 text-[10px] font-semibold text-primary">
                    {wsInitials}
                  </div>
                  <div className="truncate">
                    <p className="font-medium leading-none truncate">
                      {activeWorkspace?.name ?? 'Select Workspace'}
                    </p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {activeWorkspace?.role ?? 'Member'} · {activeWorkspace?.plan ?? 'free'}
                    </p>
                  </div>
                </div>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              </button>
            }
          >
            <DropdownMenuLabel>Switch Workspace</DropdownMenuLabel>
            {workspaces.map((ws) => (
              <DropdownMenuItem
                key={ws.id}
                onClick={() => handleSwitchWorkspace(ws.id)}
                className="justify-between"
              >
                <span className="truncate">{ws.name}</span>
                {ws.id === activeWorkspace?.id ? (
                  <Check className="h-3.5 w-3.5 text-primary shrink-0" />
                ) : (
                  <span className="text-[10px] text-muted-foreground">{ws.role}</span>
                )}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setCreateWsOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Create workspace
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate('/settings')}>
              Workspace settings
            </DropdownMenuItem>
          </DropdownMenu>
        </div>
      ) : null}

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        {groups.map((group) => {
          const items = NAV_ITEMS.filter((i) => i.group === group);
          return (
            <div key={group}>
              {!collapsed || isMobile ? (
                <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {group}
                </p>
              ) : null}
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      title={collapsed && !isMobile ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors',
                          isActive
                            ? 'bg-primary/10 text-primary'
                            : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                          collapsed && !isMobile && 'justify-center px-2'
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!collapsed || isMobile ? (
                        <span className="truncate">{item.label}</span>
                      ) : null}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-border p-2.5">
        <div
          className={cn(
            'flex items-center gap-2 rounded-md px-2 py-1.5',
            collapsed && !isMobile ? 'justify-center' : 'justify-between'
          )}
        >
          {!collapsed || isMobile ? (
            <div className="min-w-0">
              <p className="text-xs font-medium truncate">{user?.name}</p>
              <p className="text-[10px] text-muted-foreground truncate">{user?.email}</p>
            </div>
          ) : null}
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      <aside
        className={cn(
          'hidden md:flex md:flex-col md:border-r md:border-border md:bg-card transition-all duration-200 shrink-0',
          collapsed ? 'md:w-16' : 'md:w-60'
        )}
      >
        <SidebarContent />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-card border-r border-border flex flex-col">
            <SidebarContent isMobile />
          </aside>
        </div>
      ) : null}

      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card/95 px-4 sm:px-6 backdrop-blur supports-[backdrop-filter]:bg-card/80">
          <div className="flex items-center gap-2.5">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="hidden h-8 w-8 md:inline-flex"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </Button>
            <div className="h-4 w-px bg-border hidden sm:block" />
            <span className="text-sm font-medium tracking-tight">{currentPage}</span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="hidden sm:inline-flex h-8 gap-2 text-xs text-muted-foreground px-2.5"
              onClick={() => setCommandOpen(true)}
            >
              <Search className="h-3.5 w-3.5" />
              <span>Quick jump...</span>
              <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-mono">
                ⌘K
              </kbd>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 sm:hidden"
              onClick={() => setCommandOpen(true)}
              aria-label="Quick navigation"
            >
              <Search className="h-4 w-4" />
            </Button>

            <DropdownMenu
              trigger={
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative h-8 w-8"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 ? (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  ) : null}
                </Button>
              }
            >
              <div className="flex items-center justify-between px-2.5 py-1.5">
                <DropdownMenuLabel className="p-0">Notifications</DropdownMenuLabel>
                {unreadCount > 0 ? (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-[11px] font-medium text-primary hover:underline"
                  >
                    Mark all read
                  </button>
                ) : null}
              </div>
              <DropdownMenuSeparator />
              {notifications.length === 0 ? (
                <div className="px-3 py-5 text-center text-xs text-muted-foreground">
                  You&apos;re all caught up. Alerts from leads &amp; automations appear here.
                </div>
              ) : (
                <div className="max-h-72 overflow-y-auto divide-y divide-border">
                  {notifications.slice(0, 10).map((item) => (
                    <button
                      key={item._id}
                      type="button"
                      onClick={() => handleMarkNotificationRead(item)}
                      className={cn(
                        'flex w-full flex-col gap-0.5 px-3 py-2 text-left text-xs transition-colors hover:bg-accent',
                        !item.isRead && 'bg-primary/5'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-foreground truncate">
                          {item.title}
                        </span>
                        {!item.isRead ? (
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                        ) : null}
                      </div>
                      <p className="text-[11px] text-muted-foreground line-clamp-2">
                        {item.message}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </DropdownMenu>

            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={toggleTheme}
              aria-label="Toggle theme"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </Button>

            <DropdownMenu
              trigger={
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-full border border-border bg-background pl-1 pr-2.5 py-1 text-xs hover:bg-accent transition-colors"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary">
                    {userInitial}
                  </span>
                  <span className="hidden sm:inline font-medium max-w-[120px] truncate">
                    {user?.name}
                  </span>
                  {activeWorkspace ? (
                    <Badge
                      variant="secondary"
                      className="hidden lg:inline-flex text-[10px] px-1.5 py-0"
                    >
                      {activeWorkspace.role}
                    </Badge>
                  ) : null}
                </button>
              }
            >
              <DropdownMenuLabel>
                <div className="truncate font-medium text-foreground">{user?.name}</div>
                <div className="truncate text-[10px] font-normal">{user?.email}</div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate('/settings')}>
                Profile & Settings
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setCreateWsOpen(true)}>
                New Workspace
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onClick={handleLogout}>
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
          <Outlet />
        </main>
      </div>

      {/* Quick Navigation Dialog */}
      <Dialog
        open={commandOpen}
        onOpenChange={(open) => {
          setCommandOpen(open);
          if (!open) setCommandQuery('');
        }}
        title="Quick Navigation"
        description="Jump directly to any module in LeadGenius AI."
      >
        <div className="space-y-3">
          <Input
            autoFocus
            placeholder="Search modules (e.g. Leads, Pipeline, AI Assistant)..."
            value={commandQuery}
            onChange={(e) => setCommandQuery(e.target.value)}
          />
          <div className="max-h-64 overflow-y-auto divide-y divide-border rounded-md border border-border">
            {filteredCommands.length === 0 ? (
              <div className="p-4 text-center text-xs text-muted-foreground">
                No matching modules found.
              </div>
            ) : (
              filteredCommands.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.to}
                    type="button"
                    onClick={() => {
                      navigate(item.to);
                      setCommandOpen(false);
                      setCommandQuery('');
                    }}
                    className="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs hover:bg-accent transition-colors"
                  >
                    <span className="flex items-center gap-2.5 font-medium">
                      <Icon className="h-4 w-4 text-muted-foreground" />
                      {item.label}
                    </span>
                    <span className="text-[11px] text-muted-foreground">{item.group}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </Dialog>

      {/* Create Workspace Dialog */}
      <Dialog
        open={createWsOpen}
        onOpenChange={setCreateWsOpen}
        title="Create New Workspace"
        description="Each workspace has isolated leads, pipelines, team members, and AI insights."
      >
        <form onSubmit={handleCreateWorkspace} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="new-ws-name">Workspace Name</Label>
            <Input
              id="new-ws-name"
              placeholder="e.g. Acme Digital Agency"
              value={newWsName}
              onChange={(e) => setNewWsName(e.target.value)}
              minLength={2}
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCreateWsOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={creatingWs || newWsName.trim().length < 2}>
              {creatingWs ? 'Creating...' : 'Create Workspace'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
