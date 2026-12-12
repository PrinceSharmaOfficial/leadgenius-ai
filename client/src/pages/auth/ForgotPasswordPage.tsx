import { zodResolver } from '@hookform/resolvers/zod';
import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  useToast,
} from '@/components/ui';
import { ApiError, authApi } from '@/services/api';

const forgotSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
});

type ForgotFormValues = z.infer<typeof forgotSchema>;

export function ForgotPasswordPage() {
  const { toast } = useToast();
  const [resetPreview, setResetPreview] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotFormValues>({
    resolver: zodResolver(forgotSchema),
  });

  const onSubmit = async (values: ForgotFormValues) => {
    try {
      const res = await authApi.forgotPassword(values);
      setResetPreview(res.data?.resetTokenPreview ?? null);
      toast({
        title: 'Reset request processed',
        description: res.message,
        variant: 'success',
      });
    } catch (error) {
      toast({
        title: 'Request failed',
        description:
          error instanceof ApiError ? error.message : 'Unable to process request.',
        variant: 'error',
      });
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="mb-6 flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-sm">
          <Sparkles className="h-4 w-4" />
        </div>
        <span className="text-base font-semibold tracking-tight">LeadGenius AI</span>
      </div>

      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-base">Reset your password</CardTitle>
          <CardDescription>
            Enter your account email to generate a password reset token.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@company.com"
                {...register('email')}
              />
              {errors.email ? (
                <p className="text-xs text-destructive">{errors.email.message}</p>
              ) : null}
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Sending...' : 'Request Reset Link'}
            </Button>
          </form>

          {resetPreview ? (
            <div className="rounded-md border border-border bg-muted/50 p-3 text-xs space-y-1.5">
              <p className="font-medium">Development Reset Token:</p>
              <code className="block break-all text-[11px]">{resetPreview}</code>
              <Link
                to={`/reset-password?token=${encodeURIComponent(resetPreview)}`}
                className="inline-block font-medium text-primary hover:underline"
              >
                Proceed to Reset Password →
              </Link>
            </div>
          ) : null}

          <p className="text-center text-xs text-muted-foreground">
            <Link to="/login" className="font-medium text-primary hover:underline">
              Back to Sign In
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
