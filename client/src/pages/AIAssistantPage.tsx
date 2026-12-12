import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bot,
  Check,
  Copy,
  Download,
  FileText,
  Lightbulb,
  Mail,
  Send,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Textarea,
  useToast,
} from '@/components/ui';
import {
  aiApi,
  BusinessInsightsResult,
  ChatResponseResult,
  EmailGenerationResult,
} from '@/services/aiApi';
import { ApiError } from '@/services/api';

type ActiveTab = 'chat' | 'insights' | 'email' | 'proposal';

const QUICK_PROMPTS = [
  'Which leads should I contact today?',
  'Identify leads without recent activity.',
  'Find high-priority opportunities.',
  'Explain my sales performance.',
];

export function AIAssistantPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [tab, setTab] = useState<ActiveTab>('chat');

  // Chat state
  const [chatInput, setChatInput] = useState('');
  const [lastChatMeta, setLastChatMeta] = useState<ChatResponseResult | null>(null);

  const { data: chatHistoryRes } = useQuery({
    queryKey: ['ai-chat-history'],
    queryFn: aiApi.getChatHistory,
  });

  const chatMutation = useMutation({
    mutationFn: (message: string) => aiApi.sendChat(message),
    onSuccess: (res) => {
      setLastChatMeta(res.data);
      setChatInput('');
      queryClient.invalidateQueries({ queryKey: ['ai-chat-history'] });
      queryClient.invalidateQueries({ queryKey: ['ai-usage'] });
    },
    onError: (err) => {
      toast({
        title: 'Assistant error',
        description: err instanceof ApiError ? err.message : 'Unable to reach AI assistant.',
        variant: 'error',
      });
    },
  });

  // Insights state
  const { data: usageRes } = useQuery({
    queryKey: ['ai-usage'],
    queryFn: aiApi.getInsights,
  });
  const [latestInsights, setLatestInsights] = useState<BusinessInsightsResult | null>(null);

  const insightsMutation = useMutation({
    mutationFn: aiApi.generateInsights,
    onSuccess: (res) => {
      setLatestInsights(res.data);
      queryClient.invalidateQueries({ queryKey: ['ai-usage'] });
      toast({ title: 'AI insights generated', variant: 'success' });
    },
    onError: (err) => {
      toast({
        title: 'AI request failed',
        description: err instanceof ApiError ? err.message : 'Unable to generate insights.',
        variant: 'error',
      });
    },
  });

  // Email generator state
  const [emailForm, setEmailForm] = useState({
    customerName: '',
    interestedService: '',
    budget: '',
    previousInteractions: '',
    objective: 'Schedule a 15-minute discovery call',
    tone: 'Professional' as 'Professional' | 'Friendly' | 'Concise' | 'Consultative',
  });
  const [emailDraft, setEmailDraft] = useState<EmailGenerationResult | null>(null);
  const [emailApproved, setEmailApproved] = useState(false);

  const emailMutation = useMutation({
    mutationFn: aiApi.generateEmail,
    onSuccess: (res) => {
      setEmailDraft(res.data);
      setEmailApproved(false);
      queryClient.invalidateQueries({ queryKey: ['ai-usage'] });
      toast({ title: 'Email draft ready for review', variant: 'success' });
    },
    onError: (err) => {
      toast({
        title: 'Email generation failed',
        description: err instanceof ApiError ? err.message : 'Unable to generate email.',
        variant: 'error',
      });
    },
  });

  // Proposal generator state
  const [proposalForm, setProposalForm] = useState({
    clientName: '',
    companyName: '',
    projectScope: '',
    budget: '',
    timeline: '4-6 weeks',
  });
  const [proposalText, setProposalText] = useState('');

  const proposalMutation = useMutation({
    mutationFn: aiApi.generateProposal,
    onSuccess: (res) => {
      const p = res.data.proposal;
      const md = `# ${p.title}\n\n## Executive Summary\n${p.executiveSummary}\n\n## Scope of Work\n${p.scopeOfWork.map((s) => `- ${s}`).join('\n')}\n\n## Timeline\n${p.timeline}\n\n## Pricing Summary\n${p.pricingSummary}\n\n## Next Steps\n${p.nextSteps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`;
      setProposalText(md);
      queryClient.invalidateQueries({ queryKey: ['ai-usage'] });
      toast({ title: 'Proposal generated', variant: 'success' });
    },
    onError: (err) => {
      toast({
        title: 'Proposal generation failed',
        description: err instanceof ApiError ? err.message : 'Unable to generate proposal.',
        variant: 'error',
      });
    },
  });

  const handleDownloadProposal = () => {
    const blob = new Blob([proposalText], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(proposalForm.companyName || proposalForm.clientName || 'proposal').toLowerCase().replace(/\s+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const usage = usageRes?.data.usage;
  const messages = chatHistoryRes?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Sales Assistant"
        description="Ask questions about your live CRM data, generate insights, draft approved emails, and create proposals."
        actions={
          usage ? (
            <Badge variant="secondary">
              Daily AI Quota: {usage.usedToday} / {usage.dailyLimit} · {usage.totalTokens} tokens
            </Badge>
          ) : null
        }
      />

      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        <Button
          variant={tab === 'chat' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setTab('chat')}
        >
          <Bot className="h-3.5 w-3.5" />
          Sales Assistant
        </Button>
        <Button
          variant={tab === 'insights' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setTab('insights')}
        >
          <Lightbulb className="h-3.5 w-3.5" />
          Business Insights
        </Button>
        <Button
          variant={tab === 'email' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setTab('email')}
        >
          <Mail className="h-3.5 w-3.5" />
          Email Generator
        </Button>
        <Button
          variant={tab === 'proposal' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setTab('proposal')}
        >
          <FileText className="h-3.5 w-3.5" />
          Proposal Generator
        </Button>
      </div>

      {tab === 'chat' ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2 flex flex-col">
            <CardHeader>
              <CardTitle>Interactive Sales Assistant</CardTitle>
              <CardDescription>
                Answers are grounded in your workspace&apos;s live leads, tasks, and activity logs.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col gap-4">
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((q) => (
                  <Button
                    key={q}
                    variant="outline"
                    size="sm"
                    className="h-7 text-[11px]"
                    onClick={() => chatMutation.mutate(q)}
                    disabled={chatMutation.isPending}
                  >
                    {q}
                  </Button>
                ))}
              </div>

              <div className="flex-1 min-h-[260px] max-h-[400px] overflow-y-auto rounded-md border border-border bg-muted/20 p-3 space-y-3">
                {messages.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-10">
                    Ask a question or select a quick prompt above to start.
                  </p>
                ) : (
                  messages.map((m, idx) => (
                    <div
                      key={idx}
                      className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-lg px-3 py-2 text-xs leading-relaxed ${
                          m.role === 'user'
                            ? 'bg-primary text-primary-foreground'
                            : 'border border-border bg-card text-card-foreground'
                        }`}
                      >
                        {m.content}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!chatInput.trim()) return;
                  chatMutation.mutate(chatInput.trim());
                }}
                className="flex gap-2"
              >
                <Input
                  placeholder="Ask about your pipeline, stale leads, or follow-ups..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                />
                <Button type="submit" size="sm" disabled={chatMutation.isPending}>
                  <Send className="h-3.5 w-3.5" />
                  {chatMutation.isPending ? 'Thinking...' : 'Send'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Assistant Context</CardTitle>
              <CardDescription>Referenced leads and next steps from your last query</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              {lastChatMeta ? (
                <>
                  <div>
                    <p className="font-semibold mb-1.5">Referenced Leads</p>
                    {lastChatMeta.referencedLeads.length === 0 ? (
                      <p className="text-muted-foreground">None cited</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {lastChatMeta.referencedLeads.map((name, i) => (
                          <Badge key={i} variant="secondary">
                            {name}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="font-semibold mb-1.5">Suggested Next Steps</p>
                    <ul className="list-disc pl-4 space-y-1 text-muted-foreground">
                      {lastChatMeta.suggestedNextSteps.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                </>
              ) : (
                <p className="text-muted-foreground">
                  Send a message to see referenced CRM records and suggested actions.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {tab === 'insights' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>AI Business Insights</CardTitle>
                <CardDescription>
                  Analyzes your real pipeline, conversion, and overdue task metrics.
                </CardDescription>
              </div>
              <Button
                size="sm"
                onClick={() => insightsMutation.mutate()}
                disabled={insightsMutation.isPending}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {insightsMutation.isPending ? 'Analyzing...' : 'Generate Insights'}
              </Button>
            </CardHeader>
            {latestInsights ? (
              <CardContent className="space-y-4 text-xs">
                <div className="grid gap-3 sm:grid-cols-4 rounded-md border border-border bg-muted/30 p-3">
                  <div>
                    <span className="text-muted-foreground">Actual Leads</span>
                    <p className="font-semibold text-sm">{latestInsights.actualData.totalLeads}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Conversion Rate</span>
                    <p className="font-semibold text-sm">
                      {latestInsights.actualData.conversionRatePercent}%
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Pipeline Value</span>
                    <p className="font-semibold text-sm">
                      ₹{latestInsights.actualData.pipelineValue.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Overdue Tasks</span>
                    <p className="font-semibold text-sm">{latestInsights.actualData.overdueTasks}</p>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <p className="font-semibold mb-1">Revenue & Overdue Observations</p>
                    <p className="text-muted-foreground">
                      {latestInsights.aiInterpretations.revenueObservations}
                    </p>
                    <p className="mt-2 text-muted-foreground">
                      {latestInsights.aiInterpretations.overdueObservations}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold mb-1">Recommended Actions</p>
                    <ul className="list-disc pl-4 space-y-1 text-muted-foreground">
                      {latestInsights.aiInterpretations.recommendedActions.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </CardContent>
            ) : null}
          </Card>
        </div>
      ) : null}

      {tab === 'email' ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Draft Personalized Email</CardTitle>
              <CardDescription>
                AI drafts require your explicit review and approval before sending.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  emailMutation.mutate(emailForm);
                }}
                className="space-y-3"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Customer Name *</Label>
                    <Input
                      required
                      value={emailForm.customerName}
                      onChange={(e) =>
                        setEmailForm({ ...emailForm, customerName: e.target.value })
                      }
                      placeholder="Karan Malhotra"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Interested Service *</Label>
                    <Input
                      required
                      value={emailForm.interestedService}
                      onChange={(e) =>
                        setEmailForm({ ...emailForm, interestedService: e.target.value })
                      }
                      placeholder="Website Redesign & SEO"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Budget</Label>
                    <Input
                      value={emailForm.budget}
                      onChange={(e) => setEmailForm({ ...emailForm, budget: e.target.value })}
                      placeholder="₹75,000"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Tone</Label>
                    <select
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                      value={emailForm.tone}
                      onChange={(e) =>
                        setEmailForm({
                          ...emailForm,
                          tone: e.target.value as typeof emailForm.tone,
                        })
                      }
                    >
                      <option value="Professional">Professional</option>
                      <option value="Friendly">Friendly</option>
                      <option value="Concise">Concise</option>
                      <option value="Consultative">Consultative</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Objective *</Label>
                  <Input
                    required
                    value={emailForm.objective}
                    onChange={(e) => setEmailForm({ ...emailForm, objective: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Previous Interactions</Label>
                  <Textarea
                    value={emailForm.previousInteractions}
                    onChange={(e) =>
                      setEmailForm({ ...emailForm, previousInteractions: e.target.value })
                    }
                    placeholder="Submitted contact form on Monday asking about timeline..."
                  />
                </div>
                <Button type="submit" size="sm" disabled={emailMutation.isPending}>
                  <Sparkles className="h-3.5 w-3.5" />
                  {emailMutation.isPending ? 'Generating...' : 'Generate Draft'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Draft Preview & Approval</CardTitle>
              <CardDescription>Review and approve before copying or sending.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {emailDraft ? (
                <>
                  <div className="space-y-1">
                    <Label>Subject</Label>
                    <Input
                      value={emailDraft.subject}
                      onChange={(e) =>
                        setEmailDraft({ ...emailDraft, subject: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Body</Label>
                    <Textarea
                      rows={8}
                      value={emailDraft.body}
                      onChange={(e) => setEmailDraft({ ...emailDraft, body: e.target.value })}
                    />
                  </div>
                  <div className="rounded-md border border-border bg-muted/30 p-2.5 space-y-1">
                    <p>
                      <span className="font-semibold">CTA:</span> {emailDraft.callToAction}
                    </p>
                    <p>
                      <span className="font-semibold">Suggested Follow-up:</span>{' '}
                      {emailDraft.suggestedFollowUp}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant={emailApproved ? 'secondary' : 'default'}
                      onClick={() => {
                        setEmailApproved(true);
                        toast({ title: 'Draft approved', variant: 'success' });
                      }}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {emailApproved ? 'Approved' : 'Approve Draft'}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!emailApproved}
                      onClick={() => {
                        navigator.clipboard.writeText(
                          `Subject: ${emailDraft.subject}\n\n${emailDraft.body}`
                        );
                        toast({ title: 'Copied approved email to clipboard', variant: 'success' });
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copy Approved Email
                    </Button>
                  </div>
                </>
              ) : (
                <p className="text-muted-foreground py-8 text-center">
                  Fill out the form and generate a draft to preview it here.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {tab === 'proposal' ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Proposal Details</CardTitle>
              <CardDescription>Generate an editable, exportable client proposal.</CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  proposalMutation.mutate(proposalForm);
                }}
                className="space-y-3"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Client Name *</Label>
                    <Input
                      required
                      value={proposalForm.clientName}
                      onChange={(e) =>
                        setProposalForm({ ...proposalForm, clientName: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Company</Label>
                    <Input
                      value={proposalForm.companyName}
                      onChange={(e) =>
                        setProposalForm({ ...proposalForm, companyName: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Budget</Label>
                    <Input
                      value={proposalForm.budget}
                      onChange={(e) =>
                        setProposalForm({ ...proposalForm, budget: e.target.value })
                      }
                      placeholder="₹1,50,000"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Timeline</Label>
                    <Input
                      value={proposalForm.timeline}
                      onChange={(e) =>
                        setProposalForm({ ...proposalForm, timeline: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Project Scope *</Label>
                  <Textarea
                    required
                    rows={4}
                    value={proposalForm.projectScope}
                    onChange={(e) =>
                      setProposalForm({ ...proposalForm, projectScope: e.target.value })
                    }
                    placeholder="Design & build high-converting SaaS marketing website + CRM integration..."
                  />
                </div>
                <Button type="submit" size="sm" disabled={proposalMutation.isPending}>
                  <Sparkles className="h-3.5 w-3.5" />
                  {proposalMutation.isPending ? 'Generating...' : 'Generate Proposal'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Editable Proposal</CardTitle>
                <CardDescription>Edit directly and export as Markdown.</CardDescription>
              </div>
              {proposalText ? (
                <Button variant="outline" size="sm" onClick={handleDownloadProposal}>
                  <Download className="h-3.5 w-3.5" />
                  Export .md
                </Button>
              ) : null}
            </CardHeader>
            <CardContent>
              <Textarea
                rows={14}
                value={proposalText}
                onChange={(e) => setProposalText(e.target.value)}
                placeholder="Your generated proposal will appear here..."
              />
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
