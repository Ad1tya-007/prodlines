'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { BarChart3 } from 'lucide-react';
import { LoginForm } from './login-form';
import { ThemeToggle } from '@/components/theme-toggle';

export function LoginPage() {
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get('redirectTo') || '/app/overview';

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 relative">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-foreground flex items-center justify-center">
              <BarChart3 className="w-4 h-4 text-background" />
            </div>
            <span className="text-base font-medium tracking-tight">ProdLines</span>
          </Link>
        </div>

        <LoginForm redirectTo={redirectTo} />

        <p className="text-center text-xs text-muted-foreground">
          By continuing, you agree to our{' '}
          <Link href="#" className="hover:text-foreground underline underline-offset-2">
            Terms of Service
          </Link>{' '}
          and{' '}
          <Link href="#" className="hover:text-foreground underline underline-offset-2">
            Privacy Policy
          </Link>
        </p>
      </div>
    </div>
  );
}
