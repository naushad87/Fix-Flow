import { useAuth } from "@/hooks/use-auth";
import { useRequests } from "@/hooks/use-requests";
import { Navigation } from "@/components/Navigation";
import { RequestDialog } from "@/components/RequestDialog";
import { StatusBadge } from "@/components/StatusBadge";
import { PriorityBadge } from "@/components/PriorityBadge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, BarChart3, Clock, CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";
import { format } from "date-fns";

export default function Dashboard() {
  const { user } = useAuth();
  const { data: requests, isLoading } = useRequests(); // Fetch all for stats
  const [isNewRequestOpen, setIsNewRequestOpen] = useState(false);

  // Filter requests for dashboard
  const myRequests = requests?.filter(r => r.createdBy === user?.id) || [];
  const assignedRequests = requests?.filter(r => r.assignedTo === user?.id) || [];
  
  // Stats calculation
  const stats = {
    pending: requests?.filter(r => r.status === 'pending').length || 0,
    inProgress: requests?.filter(r => r.status === 'in_progress').length || 0,
    completed: requests?.filter(r => r.status === 'completed').length || 0,
    total: requests?.length || 0,
  };

  if (isLoading) return <DashboardSkeleton />;

  return (
    <div className="min-h-screen bg-muted/10">
      <Navigation />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold font-display tracking-tight text-foreground">
              Welcome back, {user?.firstName}
            </h1>
            <p className="text-muted-foreground mt-1">
              Here's what's happening with facility maintenance today.
            </p>
          </div>
          <Button 
            onClick={() => setIsNewRequestOpen(true)}
            className="shadow-lg shadow-primary/20 hover:shadow-primary/30 transition-all rounded-xl h-11 px-6"
          >
            <Plus className="w-5 h-5 mr-2" />
            New Request
          </Button>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard 
            title="Total Requests" 
            value={stats.total} 
            icon={BarChart3} 
            className="bg-white border-slate-100"
          />
          <StatCard 
            title="Pending" 
            value={stats.pending} 
            icon={Clock} 
            className="bg-yellow-50/50 border-yellow-100"
            iconClass="text-yellow-600 bg-yellow-100"
          />
          <StatCard 
            title="In Progress" 
            value={stats.inProgress} 
            icon={Clock} 
            className="bg-blue-50/50 border-blue-100"
            iconClass="text-blue-600 bg-blue-100"
          />
          <StatCard 
            title="Completed" 
            value={stats.completed} 
            icon={CheckCircle2} 
            className="bg-green-50/50 border-green-100"
            iconClass="text-green-600 bg-green-100"
          />
        </div>

        {/* Requests List */}
        <Card className="border-border shadow-sm rounded-2xl overflow-hidden">
          <CardHeader className="bg-card border-b px-6 py-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-display">Recent Activity</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Tabs defaultValue="my-requests" className="w-full">
              <div className="px-6 py-3 border-b bg-muted/5">
                <TabsList className="bg-muted/50 p-1 rounded-lg">
                  <TabsTrigger value="my-requests" className="rounded-md data-[state=active]:shadow-sm">
                    My Requests ({myRequests.length})
                  </TabsTrigger>
                  {user?.isAdmin && (
                    <TabsTrigger value="assigned" className="rounded-md data-[state=active]:shadow-sm">
                      Assigned to Me ({assignedRequests.length})
                    </TabsTrigger>
                  )}
                  {user?.isAdmin && (
                    <TabsTrigger value="all" className="rounded-md data-[state=active]:shadow-sm">
                      All Requests
                    </TabsTrigger>
                  )}
                </TabsList>
              </div>

              <TabsContent value="my-requests" className="m-0">
                <RequestList requests={myRequests} />
              </TabsContent>
              
              {user?.isAdmin && (
                <>
                  <TabsContent value="assigned" className="m-0">
                    <RequestList requests={assignedRequests} />
                  </TabsContent>
                  <TabsContent value="all" className="m-0">
                    <RequestList requests={requests || []} limit={5} showViewAll />
                  </TabsContent>
                </>
              )}
            </Tabs>
          </CardContent>
        </Card>
      </main>

      <RequestDialog 
        open={isNewRequestOpen} 
        onOpenChange={setIsNewRequestOpen} 
      />
    </div>
  );
}

function StatCard({ title, value, icon: Icon, className, iconClass }: any) {
  return (
    <Card className={className}>
      <CardContent className="p-6 flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <h3 className="text-3xl font-bold mt-1 font-display">{value}</h3>
        </div>
        <div className={`p-3 rounded-xl ${iconClass || "bg-slate-100 text-slate-600"}`}>
          <Icon className="w-6 h-6" />
        </div>
      </CardContent>
    </Card>
  );
}

function RequestList({ requests, limit, showViewAll }: { requests: any[], limit?: number, showViewAll?: boolean }) {
  const displayRequests = limit ? requests.slice(0, limit) : requests;

  if (requests.length === 0) {
    return (
      <div className="p-12 text-center text-muted-foreground">
        <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
          <ListTodo className="w-8 h-8 text-muted-foreground/50" />
        </div>
        <h3 className="text-lg font-medium text-foreground">No requests found</h3>
        <p>There are no maintenance requests in this view.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="divide-y divide-border/50">
        {displayRequests.map((req) => (
          <Link key={req.id} href={`/requests/${req.id}`}>
            <div className="p-6 hover:bg-muted/30 transition-colors cursor-pointer group">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-3">
                  <h4 className="text-base font-semibold text-foreground group-hover:text-primary transition-colors">
                    {req.title}
                  </h4>
                  <PriorityBadge priority={req.priority} className="h-5 text-[10px] px-1.5" />
                </div>
                <span className="text-xs text-muted-foreground">
                  {format(new Date(req.createdAt), "MMM d, yyyy")}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <div className="text-sm text-muted-foreground truncate max-w-md">
                  {req.location} • {req.description}
                </div>
                <StatusBadge status={req.status} />
              </div>
            </div>
          </Link>
        ))}
      </div>
      {showViewAll && (
        <div className="p-4 border-t bg-muted/5 text-center">
          <Link href="/requests">
            <Button variant="link" className="text-primary">
              View All Requests <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </Link>
        </div>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="min-h-screen bg-muted/10">
      <div className="h-16 border-b bg-card w-full" />
      <div className="max-w-7xl mx-auto px-4 py-8">
        <Skeleton className="h-10 w-64 mb-8" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-[400px] rounded-2xl" />
      </div>
    </div>
  );
}

// Import missing icons
import { ListTodo, ArrowRight } from "lucide-react";
