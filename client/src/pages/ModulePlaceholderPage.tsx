import { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/PageHeader';
import { Badge, Button, EmptyState, TableSkeleton } from '@/components/ui';

interface ModulePlaceholderPageProps {
  title: string;
  description: string;
  phase: string;
  icon: LucideIcon;
}

export function ModulePlaceholderPage({
  title,
  description,
  phase,
  icon,
}: ModulePlaceholderPageProps) {
  const [previewSkeleton, setPreviewSkeleton] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        actions={
          <div className="flex items-center gap-2">
            <Badge variant="secondary">{phase}</Badge>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPreviewSkeleton((prev) => !prev)}
            >
              {previewSkeleton ? 'Hide Skeleton' : 'Preview Loading State'}
            </Button>
          </div>
        }
      />

      {previewSkeleton ? (
        <TableSkeleton rows={5} columns={4} />
      ) : (
        <EmptyState
          icon={icon}
          title={`${title} module scheduled for ${phase}`}
          description="This view is wired into the LeadGenius AI application shell and will connect to live tenant-scoped MongoDB APIs in its implementation phase."
          action={
            <Button variant="outline" size="sm" onClick={() => navigate('/')}>
              Return to Dashboard
            </Button>
          }
        />
      )}
    </div>
  );
}
