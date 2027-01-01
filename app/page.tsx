'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  GitBranch,
  Shield,
  Users,
  BarChart3,
  Bell,
  LayoutDashboard,
  Github,
  BookOpen,
  Zap,
  Code,
} from 'lucide-react';
import Navbar from '@/components/navbar';

const features = [
  {
    icon: BarChart3,
    title: 'Production LOC ownership',
    description:
      'See exactly who owns the most lines currently in production. Real metrics, not vanity stats.',
  },
  {
    icon: Bell,
    title: 'Notifications',
    description:
      'Get alerts via email, Discord, Slack, and more when stats sync. Stay informed your way.',
  },
  {
    icon: LayoutDashboard,
    title: 'Multi-repo dashboard',
    description:
      'Connect multiple repos and see an overview of production code ownership across your team.',
  },
  {
    icon: Users,
    title: 'Team insights',
    description:
      'Understand code ownership distribution across your team. Identify knowledge silos.',
  },
  {
    icon: GitBranch,
    title: 'Branch-aware counting',
    description:
      'Track production branches separately. Only merged code counts toward ownership.',
  },
  {
    icon: Shield,
    title: 'Read-only access',
    description:
      'We never write to your repos. Read-only GitHub access with no tokens stored.',
  },
];

const mockLeaderboard = [
  { rank: 1, name: 'alexchen', loc: '45,892', share: '28.4%' },
  { rank: 2, name: 'sarahdev', loc: '38,241', share: '23.7%' },
  { rank: 3, name: 'mikejohnson', loc: '28,456', share: '17.6%' },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <section className="py-20 sm:py-28 animate-fade-in">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <div className="text-center">
            <h1 className="font-serif text-[2rem] sm:text-5xl font-normal tracking-tight text-balance leading-[1.15]">
              Leaderboard for code that actually ships.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-muted-foreground text-pretty max-w-xl mx-auto leading-relaxed">
              Connect a repo and see who owns the most lines currently in
              production. Only merged code counts.
            </p>
            <div className="mt-10 search-composer max-w-xl mx-auto">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 px-2 py-1">
                <p className="flex-1 text-left text-sm text-muted-foreground px-2 py-2">
                  Connect a GitHub repository to see production ownership
                </p>
                <Button className="rounded-full shrink-0" asChild>
                  <Link href="/login">
                    <Github className="w-4 h-4 mr-1.5" />
                    Get Started
                  </Link>
                </Button>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
              <Badge variant="outline" className="px-3 py-1 text-xs">
                <Shield className="w-3.5 h-3.5 mr-1.5" />
                SOC2-ready
              </Badge>
              <Badge variant="outline" className="px-3 py-1 text-xs">
                <GitBranch className="w-3.5 h-3.5 mr-1.5" />
                Read-only access
              </Badge>
              <Badge variant="outline" className="px-3 py-1 text-xs">
                <Shield className="w-3.5 h-3.5 mr-1.5" />
                No tokens stored
              </Badge>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-12 animate-fade-in">
            <h2 className="font-serif text-3xl font-normal">Built for engineering teams</h2>
            <p className="mt-3 text-muted-foreground max-w-xl mx-auto">
              Everything you need to understand code ownership and contribution
              patterns.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((feature, index) => (
              <Card
                key={feature.title}
                className="hover-card group opacity-0 animate-fade-in"
                style={{
                  animationDelay: `${(index + 1) * 80}ms`,
                  animationFillMode: 'forwards',
                }}>
                <CardHeader>
                  <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center mb-3">
                    <feature.icon className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <CardTitle className="text-base">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-muted-foreground leading-relaxed">
                    {feature.description}
                  </CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-10 animate-fade-in">
            <h2 className="font-serif text-3xl font-normal">See your team in action</h2>
            <p className="mt-3 text-muted-foreground">
              Real-time leaderboard showing production code ownership.
            </p>
          </div>
          <Card
            className="hover-card max-w-2xl mx-auto opacity-0 animate-fade-in animate-delay-200"
            style={{ animationFillMode: 'forwards' }}>
            <CardHeader className="border-b border-border">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <GitBranch className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    acme-corp/frontend-app
                  </span>
                  <Badge variant="outline" className="text-xs">
                    main
                  </Badge>
                </div>
                <span className="text-xs text-muted-foreground">
                  Last sync: 2 min ago
                </span>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-border">
                {mockLeaderboard.map((item) => (
                  <div
                    key={item.rank}
                    className="flex items-center justify-between px-5 py-3.5 hover:bg-accent transition-colors">
                    <div className="flex items-center gap-3">
                      <span className="text-sm text-muted-foreground w-6">
                        {item.rank}
                      </span>
                      <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center text-xs font-medium">
                        {item.name[0].toUpperCase()}
                      </div>
                      <span className="text-sm font-medium">{item.name}</span>
                    </div>
                    <div className="flex items-center gap-6 text-sm">
                      <span className="font-mono text-muted-foreground">{item.loc} LOC</span>
                      <span className="text-muted-foreground w-14 text-right">
                        {item.share}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section
        id="docs"
        className="py-20 scroll-mt-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-12 animate-fade-in">
            <h2 className="font-serif text-3xl font-normal">Documentation</h2>
            <p className="mt-3 text-muted-foreground max-w-xl mx-auto">
              Everything you need to integrate ProdLines and understand how it
              works.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Card
              className="hover-card group opacity-0 animate-fade-in"
              style={{ animationFillMode: 'forwards' }}>
              <CardHeader>
                <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center mb-3">
                  <Zap className="w-4 h-4 text-muted-foreground" />
                </div>
                <CardTitle className="text-base">Quick start</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-muted-foreground leading-relaxed">
                  Connect your repo in under a minute. OAuth with GitHub, pick a
                  branch, and view your leaderboard.
                </CardDescription>
              </CardContent>
            </Card>
            <Card
              className="hover-card group opacity-0 animate-fade-in"
              style={{
                animationDelay: '80ms',
                animationFillMode: 'forwards',
              }}>
              <CardHeader>
                <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center mb-3">
                  <BookOpen className="w-4 h-4 text-muted-foreground" />
                </div>
                <CardTitle className="text-base">API reference</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-muted-foreground leading-relaxed">
                  Programmatic access to ownership data. REST endpoints for
                  stats, sync status, and webhook configuration.
                </CardDescription>
              </CardContent>
            </Card>
            <Card
              className="hover-card group opacity-0 animate-fade-in sm:col-span-2 lg:col-span-1"
              style={{
                animationDelay: '140ms',
                animationFillMode: 'forwards',
              }}>
              <CardHeader>
                <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center mb-3">
                  <Code className="w-4 h-4 text-muted-foreground" />
                </div>
                <CardTitle className="text-base">Integration guide</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-muted-foreground leading-relaxed">
                  Discord and Slack webhooks, email alerts, CI checks. Learn how
                  to embed ProdLines into your workflow.
                </CardDescription>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <section className="py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <div className="text-center py-8">
            <h2 className="font-serif text-3xl font-normal">
              Ready to see your leaderboard?
            </h2>
            <p className="mt-3 text-muted-foreground max-w-md mx-auto">
              Connect your GitHub repos in seconds. Free for public
              repositories.
            </p>
            <Button size="lg" className="mt-8 rounded-full" asChild>
              <Link href="/login">
                <Github className="w-4 h-4 mr-1.5" />
                Get Started
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="py-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-foreground flex items-center justify-center">
                <BarChart3 className="w-3.5 h-3.5 text-background" />
              </div>
              <span className="text-sm font-medium">ProdLines</span>
            </div>

            <p className="text-sm text-muted-foreground">
              © 2026 ProdLines. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
