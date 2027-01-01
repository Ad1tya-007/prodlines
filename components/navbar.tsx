'use client';

import Link from 'next/link';
import { Button } from './ui/button';
import { BarChart3, Github } from 'lucide-react';
import { ThemeToggle } from './theme-toggle';

export function Navbar() {
  return (
    <div className="sticky top-0 z-50 bg-background/90 backdrop-blur-md">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-14">
          <div className="flex items-center gap-8">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-foreground flex items-center justify-center">
                <BarChart3 className="w-4 h-4 text-background" />
              </div>
              <span className="text-sm font-medium tracking-tight">ProdLines</span>
            </Link>
            <nav className="hidden md:flex items-center gap-5">
              <Link
                href="/public-stats"
                className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                Public Stats
              </Link>
              <Link
                href="#features"
                className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                Features
              </Link>

              <Link
                href="#docs"
                className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                Docs
              </Link>
              <Link
                href="#status"
                className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1.5">
                Status
                <span className="w-1.5 h-1.5 bg-brand rounded-full" />
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" className="text-sm" asChild>
              <Link href="/login">Sign in</Link>
            </Button>
            <Button className="rounded-full px-4" asChild>
              <Link href="/login">
                <Github className="w-4 h-4 mr-1.5" />
                Get Started
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Navbar;
