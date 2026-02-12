import { useRequests } from "@/hooks/use-requests";
import { useAuth } from "@/hooks/use-auth";
import { Navigation } from "@/components/Navigation";
import { StatusBadge } from "@/components/StatusBadge";
import { PriorityBadge } from "@/components/PriorityBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Link, useLocation } from "wouter";
import { format } from "date-fns";
import { Search, Loader2 } from "lucide-react";
import { useState } from "react";

export default function AllRequests() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  // Redirect if not admin
  if (user && !user.isAdmin) {
    setLocation("/dashboard");
    return null;
  }

  const [filters, setFilters] = useState({
    status: "all",
    priority: "all",
    search: "",
  });

  const { data: requests, isLoading } = useRequests(filters);

  // Client-side search filtering (since API search isn't fully implemented in this example)
  const filteredRequests = requests?.filter(req => 
    req.title.toLowerCase().includes(filters.search.toLowerCase()) || 
    req.description.toLowerCase().includes(filters.search.toLowerCase())
  ) || [];

  return (
    <div className="min-h-screen bg-muted/10">
      <Navigation />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold font-display tracking-tight text-foreground">
            All Requests
          </h1>
          <p className="text-muted-foreground mt-1">
            Manage and oversee all facility maintenance tickets.
          </p>
        </div>

        {/* Filter Bar */}
        <div className="bg-card p-4 rounded-2xl border shadow-sm mb-6 flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input 
              placeholder="Search requests..." 
              className="pl-9 rounded-xl"
              value={filters.search}
              onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
            />
          </div>
          <Select 
            value={filters.status} 
            onValueChange={(val) => setFilters(prev => ({ ...prev, status: val }))}
          >
            <SelectTrigger className="w-full md:w-[180px] rounded-xl">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
            </SelectContent>
          </Select>
          
          <Select 
            value={filters.priority} 
            onValueChange={(val) => setFilters(prev => ({ ...prev, priority: val }))}
          >
            <SelectTrigger className="w-full md:w-[180px] rounded-xl">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Priorities</SelectItem>
              <SelectItem value="urgent">Urgent</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Table/List View */}
        <Card className="rounded-2xl border shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="p-12 flex justify-center">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : filteredRequests.length === 0 ? (
             <div className="p-12 text-center text-muted-foreground">
               No requests found matching your filters.
             </div>
          ) : (
            <div className="divide-y divide-border">
              {/* Header - Hidden on mobile */}
              <div className="hidden md:grid grid-cols-12 gap-4 p-4 bg-muted/40 text-xs font-semibold uppercase text-muted-foreground tracking-wider">
                <div className="col-span-5">Request Details</div>
                <div className="col-span-2">Requester</div>
                <div className="col-span-2">Assignee</div>
                <div className="col-span-2">Status</div>
                <div className="col-span-1 text-right">Actions</div>
              </div>

              {filteredRequests.map((req) => (
                <div key={req.id} className="group p-4 hover:bg-muted/20 transition-colors">
                  <div className="md:grid md:grid-cols-12 md:gap-4 md:items-center">
                    {/* Title & Meta */}
                    <div className="col-span-5 mb-4 md:mb-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Link href={`/requests/${req.id}`}>
                           <span className="font-semibold text-foreground hover:text-primary cursor-pointer text-base">
                             {req.title}
                           </span>
                        </Link>
                        <PriorityBadge priority={req.priority} className="h-5 text-[10px] px-1.5" />
                      </div>
                      <div className="text-sm text-muted-foreground truncate">
                        {req.location} • Created {format(new Date(req.createdAt), "MMM d")}
                      </div>
                    </div>

                    {/* Requester */}
                    <div className="col-span-2 mb-2 md:mb-0 flex items-center gap-2">
                       <div className="md:hidden text-xs text-muted-foreground w-20">By:</div>
                       <div className="text-sm font-medium">
                         {req.creator.firstName} {req.creator.lastName}
                       </div>
                    </div>

                    {/* Assignee */}
                    <div className="col-span-2 mb-2 md:mb-0 flex items-center gap-2">
                      <div className="md:hidden text-xs text-muted-foreground w-20">Assigned:</div>
                      <div className="text-sm text-muted-foreground">
                        {req.assignee ? (
                          <span className="text-foreground">{req.assignee.firstName} {req.assignee.lastName}</span>
                        ) : (
                          <span className="italic opacity-50">Unassigned</span>
                        )}
                      </div>
                    </div>

                    {/* Status */}
                    <div className="col-span-2 mb-4 md:mb-0 flex items-center gap-2">
                       <div className="md:hidden text-xs text-muted-foreground w-20">Status:</div>
                       <StatusBadge status={req.status} />
                    </div>

                    {/* Actions */}
                    <div className="col-span-1 text-right">
                      <Link href={`/requests/${req.id}`}>
                        <Button variant="ghost" size="sm" className="w-full md:w-auto">View</Button>
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </main>
    </div>
  );
}
