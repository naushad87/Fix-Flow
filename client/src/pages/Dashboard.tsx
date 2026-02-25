import { useState, useRef, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest, queryClient as qc } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Wrench, LogOut, Plus, BarChart3, AlertCircle, Clock, CheckCircle2,
  MapPin, Calendar, User, Shield, Upload, Pencil, Send, UserPlus,
  Trash2, KeyRound, AlertTriangle, Eye, Activity, X, Camera,
  RefreshCcw, ShoppingCart, FileSpreadsheet, Mail, Download,
  Circle, Square, ArrowRight, Type, Undo2, Eraser, Paintbrush, Minus
} from "lucide-react";
import { format } from "date-fns";

type Issue = {
  id: number;
  title: string;
  description: string;
  location: string;
  priority: string;
  status: string;
  photo: string;
  scribbleData: string;
  dept: string;
  submittedBy: string;
  assignedTo: string;
  assignedBy: string;
  verifiedBy: string;
  resolvedPhoto: string;
  resolutionNotes: string;
  createdAt: string;
  updatedAt: string;
};

type PurchaseRequest = {
  id: number;
  issueId: number;
  requestedBy: string;
  reason: string;
  status: string;
  approvedBy: string;
  timeframe: string;
  rejectionReason: string;
  createdAt: string;
  updatedAt: string;
};

type StatsRaw = {
  statusCounts: { status: string; count: number }[];
  priorityCounts: { priority: string; count: number }[];
  total: number;
};

type Stats = {
  statusCounts: Record<string, number>;
  priorityCounts: Record<string, number>;
  total: number;
};

type TeamMember = {
  username: string;
  fullName: string;
  dept: string;
};

type AppUser = {
  id: string;
  username: string;
  role: string;
  dept: string;
  fullName: string;
  email: string;
  active: boolean;
  createdAt: string;
};

type LogEntry = {
  id: number;
  issueId: number;
  action: string;
  performedBy: string;
  details: string;
  createdAt: string;
};

type DeptStat = {
  dept: string;
  total: number;
  resolved: number;
  percentage: number;
};

function roleLabel(role: string) {
  const map: Record<string, string> = {
    super_admin: "Super Admin",
    security_head: "Security Head",
    security_staff: "Security Staff",
    maintenance_head: "Maintenance Head",
    team_member: "Team Member",
    purchasing_head: "Purchase Head",
  };
  return map[role] || role;
}

function deptLabel(dept: string) {
  const map: Record<string, string> = {
    cctv: "CCTV",
    civil: "Civil",
    mep: "MEP",
    it: "IT",
    housekeeping: "Housekeeping",
    st: "ST",
    security: "Security",
    purchasing: "Purchasing",
  };
  return map[dept] || dept;
}

function statusLabel(status: string) {
  const map: Record<string, string> = {
    escalated_purchasing: "Escalated to Purchasing",
    purchasing_approved: "Purchase Approved",
    purchasing_rejected: "Purchase Rejected",
    in_progress: "In Progress",
  };
  return map[status] || status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function Dashboard() {
  const { user, logout, isLoggingOut } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [selectedIssueId, setSelectedIssueId] = useState<number | null>(null);
  const [createIssueOpen, setCreateIssueOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [reassignOpen, setReassignOpen] = useState(false);
  const [updateStatusOpen, setUpdateStatusOpen] = useState(false);
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [escalateOpen, setEscalateOpen] = useState(false);
  const [scribbleOpen, setScribbleOpen] = useState(false);
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [resetPasswordOpen, setResetPasswordOpen] = useState<string | null>(null);
  const [deleteUserOpen, setDeleteUserOpen] = useState<string | null>(null);
  const [clearIssuesOpen, setClearIssuesOpen] = useState(false);

  const { data: stats, isLoading: statsLoading } = useQuery<Stats>({
    queryKey: ["/api/stats"],
    queryFn: async () => {
      const res = await fetch("/api/stats", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch stats");
      const raw: StatsRaw = await res.json();
      const statusCounts: Record<string, number> = {};
      raw.statusCounts.forEach((s) => { statusCounts[s.status] = s.count; });
      const priorityCounts: Record<string, number> = {};
      raw.priorityCounts.forEach((p) => { priorityCounts[p.priority] = p.count; });
      return { statusCounts, priorityCounts, total: raw.total };
    },
  });

  const { data: issues, isLoading: issuesLoading } = useQuery<Issue[]>({
    queryKey: ["/api/issues"],
  });

  const { data: allUsers } = useQuery<AppUser[]>({
    queryKey: ["/api/users"],
    enabled: user?.role === "super_admin",
  });

  const { data: pendingPRs } = useQuery<PurchaseRequest[]>({
    queryKey: ["/api/purchase-requests/pending"],
    enabled: user?.role === "purchasing_head" || user?.role === "super_admin",
  });

  const canReport = user?.role === "security_staff" || user?.role === "super_admin";
  const isSuperAdmin = user?.role === "super_admin";
  const isSecurityHead = user?.role === "security_head";
  const isPurchasingHead = user?.role === "purchasing_head";

  const sc = stats?.statusCounts || {};
  const openCount = (sc.open || 0) + (sc.notified || 0);
  const inProgressCount = (sc.assigned || 0) + (sc.in_progress || 0);
  const resolvedCount = (sc.resolved || 0) + (sc.closed || 0);
  const escalatedCount = (sc.escalated_purchasing || 0) + (sc.purchasing_approved || 0) + (sc.purchasing_rejected || 0);

  if (statsLoading || issuesLoading) return <DashboardSkeleton />;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 h-14">
          <div className="flex items-center gap-2">
            <Wrench className="w-6 h-6 text-primary" />
            <span className="font-display font-bold text-xl text-primary" data-testid="text-logo">FixFlow</span>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <Badge className={`role-tag-${user?.role} text-xs no-default-hover-elevate no-default-active-elevate`} data-testid="badge-user-role">
              {roleLabel(user?.role || "")}
            </Badge>
            <span className="text-sm text-foreground" data-testid="text-user-name">{user?.fullName || user?.username}</span>
            <Button variant="ghost" size="sm" onClick={() => logout()} disabled={isLoggingOut} data-testid="button-sign-out">
              <LogOut className="w-4 h-4 mr-1" />
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Issues" value={stats?.total || 0} icon={BarChart3} colorClass="text-blue-400 bg-blue-900/30" />
          <StatCard title="Open" value={openCount} icon={AlertCircle} colorClass="text-orange-400 bg-orange-900/30" />
          <StatCard title="In Progress" value={inProgressCount} icon={Clock} colorClass="text-cyan-400 bg-cyan-900/30" />
          <StatCard title="Resolved" value={resolvedCount} icon={CheckCircle2} colorClass="text-green-400 bg-green-900/30" />
        </div>

        <Tabs defaultValue="issues">
          <TabsList data-testid="tabs-main" className="flex-wrap">
            <TabsTrigger value="issues" data-testid="tab-issues">Issues</TabsTrigger>
            {(isPurchasingHead || isSuperAdmin) && <TabsTrigger value="purchasing" data-testid="tab-purchasing">Purchasing</TabsTrigger>}
            {isSuperAdmin && <TabsTrigger value="reports" data-testid="tab-reports">Reports</TabsTrigger>}
            {isSuperAdmin && <TabsTrigger value="admin" data-testid="tab-admin">Admin</TabsTrigger>}
            {isSecurityHead && <TabsTrigger value="notifications" data-testid="tab-notifications">Notifications</TabsTrigger>}
          </TabsList>

          <TabsContent value="issues" className="mt-4 space-y-4">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <h2 className="text-xl font-bold font-display" data-testid="text-issues-heading">Issues</h2>
              {canReport && (
                <Button onClick={() => setCreateIssueOpen(true)} data-testid="button-report-issue">
                  <Plus className="w-4 h-4 mr-1" />
                  Report Issue
                </Button>
              )}
            </div>

            {(!issues || issues.length === 0) ? (
              <Card>
                <CardContent className="p-12 text-center text-muted-foreground">
                  <AlertCircle className="w-12 h-12 mx-auto mb-3 text-muted-foreground/50" />
                  <p className="text-lg font-medium text-foreground">No issues found</p>
                  <p className="text-sm">There are no issues to display.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-3">
                {issues.map((issue) => (
                  <Card
                    key={issue.id}
                    className="hover-elevate cursor-pointer"
                    onClick={() => setSelectedIssueId(issue.id)}
                    data-testid={`card-issue-${issue.id}`}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-foreground truncate" data-testid={`text-issue-title-${issue.id}`}>{issue.title}</h3>
                          <div className="flex items-center gap-2 mt-1 flex-wrap text-sm text-muted-foreground">
                            <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{issue.location || "N/A"}</span>
                            <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{issue.createdAt ? format(new Date(issue.createdAt), "MMM d, yyyy") : ""}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant="outline" className={`status-badge-${issue.status} text-xs`} data-testid={`badge-status-${issue.id}`}>
                            {statusLabel(issue.status)}
                          </Badge>
                          <Badge variant="outline" className={`priority-badge-${issue.priority} text-xs`} data-testid={`badge-priority-${issue.id}`}>
                            {issue.priority}
                          </Badge>
                          {issue.dept && (
                            <Badge variant="secondary" className="text-xs" data-testid={`badge-dept-${issue.id}`}>
                              {deptLabel(issue.dept)}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {(isPurchasingHead || isSuperAdmin) && (
            <TabsContent value="purchasing" className="mt-4 space-y-4">
              <PurchasingPanel pendingPRs={pendingPRs || []} />
            </TabsContent>
          )}

          {isSuperAdmin && (
            <TabsContent value="reports" className="mt-4 space-y-4">
              <ReportsPanel />
            </TabsContent>
          )}

          {isSuperAdmin && (
            <TabsContent value="admin" className="mt-4 space-y-6">
              <AdminPanel
                users={allUsers || []}
                onCreateUser={() => setCreateUserOpen(true)}
                onResetPassword={(id) => setResetPasswordOpen(id)}
                onDeleteUser={(id) => setDeleteUserOpen(id)}
              />
              <DangerZone onClearIssues={() => setClearIssuesOpen(true)} />
            </TabsContent>
          )}

          {isSecurityHead && (
            <TabsContent value="notifications" className="mt-4 space-y-4">
              <WeeklyNotificationPanel />
            </TabsContent>
          )}
        </Tabs>
      </main>

      {selectedIssueId && (
        <IssueDetailDialog
          issueId={selectedIssueId}
          onClose={() => setSelectedIssueId(null)}
          userRole={user?.role || ""}
          onNotify={() => setNotifyOpen(true)}
          onAssign={() => setAssignOpen(true)}
          onReassign={() => setReassignOpen(true)}
          onUpdateStatus={() => setUpdateStatusOpen(true)}
          onEscalate={() => setEscalateOpen(true)}
          onScribble={() => setScribbleOpen(true)}
        />
      )}

      <CreateIssueDialog open={createIssueOpen} onOpenChange={setCreateIssueOpen} />

      {selectedIssueId && notifyOpen && (
        <NotifyDialog issueId={selectedIssueId} open={notifyOpen} onOpenChange={setNotifyOpen} />
      )}

      {selectedIssueId && assignOpen && (
        <AssignDialog issueId={selectedIssueId} open={assignOpen} onOpenChange={setAssignOpen} />
      )}

      {selectedIssueId && reassignOpen && (
        <ReassignDialog issueId={selectedIssueId} open={reassignOpen} onOpenChange={setReassignOpen} />
      )}

      {selectedIssueId && updateStatusOpen && (
        <UpdateStatusDialog issueId={selectedIssueId} open={updateStatusOpen} onOpenChange={setUpdateStatusOpen} userRole={user?.role || ""} />
      )}

      {selectedIssueId && escalateOpen && (
        <EscalatePurchasingDialog issueId={selectedIssueId} open={escalateOpen} onOpenChange={setEscalateOpen} />
      )}

      {selectedIssueId && scribbleOpen && (
        <ScribbleOnPhotoDialog issueId={selectedIssueId} open={scribbleOpen} onOpenChange={setScribbleOpen} />
      )}

      <CreateUserDialog open={createUserOpen} onOpenChange={setCreateUserOpen} />

      {resetPasswordOpen && (
        <ResetPasswordDialog userId={resetPasswordOpen} open={!!resetPasswordOpen} onOpenChange={() => setResetPasswordOpen(null)} />
      )}

      {deleteUserOpen && (
        <DeleteUserDialog userId={deleteUserOpen} open={!!deleteUserOpen} onOpenChange={() => setDeleteUserOpen(null)} />
      )}

      <ClearIssuesDialog open={clearIssuesOpen} onOpenChange={setClearIssuesOpen} />
    </div>
  );
}

function StatCard({ title, value, icon: Icon, colorClass }: { title: string; value: number; icon: any; colorClass: string }) {
  return (
    <Card data-testid={`card-stat-${title.toLowerCase().replace(/\s/g, "-")}`}>
      <CardContent className="p-4 flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-muted-foreground">{title}</p>
          <h3 className="text-2xl font-bold font-display mt-1">{value}</h3>
        </div>
        <div className={`p-2 rounded-md ${colorClass}`}>
          <Icon className="w-5 h-5" />
        </div>
      </CardContent>
    </Card>
  );
}

function IssueDetailDialog({
  issueId, onClose, userRole, onNotify, onAssign, onReassign, onUpdateStatus, onEscalate, onScribble,
}: {
  issueId: number; onClose: () => void; userRole: string;
  onNotify: () => void; onAssign: () => void; onReassign: () => void;
  onUpdateStatus: () => void; onEscalate: () => void; onScribble: () => void;
}) {
  const { data: issue, isLoading } = useQuery<Issue>({
    queryKey: ["/api/issues", issueId],
  });

  const { data: logs } = useQuery<LogEntry[]>({
    queryKey: ["/api/issues", issueId, "log"],
  });

  const { data: purchaseReqs } = useQuery<PurchaseRequest[]>({
    queryKey: ["/api/purchase-requests", issueId],
    queryFn: async () => {
      const res = await fetch(`/api/purchase-requests?issue_id=${issueId}`, { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
  });

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const closeMutation = useMutation({
    mutationFn: async () => {
      const form = new FormData();
      form.append("status", "closed");
      form.append("resolution_notes", "Closed by admin");
      await fetch(`/api/issues/${issueId}/update-status`, {
        method: "POST",
        body: form,
        credentials: "include",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/issues"] });
      queryClient.invalidateQueries({ queryKey: ["/api/issues", issueId] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      toast({ title: "Issue closed" });
    },
  });

  if (isLoading || !issue) {
    return (
      <Dialog open onOpenChange={() => onClose()}>
        <DialogContent className="max-w-2xl">
          <div className="space-y-4 p-4">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  const canNotify = (userRole === "security_head" || userRole === "super_admin") && issue.status === "open";
  const canAssign = (userRole === "maintenance_head" || userRole === "security_head" || userRole === "super_admin") && (issue.status === "open" || issue.status === "notified");
  const canReassign = (userRole === "security_head" || userRole === "super_admin") && issue.dept && issue.status !== "closed" && issue.status !== "resolved";
  const canUpdateStatus = (userRole === "team_member" || userRole === "super_admin") && (issue.status === "assigned" || issue.status === "in_progress" || issue.status === "purchasing_approved");
  const canClose = userRole === "super_admin" && issue.status === "resolved";
  const canEscalate = (userRole === "team_member" || userRole === "super_admin") && (issue.status === "assigned" || issue.status === "in_progress");
  const canScribble = (userRole === "security_head" || userRole === "super_admin");

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3 flex-wrap" data-testid="text-issue-detail-title">
            {issue.title}
          </DialogTitle>
          <DialogDescription className="sr-only">Issue details and actions</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="outline" className={`status-badge-${issue.status} text-xs`}>{statusLabel(issue.status)}</Badge>
            <Badge variant="outline" className={`priority-badge-${issue.priority} text-xs`}>{issue.priority}</Badge>
            {issue.dept && <Badge variant="secondary" className="text-xs">{deptLabel(issue.dept)}</Badge>}
          </div>

          {issue.description && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">Description</p>
              <p className="text-sm text-foreground" data-testid="text-issue-description">{issue.description}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Location</p>
              <p className="flex items-center gap-1"><MapPin className="w-3 h-3" />{issue.location || "N/A"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Submitted By</p>
              <p className="flex items-center gap-1"><User className="w-3 h-3" />{issue.submittedBy}</p>
            </div>
            {issue.assignedTo && (
              <div>
                <p className="text-xs text-muted-foreground">Assigned To</p>
                <p className="flex items-center gap-1"><User className="w-3 h-3" />{issue.assignedTo}</p>
              </div>
            )}
            <div>
              <p className="text-xs text-muted-foreground">Created</p>
              <p className="flex items-center gap-1"><Calendar className="w-3 h-3" />{issue.createdAt ? format(new Date(issue.createdAt), "MMM d, yyyy HH:mm") : ""}</p>
            </div>
          </div>

          {issue.photo && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">Photo</p>
              <img src={issue.photo} alt="Issue photo" className="rounded-md max-h-48 object-cover" data-testid="img-issue-photo" />
            </div>
          )}

          {issue.scribbleData && issue.scribbleData.startsWith("data:") && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">Annotation</p>
              <img src={issue.scribbleData} alt="Scribble annotation" className="rounded-md max-h-48 object-cover" data-testid="img-scribble" />
            </div>
          )}

          {issue.resolvedPhoto && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">Resolution Photo</p>
              <img src={issue.resolvedPhoto} alt="Resolution photo" className="rounded-md max-h-48 object-cover" data-testid="img-resolved-photo" />
            </div>
          )}

          {issue.resolutionNotes && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">Resolution Notes</p>
              <p className="text-sm" data-testid="text-resolution-notes">{issue.resolutionNotes}</p>
            </div>
          )}

          {purchaseReqs && purchaseReqs.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1"><ShoppingCart className="w-3 h-3" />Purchase Requests</p>
              <div className="space-y-2">
                {purchaseReqs.map((pr) => (
                  <div key={pr.id} className="text-xs border rounded-md p-2 border-border" data-testid={`purchase-request-${pr.id}`}>
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <Badge variant="outline" className="text-xs">{pr.status}</Badge>
                      <span className="text-muted-foreground">by {pr.requestedBy}</span>
                    </div>
                    <p className="text-foreground">{pr.reason}</p>
                    {pr.timeframe && <p className="text-muted-foreground mt-1">Delivery: {pr.timeframe}</p>}
                    {pr.rejectionReason && <p className="text-destructive mt-1">Rejected: {pr.rejectionReason}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {logs && logs.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1"><Activity className="w-3 h-3" />Activity Log</p>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {logs.map((log) => (
                  <div key={log.id} className="text-xs border-l-2 border-border pl-3 py-1" data-testid={`log-entry-${log.id}`}>
                    <p className="text-foreground font-medium">{log.action}</p>
                    {log.details && <p className="text-muted-foreground">{log.details}</p>}
                    <p className="text-muted-foreground">{log.performedBy} - {log.createdAt ? format(new Date(log.createdAt), "MMM d HH:mm") : ""}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-border">
            {canScribble && (
              <Button size="sm" variant="secondary" onClick={onScribble} data-testid="button-scribble">
                <Pencil className="w-4 h-4 mr-1" />Annotate Photo
              </Button>
            )}
            {canNotify && (
              <Button size="sm" variant="secondary" onClick={onNotify} data-testid="button-notify">
                <Send className="w-4 h-4 mr-1" />Notify
              </Button>
            )}
            {canAssign && (
              <Button size="sm" variant="secondary" onClick={onAssign} data-testid="button-assign">
                <Shield className="w-4 h-4 mr-1" />Assign
              </Button>
            )}
            {canReassign && (
              <Button size="sm" variant="secondary" onClick={onReassign} data-testid="button-reassign">
                <RefreshCcw className="w-4 h-4 mr-1" />Reassign
              </Button>
            )}
            {canEscalate && (
              <Button size="sm" variant="secondary" onClick={onEscalate} data-testid="button-escalate">
                <ShoppingCart className="w-4 h-4 mr-1" />Escalate to Purchasing
              </Button>
            )}
            {canUpdateStatus && (
              <Button size="sm" variant="secondary" onClick={onUpdateStatus} data-testid="button-update-status">
                <Pencil className="w-4 h-4 mr-1" />Update Status
              </Button>
            )}
            {canClose && (
              <Button size="sm" variant="destructive" onClick={() => closeMutation.mutate()} disabled={closeMutation.isPending} data-testid="button-close-issue">
                <CheckCircle2 className="w-4 h-4 mr-1" />Close Issue
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CreateIssueDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [priority, setPriority] = useState("medium");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, []);

  useEffect(() => {
    if (open) clearCanvas();
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      }
    };
  }, [open, clearCanvas]);

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
    } catch {
      toast({ title: "Camera access denied", variant: "destructive" });
    }
  }

  function captureFromCamera() {
    if (!videoRef.current) return;
    const canvas = document.createElement("canvas");
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0);
      const dataUrl = canvas.toDataURL("image/jpeg");
      setCapturedPhoto(dataUrl);

      canvas.toBlob((blob) => {
        if (blob) {
          const file = new File([blob], "camera-capture.jpg", { type: "image/jpeg" });
          setPhotoFile(file);
        }
      }, "image/jpeg");
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDrawing(true);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const handleCanvasTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    setIsDrawing(true);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    ctx.beginPath();
    ctx.moveTo(touch.clientX - rect.left, touch.clientY - rect.top);
  };

  const handleCanvasTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineTo(touch.clientX - rect.left, touch.clientY - rect.top);
    ctx.stroke();
  };

  const handleCanvasMouseUp = () => setIsDrawing(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append("title", title);
      form.append("description", description);
      form.append("location", location);
      form.append("priority", priority);
      if (photoFile) form.append("photo", photoFile);
      const canvas = canvasRef.current;
      if (canvas) form.append("scribble_data", canvas.toDataURL());

      const res = await fetch("/api/issues", {
        method: "POST",
        body: form,
        credentials: "include",
      });
      if (!res.ok) throw new Error(await res.text());

      queryClient.invalidateQueries({ queryKey: ["/api/issues"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      toast({ title: "Issue reported successfully" });
      onOpenChange(false);
      setTitle(""); setDescription(""); setLocation(""); setPriority("medium"); setPhotoFile(null); setCapturedPhoto(null);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Report New Issue</DialogTitle>
          <DialogDescription className="sr-only">Fill in the details to report a new issue</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Title</Label>
            <Input data-testid="input-issue-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea data-testid="input-issue-description" value={description} onChange={(e) => setDescription(e.target.value)} className="resize-none" />
          </div>
          <div className="space-y-2">
            <Label>Location</Label>
            <Input data-testid="input-issue-location" value={location} onChange={(e) => setLocation(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Priority</Label>
            <Select value={priority} onValueChange={setPriority}>
              <SelectTrigger data-testid="select-priority"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Photo</Label>
            <div className="flex items-center gap-2 flex-wrap">
              <Button type="button" variant="secondary" size="sm" onClick={() => document.getElementById("photo-upload")?.click()} data-testid="button-upload-photo">
                <Upload className="w-4 h-4 mr-1" />Upload
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={startCamera} data-testid="button-live-camera">
                <Camera className="w-4 h-4 mr-1" />Live Camera
              </Button>
              <input id="photo-upload" type="file" accept="image/*" className="hidden" onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) { setPhotoFile(f); setCapturedPhoto(null); }
              }} />
            </div>
            {cameraActive && (
              <div className="space-y-2">
                <video ref={videoRef} autoPlay playsInline className="w-full rounded-md max-h-48 object-cover" data-testid="video-camera-preview" />
                <Button type="button" size="sm" onClick={captureFromCamera} data-testid="button-capture-photo">
                  <Camera className="w-4 h-4 mr-1" />Capture
                </Button>
              </div>
            )}
            {capturedPhoto && !cameraActive && (
              <img src={capturedPhoto} alt="Captured" className="w-full rounded-md max-h-48 object-cover" />
            )}
            {photoFile && !capturedPhoto && (
              <p className="text-xs text-muted-foreground">{photoFile.name}</p>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label>Scribble / Annotation</Label>
              <Button type="button" variant="ghost" size="sm" onClick={clearCanvas} data-testid="button-clear-canvas">
                <X className="w-3 h-3 mr-1" />Clear
              </Button>
            </div>
            <canvas
              ref={canvasRef}
              width={400}
              height={200}
              className="w-full border border-border rounded-md cursor-crosshair touch-none"
              onMouseDown={handleCanvasMouseDown}
              onMouseMove={handleCanvasMouseMove}
              onMouseUp={handleCanvasMouseUp}
              onMouseLeave={handleCanvasMouseUp}
              onTouchStart={handleCanvasTouchStart}
              onTouchMove={handleCanvasTouchMove}
              onTouchEnd={handleCanvasMouseUp}
              data-testid="canvas-scribble"
            />
          </div>

          <DialogFooter>
            <Button type="submit" disabled={submitting || !title} data-testid="button-submit-issue">
              {submitting ? "Submitting..." : "Report Issue"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function NotifyDialog({ issueId, open, onOpenChange }: { issueId: number; open: boolean; onOpenChange: (v: boolean) => void }) {
  const [message, setMessage] = useState("Check the location and verify the issue");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const mutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/issues/${issueId}/notify`, { message });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/issues"] });
      queryClient.invalidateQueries({ queryKey: ["/api/issues", issueId] });
      queryClient.invalidateQueries({ queryKey: ["/api/issues", issueId, "log"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      toast({ title: "Team notified" });
      onOpenChange(false);
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Notify Team</DialogTitle>
          <DialogDescription className="sr-only">Send a notification to the team</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Message</Label>
            <Textarea value={message} onChange={(e) => setMessage(e.target.value)} data-testid="input-notify-message" className="resize-none" />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending} data-testid="button-send-notification">
            {mutation.isPending ? "Sending..." : "Notify"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AssignDialog({ issueId, open, onOpenChange }: { issueId: number; open: boolean; onOpenChange: (v: boolean) => void }) {
  const [dept, setDept] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editPriority, setEditPriority] = useState("medium");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: issue } = useQuery<Issue>({ queryKey: ["/api/issues", issueId] });

  useEffect(() => {
    if (issue) {
      setEditTitle(issue.title || "");
      setEditDescription(issue.description || "");
      setEditLocation(issue.location || "");
      setEditPriority(issue.priority || "medium");
    }
  }, [issue]);

  const { data: departments } = useQuery<string[]>({ queryKey: ["/api/departments"] });
  const { data: members } = useQuery<TeamMember[]>({
    queryKey: ["/api/team-members", dept],
    queryFn: async () => {
      if (!dept) return [];
      const res = await fetch(`/api/team-members?dept=${dept}`, { credentials: "include" });
      return res.json();
    },
    enabled: !!dept,
  });

  const mutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/issues/${issueId}/verify`, {
        dept, assigned_to: assignedTo,
        title: editTitle, description: editDescription,
        location: editLocation, priority: editPriority,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/issues"] });
      queryClient.invalidateQueries({ queryKey: ["/api/issues", issueId] });
      queryClient.invalidateQueries({ queryKey: ["/api/issues", issueId, "log"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      toast({ title: "Issue assigned" });
      onOpenChange(false);
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Assign Issue</DialogTitle>
          <DialogDescription className="sr-only">Edit issue details and assign to a department and team member</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Title</Label>
            <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} data-testid="input-assign-title" />
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea value={editDescription} onChange={(e) => setEditDescription(e.target.value)} className="resize-none" rows={3} data-testid="input-assign-description" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Location</Label>
              <Input value={editLocation} onChange={(e) => setEditLocation(e.target.value)} data-testid="input-assign-location" />
            </div>
            <div className="space-y-2">
              <Label>Priority</Label>
              <Select value={editPriority} onValueChange={setEditPriority}>
                <SelectTrigger data-testid="select-assign-priority"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="border-t border-orange-500/20 pt-4 space-y-2">
            <Label>Department</Label>
            <Select value={dept} onValueChange={(v) => { setDept(v); setAssignedTo(""); }}>
              <SelectTrigger data-testid="select-dept"><SelectValue placeholder="Select department" /></SelectTrigger>
              <SelectContent>
                {departments?.filter(d => d !== "security" && d !== "purchasing").map(d => (
                  <SelectItem key={d} value={d}>{deptLabel(d)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {members && members.length > 0 && (
            <div className="space-y-2">
              <Label>Assign To</Label>
              <Select value={assignedTo} onValueChange={setAssignedTo}>
                <SelectTrigger data-testid="select-member"><SelectValue placeholder="Select member" /></SelectTrigger>
                <SelectContent>
                  {members.map(m => (
                    <SelectItem key={m.username} value={m.username}>{m.fullName || m.username}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending || !dept} data-testid="button-submit-assign">
            {mutation.isPending ? "Assigning..." : "Assign"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ReassignDialog({ issueId, open, onOpenChange }: { issueId: number; open: boolean; onOpenChange: (v: boolean) => void }) {
  const [dept, setDept] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editPriority, setEditPriority] = useState("medium");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: issue } = useQuery<Issue>({ queryKey: ["/api/issues", issueId] });

  useEffect(() => {
    if (issue) {
      setEditTitle(issue.title || "");
      setEditDescription(issue.description || "");
      setEditLocation(issue.location || "");
      setEditPriority(issue.priority || "medium");
    }
  }, [issue]);

  const { data: departments } = useQuery<string[]>({ queryKey: ["/api/departments"] });
  const { data: members } = useQuery<TeamMember[]>({
    queryKey: ["/api/team-members", dept],
    queryFn: async () => {
      if (!dept) return [];
      const res = await fetch(`/api/team-members?dept=${dept}`, { credentials: "include" });
      return res.json();
    },
    enabled: !!dept,
  });

  const mutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/issues/${issueId}/reassign`, {
        dept, assigned_to: assignedTo,
        title: editTitle, description: editDescription,
        location: editLocation, priority: editPriority,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/issues"] });
      queryClient.invalidateQueries({ queryKey: ["/api/issues", issueId] });
      queryClient.invalidateQueries({ queryKey: ["/api/issues", issueId, "log"] });
      toast({ title: "Issue reassigned" });
      onOpenChange(false);
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Reassign Issue</DialogTitle>
          <DialogDescription className="sr-only">Edit issue details and reassign to a different department</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Title</Label>
            <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} data-testid="input-reassign-title" />
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea value={editDescription} onChange={(e) => setEditDescription(e.target.value)} className="resize-none" rows={3} data-testid="input-reassign-description" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Location</Label>
              <Input value={editLocation} onChange={(e) => setEditLocation(e.target.value)} data-testid="input-reassign-location" />
            </div>
            <div className="space-y-2">
              <Label>Priority</Label>
              <Select value={editPriority} onValueChange={setEditPriority}>
                <SelectTrigger data-testid="select-reassign-priority"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="border-t border-orange-500/20 pt-4 space-y-2">
            <Label>New Department</Label>
            <Select value={dept} onValueChange={(v) => { setDept(v); setAssignedTo(""); }}>
              <SelectTrigger data-testid="select-reassign-dept"><SelectValue placeholder="Select department" /></SelectTrigger>
              <SelectContent>
                {departments?.filter(d => d !== "security" && d !== "purchasing").map(d => (
                  <SelectItem key={d} value={d}>{deptLabel(d)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {members && members.length > 0 && (
            <div className="space-y-2">
              <Label>Assign To</Label>
              <Select value={assignedTo} onValueChange={setAssignedTo}>
                <SelectTrigger data-testid="select-reassign-member"><SelectValue placeholder="Select member" /></SelectTrigger>
                <SelectContent>
                  {members.map(m => (
                    <SelectItem key={m.username} value={m.username}>{m.fullName || m.username}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending || !dept} data-testid="button-submit-reassign">
            {mutation.isPending ? "Reassigning..." : "Reassign"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function UpdateStatusDialog({ issueId, open, onOpenChange, userRole }: { issueId: number; open: boolean; onOpenChange: (v: boolean) => void; userRole: string }) {
  const [status, setStatus] = useState("in_progress");
  const [notes, setNotes] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCameraActive(true);
    } catch {
      toast({ title: "Camera access denied", variant: "destructive" });
    }
  }

  function captureFromCamera() {
    if (!videoRef.current) return;
    const canvas = document.createElement("canvas");
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0);
      const dataUrl = canvas.toDataURL("image/jpeg");
      setCapturedPhoto(dataUrl);
      canvas.toBlob((blob) => {
        if (blob) setPhotoFile(new File([blob], "resolution-capture.jpg", { type: "image/jpeg" }));
      }, "image/jpeg");
    }
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
    setCameraActive(false);
  }

  const mutation = useMutation({
    mutationFn: async () => {
      const form = new FormData();
      form.append("status", status);
      if (notes) form.append("resolution_notes", notes);
      if (photoFile) form.append("resolved_photo", photoFile);

      await fetch(`/api/issues/${issueId}/update-status`, {
        method: "POST",
        body: form,
        credentials: "include",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/issues"] });
      queryClient.invalidateQueries({ queryKey: ["/api/issues", issueId] });
      queryClient.invalidateQueries({ queryKey: ["/api/issues", issueId, "log"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      toast({ title: "Status updated" });
      onOpenChange(false);
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Update Status</DialogTitle>
          <DialogDescription className="sr-only">Update the issue status</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger data-testid="select-status"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="resolved">Resolved</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Notes</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} data-testid="input-status-notes" className="resize-none" />
          </div>
          <div className="space-y-2">
            <Label>Resolution Photo</Label>
            <div className="flex items-center gap-2 flex-wrap">
              <Button type="button" variant="secondary" size="sm" onClick={() => document.getElementById("status-photo-upload")?.click()} data-testid="button-upload-resolution-photo">
                <Upload className="w-4 h-4 mr-1" />Upload
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={startCamera} data-testid="button-resolution-camera">
                <Camera className="w-4 h-4 mr-1" />Live Camera
              </Button>
              <input id="status-photo-upload" type="file" accept="image/*" className="hidden" onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) { setPhotoFile(f); setCapturedPhoto(null); }
              }} />
            </div>
            {cameraActive && (
              <div className="space-y-2">
                <video ref={videoRef} autoPlay playsInline className="w-full rounded-md max-h-48 object-cover" />
                <Button type="button" size="sm" onClick={captureFromCamera}>
                  <Camera className="w-4 h-4 mr-1" />Capture
                </Button>
              </div>
            )}
            {capturedPhoto && !cameraActive && <img src={capturedPhoto} alt="Captured" className="w-full rounded-md max-h-32 object-cover" />}
            {photoFile && !capturedPhoto && <p className="text-xs text-muted-foreground">{photoFile.name}</p>}
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending} data-testid="button-submit-status">
            {mutation.isPending ? "Updating..." : "Update Status"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EscalatePurchasingDialog({ issueId, open, onOpenChange }: { issueId: number; open: boolean; onOpenChange: (v: boolean) => void }) {
  const [reason, setReason] = useState("");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const mutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/issues/${issueId}/escalate-purchasing`, { reason });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/issues"] });
      queryClient.invalidateQueries({ queryKey: ["/api/issues", issueId] });
      queryClient.invalidateQueries({ queryKey: ["/api/issues", issueId, "log"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/purchase-requests"] });
      toast({ title: "Escalated to Purchasing" });
      onOpenChange(false);
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Escalate to Purchasing</DialogTitle>
          <DialogDescription>Submit a purchase request for items needed to resolve this issue.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Reason / Items Needed</Label>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Describe items needed and why..." data-testid="input-escalation-reason" className="resize-none" />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending || !reason} data-testid="button-submit-escalation">
            {mutation.isPending ? "Submitting..." : "Submit to Purchasing"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type DrawTool = "pen" | "circle" | "rectangle" | "arrow" | "line" | "text";

function ScribbleOnPhotoDialog({ issueId, open, onOpenChange }: { issueId: number; open: boolean; onOpenChange: (v: boolean) => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [tool, setTool] = useState<DrawTool>("pen");
  const [color, setColor] = useState("#f97316");
  const [brushSize, setBrushSize] = useState(4);
  const [startPos, setStartPos] = useState<{ x: number; y: number } | null>(null);
  const [history, setHistory] = useState<ImageData[]>([]);
  const [textInput, setTextInput] = useState("");
  const [textPos, setTextPos] = useState<{ x: number; y: number } | null>(null);
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: issue } = useQuery<Issue>({
    queryKey: ["/api/issues", issueId],
  });

  const saveSnapshot = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
    setHistory(prev => [...prev.slice(-20), snap]);
  }, []);

  const [canvasReady, setCanvasReady] = useState(false);
  const canvasCallbackRef = useCallback((node: HTMLCanvasElement | null) => {
    canvasRef.current = node;
    if (node) setCanvasReady(true);
  }, []);

  useEffect(() => {
    if (!canvasReady || !canvasRef.current || imageLoaded) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const photoSrc = issue?.photo?.trim();
    if (!photoSrc) {
      canvas.width = 800;
      canvas.height = 600;
      ctx.fillStyle = "#1a1a2e";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      setImageLoaded(true);
      setHistory([]);
      saveSnapshot();
      return;
    }

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      bgImageRef.current = img;
      setImageLoaded(true);
      setHistory([]);
      saveSnapshot();
    };
    img.onerror = () => {
      canvas.width = 800;
      canvas.height = 600;
      ctx.fillStyle = "#1a1a2e";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      setImageLoaded(true);
      setHistory([]);
      saveSnapshot();
    };
    img.src = photoSrc;
  }, [canvasReady, issue?.photo, saveSnapshot, imageLoaded]);

  const getPos = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if ("touches" in e) {
      const touch = e.touches[0];
      return { x: (touch.clientX - rect.left) * scaleX, y: (touch.clientY - rect.top) * scaleY };
    }
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  };

  const restoreSnapshot = useCallback(() => {
    if (history.length === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.putImageData(history[history.length - 1], 0, 0);
  }, [history]);

  const handleDown = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if ("touches" in e) e.preventDefault();
    const pos = getPos(e);

    if (tool === "text") {
      setTextPos(pos);
      return;
    }

    setIsDrawing(true);
    setStartPos(pos);
    saveSnapshot();

    if (tool === "pen") {
      const ctx = canvasRef.current?.getContext("2d");
      if (!ctx) return;
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
      ctx.strokeStyle = color;
      ctx.lineWidth = brushSize;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
    }
  };

  const handleMove = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if ("touches" in e) e.preventDefault();
    if (!isDrawing || !startPos) return;
    const pos = getPos(e);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (tool === "pen") {
      ctx.strokeStyle = color;
      ctx.lineWidth = brushSize;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
      return;
    }

    restoreSnapshot();
    ctx.strokeStyle = color;
    ctx.lineWidth = brushSize;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (tool === "circle") {
      const rx = Math.abs(pos.x - startPos.x) / 2;
      const ry = Math.abs(pos.y - startPos.y) / 2;
      const cx = (pos.x + startPos.x) / 2;
      const cy = (pos.y + startPos.y) / 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (tool === "rectangle") {
      ctx.beginPath();
      ctx.strokeRect(startPos.x, startPos.y, pos.x - startPos.x, pos.y - startPos.y);
    } else if (tool === "arrow") {
      const headLen = Math.max(15, brushSize * 4);
      const angle = Math.atan2(pos.y - startPos.y, pos.x - startPos.x);
      ctx.beginPath();
      ctx.moveTo(startPos.x, startPos.y);
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
      ctx.lineTo(pos.x - headLen * Math.cos(angle - Math.PI / 6), pos.y - headLen * Math.sin(angle - Math.PI / 6));
      ctx.moveTo(pos.x, pos.y);
      ctx.lineTo(pos.x - headLen * Math.cos(angle + Math.PI / 6), pos.y - headLen * Math.sin(angle + Math.PI / 6));
      ctx.stroke();
    } else if (tool === "line") {
      ctx.beginPath();
      ctx.moveTo(startPos.x, startPos.y);
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
    }
  };

  const handleUp = () => {
    if (isDrawing) {
      setIsDrawing(false);
      setStartPos(null);
      saveSnapshot();
    }
  };

  const handleTextSubmit = () => {
    if (!textPos || !textInput.trim()) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    saveSnapshot();
    ctx.font = `bold ${Math.max(16, brushSize * 5)}px Inter, sans-serif`;
    ctx.fillStyle = color;
    ctx.fillText(textInput, textPos.x, textPos.y);
    setTextInput("");
    setTextPos(null);
    setTimeout(saveSnapshot, 10);
  };

  const handleUndo = () => {
    if (history.length <= 1) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const newHistory = [...history];
    newHistory.pop();
    const prev = newHistory[newHistory.length - 1];
    ctx.putImageData(prev, 0, 0);
    setHistory(newHistory);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas || !bgImageRef.current) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bgImageRef.current, 0, 0);
    saveSnapshot();
  };

  const mutation = useMutation({
    mutationFn: async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dataUrl = canvas.toDataURL("image/png");
      await apiRequest("POST", `/api/issues/${issueId}/scribble`, { scribble_data: dataUrl });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/issues", issueId] });
      queryClient.invalidateQueries({ queryKey: ["/api/issues", issueId, "log"] });
      toast({ title: "Annotation saved" });
      onOpenChange(false);
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const colors = ["#f97316", "#ef4444", "#22c55e", "#3b82f6", "#eab308", "#ffffff", "#000000"];
  const sizes = [2, 4, 6, 8, 12];
  const tools: { id: DrawTool; icon: typeof Pencil; label: string }[] = [
    { id: "pen", icon: Paintbrush, label: "Freehand" },
    { id: "circle", icon: Circle, label: "Circle" },
    { id: "rectangle", icon: Square, label: "Rectangle" },
    { id: "arrow", icon: ArrowRight, label: "Arrow" },
    { id: "line", icon: Minus, label: "Line" },
    { id: "text", icon: Type, label: "Text" },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Paint / Annotate Photo</DialogTitle>
          <DialogDescription>Use drawing tools to mark the issue on the photo</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex items-center gap-1 flex-wrap" data-testid="paint-toolbar">
            {tools.map((t) => (
              <Button
                key={t.id}
                size="icon"
                variant={tool === t.id ? "default" : "ghost"}
                className={tool === t.id ? "toggle-elevate toggle-elevated" : ""}
                onClick={() => { setTool(t.id); setTextPos(null); }}
                title={t.label}
                data-testid={`tool-${t.id}`}
              >
                <t.icon className="w-4 h-4" />
              </Button>
            ))}
            <div className="w-px h-6 bg-border mx-1" />
            <Button size="icon" variant="ghost" onClick={handleUndo} title="Undo" disabled={history.length <= 1} data-testid="button-undo">
              <Undo2 className="w-4 h-4" />
            </Button>
            <Button size="icon" variant="ghost" onClick={handleClear} title="Clear All" data-testid="button-clear-paint">
              <Eraser className="w-4 h-4" />
            </Button>
            <div className="w-px h-6 bg-border mx-1" />
            <div className="flex items-center gap-1">
              {colors.map((c) => (
                <button
                  key={c}
                  className={`w-6 h-6 rounded-full border-2 transition-transform ${color === c ? "border-foreground scale-110" : "border-transparent"}`}
                  style={{ backgroundColor: c }}
                  onClick={() => setColor(c)}
                  title={c}
                  data-testid={`color-${c.replace("#", "")}`}
                />
              ))}
            </div>
            <div className="w-px h-6 bg-border mx-1" />
            <div className="flex items-center gap-1">
              {sizes.map((s) => (
                <Button
                  key={s}
                  size="icon"
                  variant={brushSize === s ? "default" : "ghost"}
                  className={`${brushSize === s ? "toggle-elevate toggle-elevated" : ""}`}
                  onClick={() => setBrushSize(s)}
                  title={`Size ${s}`}
                  data-testid={`brush-size-${s}`}
                >
                  <div className="rounded-full bg-current" style={{ width: Math.max(4, s), height: Math.max(4, s) }} />
                </Button>
              ))}
            </div>
          </div>

          {textPos && tool === "text" && (
            <div className="flex items-center gap-2">
              <Input
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Type text to add..."
                className="flex-1"
                autoFocus
                onKeyDown={(e) => { if (e.key === "Enter") handleTextSubmit(); }}
                data-testid="input-annotation-text"
              />
              <Button size="sm" onClick={handleTextSubmit} data-testid="button-add-text">Add Text</Button>
            </div>
          )}

          <canvas
            ref={canvasCallbackRef}
            className="w-full border border-border rounded-md touch-none"
            style={{ maxHeight: "450px", objectFit: "contain", cursor: tool === "text" ? "text" : "crosshair" }}
            onMouseDown={handleDown}
            onMouseMove={handleMove}
            onMouseUp={handleUp}
            onMouseLeave={handleUp}
            onTouchStart={handleDown}
            onTouchMove={handleMove}
            onTouchEnd={handleUp}
            data-testid="canvas-annotate"
          />
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending || (!imageLoaded && history.length === 0)} data-testid="button-save-annotation">
            {mutation.isPending ? "Saving..." : "Save Annotation"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PurchasingPanel({ pendingPRs }: { pendingPRs: PurchaseRequest[] }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [approveId, setApproveId] = useState<number | null>(null);
  const [rejectId, setRejectId] = useState<number | null>(null);
  const [timeframe, setTimeframe] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");

  const approveMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/purchase-requests/${approveId}/approve`, { timeframe });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/purchase-requests/pending"] });
      queryClient.invalidateQueries({ queryKey: ["/api/issues"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      toast({ title: "Purchase request approved" });
      setApproveId(null);
      setTimeframe("");
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const rejectMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/purchase-requests/${rejectId}/reject`, { rejection_reason: rejectionReason });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/purchase-requests/pending"] });
      queryClient.invalidateQueries({ queryKey: ["/api/issues"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      toast({ title: "Purchase request rejected" });
      setRejectId(null);
      setRejectionReason("");
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold font-display" data-testid="text-purchasing-heading">Pending Purchase Requests</h2>
      {pendingPRs.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            <ShoppingCart className="w-10 h-10 mx-auto mb-2 text-muted-foreground/50" />
            <p>No pending purchase requests</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {pendingPRs.map((pr) => (
            <Card key={pr.id} data-testid={`card-pr-${pr.id}`}>
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <p className="font-medium text-foreground">Issue #{pr.issueId}</p>
                    <p className="text-sm text-muted-foreground">Requested by: {pr.requestedBy}</p>
                    <p className="text-sm mt-1">{pr.reason}</p>
                    <p className="text-xs text-muted-foreground mt-1">{pr.createdAt ? format(new Date(pr.createdAt), "MMM d, yyyy HH:mm") : ""}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" onClick={() => setApproveId(pr.id)} data-testid={`button-approve-pr-${pr.id}`}>
                      <CheckCircle2 className="w-4 h-4 mr-1" />Approve
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => setRejectId(pr.id)} data-testid={`button-reject-pr-${pr.id}`}>
                      <X className="w-4 h-4 mr-1" />Reject
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={approveId !== null} onOpenChange={() => setApproveId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve Purchase</DialogTitle>
            <DialogDescription>Provide the expected delivery timeframe</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Delivery Timeframe</Label>
              <Input value={timeframe} onChange={(e) => setTimeframe(e.target.value)} placeholder="e.g. 3-5 business days" data-testid="input-timeframe" />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => approveMutation.mutate()} disabled={approveMutation.isPending} data-testid="button-confirm-approve">
              {approveMutation.isPending ? "Approving..." : "Approve"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rejectId !== null} onOpenChange={() => setRejectId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Purchase</DialogTitle>
            <DialogDescription>Provide a reason for rejection</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Reason</Label>
              <Textarea value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} data-testid="input-rejection-reason" className="resize-none" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="destructive" onClick={() => rejectMutation.mutate()} disabled={rejectMutation.isPending || !rejectionReason} data-testid="button-confirm-reject">
              {rejectMutation.isPending ? "Rejecting..." : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ReportsPanel() {
  const { data: deptStats, isLoading } = useQuery<DeptStat[]>({
    queryKey: ["/api/reports/dept-completion"],
  });
  const { toast } = useToast();

  async function exportToExcel() {
    try {
      const res = await fetch("/api/reports/dept-completion/export", { credentials: "include" });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "dept-completion-report.csv";
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: "Report downloaded" });
    } catch {
      toast({ title: "Export failed", variant: "destructive" });
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h2 className="text-xl font-bold font-display" data-testid="text-reports-heading">Department Completion Report</h2>
        <Button onClick={exportToExcel} data-testid="button-export-report">
          <Download className="w-4 h-4 mr-1" />Export CSV
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-16 rounded-md" />)}
        </div>
      ) : !deptStats || deptStats.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            <FileSpreadsheet className="w-10 h-10 mx-auto mb-2 text-muted-foreground/50" />
            <p>No department data available yet</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {deptStats.map((ds) => (
            <Card key={ds.dept} data-testid={`card-dept-stat-${ds.dept}`}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-4 flex-wrap mb-2">
                  <h3 className="font-semibold text-foreground">{deptLabel(ds.dept)}</h3>
                  <span className="text-lg font-bold text-primary">{ds.percentage}%</span>
                </div>
                <div className="w-full bg-muted rounded-md h-2 overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-md transition-all"
                    style={{ width: `${ds.percentage}%` }}
                  />
                </div>
                <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground flex-wrap">
                  <span>Total: {ds.total}</span>
                  <span>Resolved: {ds.resolved}</span>
                  <span>Pending: {ds.total - ds.resolved}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function WeeklyNotificationPanel() {
  const { toast } = useToast();
  const [sending, setSending] = useState(false);
  const [summary, setSummary] = useState<any>(null);

  async function sendWeeklyNotification() {
    setSending(true);
    try {
      const res = await fetch("/api/notifications/weekly", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSummary(data);
      toast({ title: "Weekly summary generated", description: data.message });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h2 className="text-xl font-bold font-display">Weekly Notifications</h2>
        <Button onClick={sendWeeklyNotification} disabled={sending} data-testid="button-send-weekly">
          <Mail className="w-4 h-4 mr-1" />
          {sending ? "Generating..." : "Generate Weekly Summary"}
        </Button>
      </div>

      <Card>
        <CardContent className="p-4">
          <p className="text-sm text-muted-foreground mb-2">
            Generate a summary of this week's issues to share with all department heads.
          </p>
          {summary && (
            <div className="space-y-3 mt-4">
              <p className="text-sm font-medium text-foreground">{summary.message}</p>
              {summary.recipients && summary.recipients.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">Recipients:</p>
                  <div className="flex gap-2 flex-wrap">
                    {summary.recipients.map((r: any, i: number) => (
                      <Badge key={i} variant="secondary" className="text-xs">{r.name} ({r.email || "no email"})</Badge>
                    ))}
                  </div>
                </div>
              )}
              {summary.summary && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">Department Breakdown:</p>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Department</TableHead>
                        <TableHead>Total</TableHead>
                        <TableHead>Open</TableHead>
                        <TableHead>Resolved</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {Object.entries(summary.summary).map(([dept, data]: [string, any]) => (
                        <TableRow key={dept}>
                          <TableCell className="font-medium">{deptLabel(dept)}</TableCell>
                          <TableCell>{data.total}</TableCell>
                          <TableCell>{data.open}</TableCell>
                          <TableCell>{data.resolved}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function AdminPanel({ users, onCreateUser, onResetPassword, onDeleteUser }: {
  users: AppUser[]; onCreateUser: () => void; onResetPassword: (id: string) => void; onDeleteUser: (id: string) => void;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
        <CardTitle className="flex items-center gap-2"><User className="w-5 h-5" />User Management</CardTitle>
        <Button size="sm" onClick={onCreateUser} data-testid="button-create-user">
          <UserPlus className="w-4 h-4 mr-1" />Add User
        </Button>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Username</TableHead>
                <TableHead>Full Name</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Dept</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id} data-testid={`row-user-${u.id}`}>
                  <TableCell className="font-medium">{u.username}</TableCell>
                  <TableCell>{u.fullName}</TableCell>
                  <TableCell><Badge variant="secondary" className="text-xs">{roleLabel(u.role)}</Badge></TableCell>
                  <TableCell>{u.dept ? deptLabel(u.dept) : "-"}</TableCell>
                  <TableCell>
                    <Badge variant={u.active ? "default" : "destructive"} className="text-xs">
                      {u.active ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" onClick={() => onResetPassword(u.id)} data-testid={`button-reset-pw-${u.id}`}>
                        <KeyRound className="w-4 h-4" />
                      </Button>
                      {u.role !== "super_admin" && (
                        <Button variant="ghost" size="icon" onClick={() => onDeleteUser(u.id)} data-testid={`button-delete-user-${u.id}`}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

function CreateUserDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("team_member");
  const [dept, setDept] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const mutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/users", { username, password, role, dept, fullName, email });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "User created" });
      onOpenChange(false);
      setUsername(""); setPassword(""); setRole("team_member"); setDept(""); setFullName(""); setEmail("");
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create User</DialogTitle>
          <DialogDescription className="sr-only">Fill in the user details</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Username</Label>
            <Input value={username} onChange={(e) => setUsername(e.target.value)} data-testid="input-new-username" />
          </div>
          <div className="space-y-2">
            <Label>Password</Label>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} data-testid="input-new-password" />
          </div>
          <div className="space-y-2">
            <Label>Full Name</Label>
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} data-testid="input-new-fullname" />
          </div>
          <div className="space-y-2">
            <Label>Email</Label>
            <Input value={email} onChange={(e) => setEmail(e.target.value)} data-testid="input-new-email" />
          </div>
          <div className="space-y-2">
            <Label>Role</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger data-testid="select-new-role"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="security_staff">Security Staff</SelectItem>
                <SelectItem value="security_head">Security Head</SelectItem>
                <SelectItem value="maintenance_head">Maintenance Head</SelectItem>
                <SelectItem value="team_member">Team Member</SelectItem>
                <SelectItem value="purchasing_head">Purchase Head</SelectItem>
                <SelectItem value="super_admin">Super Admin</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Department</Label>
            <Select value={dept} onValueChange={setDept}>
              <SelectTrigger data-testid="select-new-dept"><SelectValue placeholder="Select department" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="cctv">CCTV</SelectItem>
                <SelectItem value="civil">Civil</SelectItem>
                <SelectItem value="mep">MEP</SelectItem>
                <SelectItem value="it">IT</SelectItem>
                <SelectItem value="housekeeping">Housekeeping</SelectItem>
                <SelectItem value="st">ST</SelectItem>
                <SelectItem value="security">Security</SelectItem>
                <SelectItem value="purchasing">Purchasing</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending || !username || !password} data-testid="button-submit-create-user">
            {mutation.isPending ? "Creating..." : "Create User"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ResetPasswordDialog({ userId, open, onOpenChange }: { userId: string; open: boolean; onOpenChange: (v: boolean) => void }) {
  const [password, setPassword] = useState("");
  const { toast } = useToast();

  const mutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/users/${userId}/reset-password`, { password });
    },
    onSuccess: () => {
      toast({ title: "Password reset" });
      onOpenChange(false);
      setPassword("");
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  return (
    <Dialog open={open} onOpenChange={() => onOpenChange(false)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reset Password</DialogTitle>
          <DialogDescription className="sr-only">Enter a new password for the user</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>New Password</Label>
            <Input type="password" data-testid="input-reset-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending || !password} data-testid="button-confirm-reset-password">
            {mutation.isPending ? "Resetting..." : "Reset Password"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteUserDialog({ userId, open, onOpenChange }: { userId: string; open: boolean; onOpenChange: (v: boolean) => void }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const mutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/users/${userId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "User deleted" });
      onOpenChange(false);
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  return (
    <Dialog open={open} onOpenChange={() => onOpenChange(false)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete User</DialogTitle>
          <DialogDescription>Are you sure you want to delete this user? This action cannot be undone.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} data-testid="button-cancel-delete">Cancel</Button>
          <Button variant="destructive" onClick={() => mutation.mutate()} disabled={mutation.isPending} data-testid="button-confirm-delete-user">
            {mutation.isPending ? "Deleting..." : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DangerZone({ onClearIssues }: { onClearIssues: () => void }) {
  return (
    <Card className="border-destructive/30">
      <CardHeader>
        <CardTitle className="text-destructive flex items-center gap-2">
          <AlertTriangle className="w-5 h-5" />Danger Zone
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground mb-4">These actions are destructive and cannot be undone.</p>
        <Button variant="destructive" onClick={onClearIssues} data-testid="button-clear-issues">
          <Trash2 className="w-4 h-4 mr-1" />Clear All Issues
        </Button>
      </CardContent>
    </Card>
  );
}

function ClearIssuesDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const mutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/reset-db", { target: "issues" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/issues"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      toast({ title: "All issues cleared" });
      onOpenChange(false);
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Clear All Issues</DialogTitle>
          <DialogDescription>Are you sure you want to delete all issues? This action cannot be undone.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} data-testid="button-cancel-clear">Cancel</Button>
          <Button variant="destructive" onClick={() => mutation.mutate()} disabled={mutation.isPending} data-testid="button-confirm-clear-issues">
            {mutation.isPending ? "Clearing..." : "Clear All"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DashboardSkeleton() {
  return (
    <div className="min-h-screen bg-background">
      <div className="h-14 border-b bg-card w-full" />
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-md" />
          ))}
        </div>
        <Skeleton className="h-10 w-48 mb-4" />
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-md" />
          ))}
        </div>
      </div>
    </div>
  );
}
