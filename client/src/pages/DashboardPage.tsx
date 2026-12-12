import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowUpRight,
  CheckSquare,
  IndianRupee,
  Plus,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PageHeader } from '@/components/PageHeader';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardSkeleton,
  EmptyState,
} from '@/components/ui';
import { analyticsApi } from '@/services/analyticsApi';

export function DashboardPage() {
  const navigate = useNavigate();

  const { data: overviewRes, isLoading } = useQuery({
    queryKey: ['analytics-overview'],
    queryFn: analyticsApi.overview,
  });

  const { data: conversionRes } = useQuery({
    queryKey: ['analytics-conversion'],
    queryFn: analyticsApi.conversion,
  });

  const overview = overviewRes?.data;
  const kpis = overview?.kpis;
  const stages = conversionRes?.data.stages ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Live workspace metrics computed from your MongoDB CRM records."
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate('/analytics')}>
              Full Analytics
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" onClick={() => navigate('/leads')}>
              <Plus className="h-3.5 w-3.5" />
              Manage Leads
            </Button>
          </div>
        }
      />

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Total Leads
              </CardTitle>
              <UserCheck className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold tracking-tight">
                {kpis?.totalLeads ?? 0}
              </div>
              <CardDescription className="mt-1">
                {kpis?.newLeads ?? 0} new · {kpis?.qualifiedLeads ?? 0} active qualified
              </CardDescription>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Conversion Rate
              </CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold tracking-tight">
                {kpis?.conversionRate ?? 0}%
              </div>
              <CardDescription className="mt-1">
                {kpis?.convertedLeads ?? 0} converted · {kpis?.lostLeads ?? 0} lost
              </CardDescription>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Pipeline Value
              </CardTitle>
              <IndianRupee className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold tracking-tight">
                ₹{(kpis?.estimatedPipelineValue ?? 0).toLocaleString('en-IN')}
              </div>
              <CardDescription className="mt-1">
                ₹{(kpis?.convertedRevenue ?? 0).toLocaleString('en-IN')} converted revenue
              </CardDescription>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Pending Follow-ups
              </CardTitle>
              <CheckSquare className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold tracking-tight">
                {kpis?.pendingTasksCount ?? 0}
              </div>
              <CardDescription className="mt-1">
                {kpis?.overdueTasksCount ? (
                  <span className="text-destructive font-medium">
                    {kpis.overdueTasksCount} overdue
                  </span>
                ) : (
                  'All tasks on schedule'
                )}
              </CardDescription>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Pipeline Stage Distribution</CardTitle>
            <CardDescription>Active lead count across sales stages</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {stages.every((s) => s.count === 0) ? (
              <EmptyState
                icon={TrendingUp}
                title="No pipeline data yet"
                description="Add leads to visualize stage distribution."
                className="h-full py-6"
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stages}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="stage" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Lead Source Analytics</CardTitle>
            <CardDescription>Acquisition channels by lead volume</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {(overview?.sourceBreakdown ?? []).length === 0 ? (
              <EmptyState
                icon={UserCheck}
                title="No source metrics yet"
                description="Lead sources will appear as leads are captured."
                className="h-full py-6"
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={overview?.sourceBreakdown ?? []}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="source" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Follow-ups & Recent Activities */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Upcoming Follow-ups</CardTitle>
              <CardDescription>Next pending tasks in your workspace</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/tasks')}>
              View all
            </Button>
          </CardHeader>
          <CardContent>
            {(overview?.upcomingTasks ?? []).length === 0 ? (
              <p className="text-xs text-muted-foreground py-4">
                No pending follow-up tasks.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {overview!.upcomingTasks.map((t) => (
                  <div key={t._id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">{t.title}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {t.leadId?.name ? `Lead: ${t.leadId.name}` : 'General task'}
                      </p>
                    </div>
                    <Badge
                      variant={
                        t.priority === 'High'
                          ? 'destructive'
                          : t.priority === 'Medium'
                            ? 'warning'
                            : 'secondary'
                      }
                    >
                      {t.priority}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Latest CRM updates across your workspace</CardDescription>
          </CardHeader>
          <CardContent>
            {(overview?.recentActivities ?? []).length === 0 ? (
              <div className="py-4 flex items-center gap-2 text-xs text-muted-foreground">
                <Activity className="h-4 w-4" />
                No recent CRM activity recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {overview!.recentActivities.map((act) => (
                  <div key={act._id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs truncate">{act.description}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {act.actorId?.name || 'System'} · {act.entityType}
                      </p>
                    </div>
                    <span className="text-[11px] text-muted-foreground shrink-0">
                      {new Date(act.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
