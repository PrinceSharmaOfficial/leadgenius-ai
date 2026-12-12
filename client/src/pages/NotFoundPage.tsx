import { ArrowLeft, Compass } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, EmptyState } from '@/components/ui';

export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="py-12">
      <EmptyState
        icon={Compass}
        title="Page not found"
        description="The route you requested does not exist in LeadGenius AI."
        action={
          <Button size="sm" onClick={() => navigate('/')}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </Button>
        }
      />
    </div>
  );
}
