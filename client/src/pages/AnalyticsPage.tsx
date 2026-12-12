import { useQuery } from '@tanstack/react-query';
import { BarChart3 } from 'lucide-react';
import {
  Area,
  AreaChart,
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
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
} from '@/components/ui';
import { analyticsApi } from '@/services/analyticsApi';

export function AnalyticsPage() {
  const { data: revenueRes, isLoading: revLoading } = useQuery({
    queryKey: ['analytics-revenue'],
    queryFn: analyticsApi.revenue,
  });

  const { data: conversionRes } = useQuery({
    queryKey: ['analytics-conversion'],
    queryFn: analyticsApi.conversion,
  });

  const { data: teamRes, isLoading: teamLoading } = useQuery({
    queryKey: ['analytics-team'],
    queryFn: analyticsApi.team,
  });

  const series = revenueRes?.data.series ?? [];
  const stages = conversionRes?.data.stages ?? [];
  const team = teamRes?.data.team ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Revenue trends, stage conversion funnel, and team performance derived from live database records."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>6-Month Pipeline & Revenue Trend</CardTitle>
            <CardDescription>Monthly estimated pipeline vs converted revenue (INR)</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {revLoading ? (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                Loading revenue series...
              </div>
            ) : series.every((s) => s.pipelineValue === 0 && s.convertedRevenue === 0) ? (
              <EmptyState
                icon={BarChart3}
                title="No revenue trend yet"
                description="Add leads with estimated values to see monthly pipeline and revenue trends."
                className="h-full py-6"
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="pipelineValue"
                    name="Pipeline Value"
                    stroke="hsl(var(--primary))"
                    fill="hsl(var(--primary))"
                    fillOpacity={0.15}
                  />
                  <Area
                    type="monotone"
                    dataKey="convertedRevenue"
                    name="Converted Revenue"
                    stroke="#10b981"
                    fill="#10b981"
                    fillOpacity={0.2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Conversion Funnel</CardTitle>
            <CardDescription>Deal value by sales pipeline stage</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {stages.every((s) => s.count === 0) ? (
              <EmptyState
                icon={BarChart3}
                title="No funnel data yet"
                description="Leads across stages will populate the conversion funnel."
                className="h-full py-6"
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stages}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="stage" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="value" name="Deal Value (₹)" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Team Performance</CardTitle>
          <CardDescription>Assigned leads, conversions, and completed tasks per member</CardDescription>
        </CardHeader>
        <CardContent>
          {teamLoading ? (
            <TableSkeleton rows={3} columns={5} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead className="text-right">Assigned Leads</TableHead>
                  <TableHead className="text-right">Converted</TableHead>
                  <TableHead className="text-right">Pipeline Value</TableHead>
                  <TableHead className="text-right">Completed Tasks</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {team.map((member) => (
                  <TableRow key={member.userId}>
                    <TableCell>
                      <div className="font-medium text-sm">{member.name}</div>
                      <div className="text-xs text-muted-foreground">{member.email}</div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{member.role}</Badge>
                    </TableCell>
                    <TableCell className="text-right text-xs">{member.assignedLeads}</TableCell>
                    <TableCell className="text-right text-xs">{member.convertedLeads}</TableCell>
                    <TableCell className="text-right text-xs font-medium">
                      ₹{member.pipelineValue.toLocaleString('en-IN')}
                    </TableCell>
                    <TableCell className="text-right text-xs">{member.completedTasks}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
