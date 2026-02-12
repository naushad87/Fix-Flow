import { useAuth } from "@/hooks/use-auth";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { ArrowRight, CheckCircle2, ShieldCheck, Zap } from "lucide-react";
import { useEffect } from "react";

export default function Landing() {
  const { user, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (isAuthenticated) {
      setLocation("/dashboard");
    }
  }, [isAuthenticated, setLocation]);

  return (
    <div className="min-h-screen flex flex-col bg-background font-sans">
      {/* Header */}
      <header className="py-6 px-4 sm:px-8 border-b border-border/40 backdrop-blur-sm sticky top-0 z-10 bg-background/80">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center shadow-lg shadow-primary/20">
              <span className="text-white font-bold font-display text-2xl">F</span>
            </div>
            <span className="font-display font-bold text-2xl tracking-tight">FixFlow</span>
          </div>
          <div className="flex items-center gap-4">
            <Button asChild variant="ghost" className="hidden sm:flex font-medium">
              <a href="/api/login">Log in</a>
            </Button>
            <Button asChild className="rounded-full px-6 shadow-md hover:shadow-lg transition-all">
              <a href="/api/login">Get Started</a>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="relative py-20 sm:py-32 overflow-hidden">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(45%_40%_at_50%_60%,var(--primary)/0.1_0%,transparent_100%)]" />
          
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-4xl mx-auto">
              <h1 className="text-5xl sm:text-6xl md:text-7xl font-bold font-display tracking-tight text-foreground mb-8">
                Maintenance management <br className="hidden sm:block" />
                <span className="text-primary bg-clip-text text-transparent bg-gradient-to-r from-primary to-blue-400">
                  simplified.
                </span>
              </h1>
              <p className="text-xl sm:text-2xl text-muted-foreground mb-12 max-w-2xl mx-auto leading-relaxed">
                Streamline facility repairs, track requests in real-time, and coordinate your team with one powerful dashboard.
              </p>
              
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-20">
                <Button asChild size="lg" className="h-14 px-8 text-lg rounded-full shadow-xl shadow-primary/20 hover:shadow-2xl hover:shadow-primary/30 transition-all">
                  <a href="/api/login">
                    Start Managing Now <ArrowRight className="ml-2 w-5 h-5" />
                  </a>
                </Button>
                <Button size="lg" variant="outline" className="h-14 px-8 text-lg rounded-full border-2 hover:bg-muted/50">
                  View Demo
                </Button>
              </div>

              {/* Feature Grid */}
              <div className="grid md:grid-cols-3 gap-8 text-left">
                {[
                  {
                    icon: Zap,
                    title: "Instant Reporting",
                    description: "Submit maintenance requests in seconds with location tagging and photo uploads."
                  },
                  {
                    icon: CheckCircle2,
                    title: "Real-time Tracking",
                    description: "Monitor the status of every ticket from submission to completion."
                  },
                  {
                    icon: ShieldCheck,
                    title: "Admin Control",
                    description: "Assign tasks, manage team workload, and prioritize urgent repairs."
                  }
                ].map((feature, i) => (
                  <div key={i} className="bg-card p-8 rounded-3xl border border-border shadow-sm hover:shadow-md hover:border-primary/20 transition-all duration-300 group">
                    <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                      <feature.icon className="w-6 h-6 text-primary" />
                    </div>
                    <h3 className="text-xl font-bold mb-3 font-display">{feature.title}</h3>
                    <p className="text-muted-foreground leading-relaxed">{feature.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Dashboard Preview Section (Abstract) */}
        <section className="py-24 bg-muted/30 border-t border-border/50">
          <div className="max-w-7xl mx-auto px-4 text-center">
            <div className="relative mx-auto max-w-5xl rounded-2xl border bg-background shadow-2xl overflow-hidden aspect-[16/9]">
              {/* Abstract dashboard representation */}
              <div className="absolute inset-0 bg-background flex flex-col">
                <div className="h-14 border-b flex items-center px-6 gap-4">
                  <div className="w-3 h-3 rounded-full bg-red-400" />
                  <div className="w-3 h-3 rounded-full bg-yellow-400" />
                  <div className="w-3 h-3 rounded-full bg-green-400" />
                </div>
                <div className="flex-1 flex bg-slate-50">
                  <div className="w-64 border-r bg-background p-6 space-y-4 hidden md:block">
                    <div className="h-8 bg-slate-100 rounded w-3/4 animate-pulse" />
                    <div className="h-8 bg-slate-100 rounded w-full animate-pulse delay-75" />
                    <div className="h-8 bg-slate-100 rounded w-5/6 animate-pulse delay-150" />
                  </div>
                  <div className="flex-1 p-8 grid grid-cols-2 gap-6">
                    <div className="col-span-2 h-32 bg-white rounded-xl shadow-sm border p-6">
                      <div className="h-4 bg-slate-100 rounded w-1/4 mb-4" />
                      <div className="h-2 bg-slate-50 rounded w-full mb-2" />
                      <div className="h-2 bg-slate-50 rounded w-2/3" />
                    </div>
                    <div className="bg-white rounded-xl shadow-sm border p-6 h-48"></div>
                    <div className="bg-white rounded-xl shadow-sm border p-6 h-48"></div>
                  </div>
                </div>
              </div>
              
              {/* Overlay Content */}
              <div className="absolute inset-0 flex items-center justify-center bg-black/5 backdrop-blur-[1px]">
                 <div className="bg-white/90 backdrop-blur-md p-8 rounded-3xl shadow-2xl border border-white/20 max-w-md">
                   <h3 className="text-2xl font-bold font-display mb-2">Ready to take control?</h3>
                   <p className="text-muted-foreground mb-6">Join thousands of facility managers improving their workflow.</p>
                   <Button asChild size="lg" className="w-full rounded-xl">
                     <a href="/api/login">Create Free Account</a>
                   </Button>
                 </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="py-12 border-t border-border bg-background">
        <div className="max-w-7xl mx-auto px-4 text-center text-muted-foreground">
          <p>&copy; {new Date().getFullYear()} FixFlow. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
