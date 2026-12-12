import {
  Check,
  CreditCard,
  Monitor,
  Moon,
  Sun,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  Input,
  Label,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  useToast,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { Theme, useTheme } from '@/context/ThemeContext';
import { ApiError, authApi } from '@/services/api';
import {
  billingApi,
  BillingCycle,
  BillingProvider,
  PlanDefinition,
  SubscriptionRecord,
  WorkspacePlan,
  WorkspaceUsage,
} from '@/services/billingApi';

export function SettingsPage() {
  const { user, activeWorkspace, refreshSession } = useAuth();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const { toast } = useToast();
  const isAdminOrOwner =
    activeWorkspace?.role === 'Owner' || activeWorkspace?.role === 'Admin';

  const [tab, setTab] = useState<'general' | 'billing'>('general');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [profileName, setProfileName] = useState(user?.name || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Billing state
  const [loadingBilling, setLoadingBilling] = useState(false);
  const [subscription, setSubscription] = useState<SubscriptionRecord | null>(null);
  const [usage, setUsage] = useState<WorkspaceUsage | null>(null);
  const [plans, setPlans] = useState<PlanDefinition[]>([]);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [provider, setProvider] = useState<BillingProvider>('razorpay');
  const [subscribingPlan, setSubscribingPlan] = useState<WorkspacePlan | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadBilling = useCallback(async () => {
    setLoadingBilling(true);
    try {
      const res = await billingApi.getOverview();
      setSubscription(res.data.subscription);
      setUsage(res.data.usage);
      setPlans(res.data.plans);
      setBillingCycle(res.data.subscription.billingCycle);
    } catch (error) {
      toast({
        title: 'Unable to load billing',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setLoadingBilling(false);
    }
  }, [toast]);

  useEffect(() => {
    if (tab === 'billing') {
      loadBilling();
    }
  }, [tab, loadBilling, activeWorkspace?.id]);

  const themes: Array<{ value: Theme; label: string; icon: typeof Sun }> = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
  ];

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (profileName.trim().length < 2) return;
    setSavingProfile(true);
    try {
      await authApi.updateProfile({ name: profileName.trim() });
      await refreshSession();
      toast({
        title: 'Profile updated',
        variant: 'success',
      });
    } catch (error) {
      toast({
        title: 'Update failed',
        description: error instanceof ApiError ? error.message : 'Unable to update profile.',
        variant: 'error',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSubscribe = async (planId: WorkspacePlan) => {
    setSubscribingPlan(planId);
    try {
      const res = await billingApi.subscribe({
        plan: planId,
        billingCycle,
        provider,
      });
      setSubscription(res.data);
      await refreshSession();
      toast({
        title: `Plan updated to ${planId.toUpperCase()}`,
        description: 'Workspace limits and billing cycle are now active.',
        variant: 'success',
      });
    } catch (error) {
      toast({
        title: 'Subscription update failed',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setSubscribingPlan(null);
    }
  };

  const handleCancelSubscription = async () => {
    setCancelling(true);
    try {
      const res = await billingApi.cancel();
      setSubscription(res.data);
      toast({
        title: 'Cancellation scheduled',
        description: 'Your plan remains active until the end of the current period.',
        variant: 'info',
      });
    } catch (error) {
      toast({
        title: 'Cancellation failed',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setCancelling(false);
    }
  };

  const activePlanDef = plans.find((p) => p.id === (subscription?.plan ?? 'free'));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader
          title="Settings"
          description="Manage your profile, active workspace details, billing plans, and preferences."
        />
        <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5 self-start">
          <button
            type="button"
            onClick={() => setTab('general')}
            className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === 'general'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            General
          </button>
          <button
            type="button"
            onClick={() => setTab('billing')}
            className={`rounded px-3 py-1.5 text-xs font-medium transition-colors flex items-center gap-1.5 ${
              tab === 'billing'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <CreditCard className="h-3.5 w-3.5" />
            Billing &amp; Plans
          </button>
        </div>
      </div>

      {tab === 'general' ? (
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Your Profile</CardTitle>
              <CardDescription>Update your display name across workspaces.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="profile-name">Full Name</Label>
                  <Input
                    id="profile-name"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    minLength={2}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Email</Label>
                  <Input value={user?.email || ''} disabled />
                </div>
                <Button type="submit" size="sm" disabled={savingProfile}>
                  {savingProfile ? 'Saving...' : 'Save Profile'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Active Workspace</CardTitle>
              <CardDescription>
                Tenant-isolated workspace context for all CRM operations.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <span className="text-muted-foreground">Workspace Name</span>
                <span className="font-medium">{activeWorkspace?.name ?? '—'}</span>
              </div>
              <div className="flex items-center justify-between border-b border-border pb-2">
                <span className="text-muted-foreground">Your Role</span>
                <Badge variant="default">{activeWorkspace?.role ?? '—'}</Badge>
              </div>
              <div className="flex items-center justify-between border-b border-border pb-2">
                <span className="text-muted-foreground">Plan</span>
                <Badge variant="secondary" className="capitalize">
                  {activeWorkspace?.plan ?? 'free'}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Currency / Timezone</span>
                <span className="font-medium">
                  {activeWorkspace?.settings.currency} · {activeWorkspace?.settings.timezone}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Appearance</CardTitle>
              <CardDescription>
                Choose your preferred color theme. Currently rendering{' '}
                <span className="font-medium text-foreground">{resolvedTheme}</span> mode.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {themes.map((item) => {
                const Icon = item.icon;
                const active = theme === item.value;
                return (
                  <Button
                    key={item.value}
                    variant={active ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => {
                      setTheme(item.value);
                      toast({
                        title: `Theme updated to ${item.label}`,
                        variant: 'success',
                      });
                    }}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </Button>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Feedback Controls</CardTitle>
              <CardDescription>
                Verify toast notifications and accessible confirmation dialogs.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  toast({
                    title: 'Toast Notification Active',
                    description: 'Notification system is operational.',
                    variant: 'info',
                  })
                }
              >
                Test Toast
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setConfirmOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Test Confirm Dialog
              </Button>
            </CardContent>
          </Card>
        </div>
      ) : loadingBilling ? (
        <div className="space-y-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Usage & Current Plan Summary */}
          <Card>
            <CardHeader className="pb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-sm">
                    Current Plan: <span className="capitalize">{subscription?.plan ?? 'free'}</span>
                  </CardTitle>
                  {subscription?.cancelAtPeriodEnd ? (
                    <Badge variant="warning">Cancels at period end</Badge>
                  ) : (
                    <Badge variant="success">Active</Badge>
                  )}
                </div>
                <CardDescription className="text-xs">
                  Real-time workspace usage against your plan quotas.
                </CardDescription>
              </div>
              {isAdminOrOwner && subscription && subscription.plan !== 'free' && !subscription.cancelAtPeriodEnd ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleCancelSubscription}
                  disabled={cancelling}
                >
                  {cancelling ? 'Scheduling...' : 'Cancel Renewal'}
                </Button>
              ) : null}
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-4 text-xs">
              <div className="rounded-md border border-border p-3">
                <p className="text-muted-foreground">Team Members</p>
                <p className="mt-1 text-lg font-semibold">
                  {usage?.members ?? 0} / {activePlanDef?.limits.members ?? 3}
                </p>
              </div>
              <div className="rounded-md border border-border p-3">
                <p className="text-muted-foreground">Active Leads</p>
                <p className="mt-1 text-lg font-semibold">
                  {usage?.leads ?? 0} / {activePlanDef?.limits.leads ?? 250}
                </p>
              </div>
              <div className="rounded-md border border-border p-3">
                <p className="text-muted-foreground">AI Requests Today</p>
                <p className="mt-1 text-lg font-semibold">
                  {usage?.aiRequestsToday ?? 0} / {activePlanDef?.limits.aiRequestsPerDay ?? 50}
                </p>
              </div>
              <div className="rounded-md border border-border p-3">
                <p className="text-muted-foreground">Active Automations</p>
                <p className="mt-1 text-lg font-semibold">
                  {usage?.activeAutomations ?? 0} / {activePlanDef?.limits.automations ?? 3}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Plan Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5">
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`rounded px-3 py-1 text-xs font-medium ${
                  billingCycle === 'monthly'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('yearly')}
                className={`rounded px-3 py-1 text-xs font-medium ${
                  billingCycle === 'yearly'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground'
                }`}
              >
                Yearly (2 months free)
              </button>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted-foreground">Payment Gateway:</span>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as BillingProvider)}
                className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
              >
                <option value="razorpay">Razorpay (INR / UPI / Cards)</option>
                <option value="stripe">Stripe (Global Cards)</option>
              </select>
            </div>
          </div>

          {/* Plan Cards */}
          <div className="grid gap-4 md:grid-cols-3">
            {plans.map((plan) => {
              const isCurrent = subscription?.plan === plan.id;
              const price =
                billingCycle === 'yearly' ? plan.yearlyPriceInr : plan.monthlyPriceInr;
              return (
                <Card
                  key={plan.id}
                  className={isCurrent ? 'border-primary shadow-sm' : undefined}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">{plan.name}</CardTitle>
                      {isCurrent ? <Badge>Current</Badge> : null}
                    </div>
                    <CardDescription className="text-xs">{plan.tagline}</CardDescription>
                    <p className="pt-2 text-2xl font-bold">
                      ₹{price.toLocaleString('en-IN')}
                      <span className="text-xs font-normal text-muted-foreground">
                        /{billingCycle === 'yearly' ? 'yr' : 'mo'}
                      </span>
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <ul className="space-y-1.5 text-xs">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-center gap-2">
                          <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                    {isAdminOrOwner ? (
                      <Button
                        size="sm"
                        className="w-full"
                        variant={isCurrent ? 'outline' : 'default'}
                        disabled={isCurrent || subscribingPlan === plan.id}
                        onClick={() => handleSubscribe(plan.id)}
                      >
                        {isCurrent
                          ? 'Active Plan'
                          : subscribingPlan === plan.id
                            ? 'Updating...'
                            : `Switch to ${plan.name}`}
                      </Button>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Invoices */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Billing History &amp; Invoices</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {!subscription?.invoices || subscription.invoices.length === 0 ? (
                <p className="p-6 text-center text-xs text-muted-foreground">
                  No invoices generated yet. Paid plan upgrades will appear here.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invoice</TableHead>
                      <TableHead>Plan</TableHead>
                      <TableHead>Gateway</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {subscription.invoices.map((inv) => (
                      <TableRow key={inv.invoiceNumber}>
                        <TableCell className="font-mono text-xs">{inv.invoiceNumber}</TableCell>
                        <TableCell className="capitalize text-xs">{inv.plan}</TableCell>
                        <TableCell className="capitalize text-xs">{inv.provider}</TableCell>
                        <TableCell className="text-xs font-medium">
                          ₹{inv.amount.toLocaleString('en-IN')}
                        </TableCell>
                        <TableCell>
                          <Badge variant="success">{inv.status}</Badge>
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">
                          {new Date(inv.paidAt).toLocaleDateString()}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirm Sample Action"
        description="This reusable confirmation dialog protects destructive CRM actions."
        confirmLabel="Confirm Action"
        onConfirm={() => {
          setConfirmOpen(false);
          toast({
            title: 'Action confirmed',
            variant: 'success',
          });
        }}
      />
    </div>
  );
}
