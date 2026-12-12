import { useMutation } from '@tanstack/react-query';
import { Flame, Lightbulb, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Badge, Button, useToast } from '@/components/ui';
import {
  aiApi,
  FollowUpSuggestionResult,
  LeadScoreResult,
  LeadSummaryResult,
} from '@/services/aiApi';
import { ApiError } from '@/services/api';

export function LeadAIInsightsPanel({ leadId }: { leadId: string }) {
  const { toast } = useToast();
  const [scoreData, setScoreData] = useState<LeadScoreResult | null>(null);
  const [summaryData, setSummaryData] = useState<LeadSummaryResult | null>(null);
  const [followUpData, setFollowUpData] = useState<FollowUpSuggestionResult | null>(null);

  const scoreMutation = useMutation({
    mutationFn: () => aiApi.scoreLead(leadId),
    onSuccess: (res) => setScoreData(res.data),
    onError: (err) =>
      toast({
        title: 'Lead scoring failed',
        description: err instanceof ApiError ? err.message : 'Unable to score lead.',
        variant: 'error',
      }),
  });

  const summaryMutation = useMutation({
    mutationFn: () => aiApi.summarizeLead(leadId),
    onSuccess: (res) => setSummaryData(res.data),
    onError: (err) =>
      toast({
        title: 'Summary failed',
        description: err instanceof ApiError ? err.message : 'Unable to summarize lead.',
        variant: 'error',
      }),
  });

  const followUpMutation = useMutation({
    mutationFn: () => aiApi.suggestFollowUp(leadId),
    onSuccess: (res) => setFollowUpData(res.data),
    onError: (err) =>
      toast({
        title: 'Follow-up suggestion failed',
        description: err instanceof ApiError ? err.message : 'Unable to suggest follow-up.',
        variant: 'error',
      }),
  });

  return (
    <div className="space-y-3 rounded-md border border-border bg-muted/20 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          Gemini AI Lead Intelligence
        </span>
        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 text-[11px]"
            onClick={() => scoreMutation.mutate()}
            disabled={scoreMutation.isPending}
          >
            <Flame className="h-3 w-3" />
            {scoreMutation.isPending ? 'Scoring...' : 'Score Lead'}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 text-[11px]"
            onClick={() => summaryMutation.mutate()}
            disabled={summaryMutation.isPending}
          >
            {summaryMutation.isPending ? 'Summarizing...' : 'AI Summary'}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 text-[11px]"
            onClick={() => followUpMutation.mutate()}
            disabled={followUpMutation.isPending}
          >
            <Lightbulb className="h-3 w-3" />
            {followUpMutation.isPending ? 'Thinking...' : 'Suggest Follow-up'}
          </Button>
        </div>
      </div>

      {scoreData ? (
        <div className="rounded border border-border bg-card p-2.5 text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold">
              Lead Score: {scoreData.score}/100
            </span>
            <Badge
              variant={
                scoreData.classification === 'Hot'
                  ? 'destructive'
                  : scoreData.classification === 'Warm'
                    ? 'warning'
                    : 'secondary'
              }
            >
              {scoreData.classification}
            </Badge>
          </div>
          <p className="text-muted-foreground">{scoreData.recommendedNextAction}</p>
          <p className="text-[10px] text-muted-foreground">{scoreData.methodologyNote}</p>
        </div>
      ) : null}

      {summaryData ? (
        <div className="rounded border border-border bg-card p-2.5 text-xs space-y-1">
          <p className="font-semibold">AI Customer Summary</p>
          <p className="text-muted-foreground">{summaryData.summary.customerHistory}</p>
          <p>
            <span className="font-medium">Next Action:</span>{' '}
            {summaryData.summary.recommendedNextAction}
          </p>
        </div>
      ) : null}

      {followUpData ? (
        <div className="rounded border border-border bg-card p-2.5 text-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-semibold">Follow-up Recommendation</span>
            <Badge variant="info">{followUpData.followUp.urgency}</Badge>
          </div>
          <p className="text-muted-foreground">
            <span className="font-medium text-foreground">When:</span>{' '}
            {followUpData.followUp.whenToFollowUp}
          </p>
          <p className="text-muted-foreground">
            <span className="font-medium text-foreground">Message:</span>{' '}
            {followUpData.followUp.suggestedMessage}
          </p>
        </div>
      ) : null}
    </div>
  );
}
