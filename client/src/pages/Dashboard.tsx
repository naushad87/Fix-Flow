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
  Trash2, KeyRound, AlertTriangle, Eye, Activity, X, Camera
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

function roleLabel(role: string) {
  const map: Record<string, string> = {
    super_admin: "Super Admin",
    security_head: "Security Head",
    security_staff: "Security Staff",
    maintenance_head: "Maintenance Head",
    team_member: "Team Member",
  };
  return map[role] || role;
}

function statusLabel(status: string) {
  return status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function Dashboard() {
  const { user, logout, isLoggingOut } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [selectedIssueId, setSelectedIssueId] = useState<number | null>(null);
  const [createIssueOpen, setCreateIssueOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [updateStatusOpen, setUpdateStatusOpen] = useState(false);
  const [notifyOpen, setNotifyOpen] = useState(false);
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

  const { data: users } = useQuery<AppUser[]>({
    queryKey: ["/api/users"],
    enabled: user?.role === "super_admin",
  });

  const canReport = user?.role === "security_staff" || user?.role === "super_admin";
  const isSuperAdmin = user?.role === "super_admin";

  const sc = stats?.statusCounts || {};
  const openCount = (sc.open || 0) + (sc.notified || 0);
  const inProgressCount = (sc.assigned || 0) + (sc.in_progress || 0) + (sc.verified || 0);
  const resolvedCount = (sc.resolved || 0) + (sc.closed || 0);

  if (statsLoading || issuesLoading) return <DashboardSkeleton />;

  return (
    <div className="min-h-screen bg-background">
      {/* Top Bar */}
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
        {/* Stats Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Issues" value={stats?.total || 0} icon={BarChart3} colorClass="text-blue-400 bg-blue-900/30" />
          <StatCard title="Open" value={openCount} icon={AlertCircle} colorClass="text-orange-400 bg-orange-900/30" />
          <StatCard title="In Progress" value={inProgressCount} icon={Clock} colorClass="text-cyan-400 bg-cyan-900/30" />
          <StatCard title="Resolved" value={resolvedCount} icon={CheckCircle2} colorClass="text-green-400 bg-green-900/30" />
        </div>

        {/* Tabs */}
        <Tabs defaultValue="issues">
          <TabsList data-testid="tabs-main">
            <TabsTrigger value="issues" data-testid="tab-issues">Issues</TabsTrigger>
            {isSuperAdmin && <TabsTrigger value="admin" data-testid="tab-admin">Admin</TabsTrigger>}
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
                              {issue.dept}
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

          {isSuperAdmin && (
            <TabsContent value="admin" className="mt-4 space-y-6">
              <AdminPanel
                users={users || []}
                onCreateUser={() => setCreateUserOpen(true)}
                onResetPassword={(id) => setResetPasswordOpen(id)}
                onDeleteUser={(id) => setDeleteUserOpen(id)}
              />
              <DangerZone onClearIssues={() => setClearIssuesOpen(true)} />
            </TabsContent>
          )}
        </Tabs>
      </main>

      {/* Dialogs */}
      {selectedIssueId && (
        <IssueDetailDialog
          issueId={selectedIssueId}
          onClose={() => setSelectedIssueId(null)}
          userRole={user?.role || ""}
          onNotify={() => setNotifyOpen(true)}
          onAssign={() => setAssignOpen(true)}
          onUpdateStatus={() => setUpdateStatusOpen(true)}
        />
      )}

      <CreateIssueDialog open={createIssueOpen} onOpenChange={setCreateIssueOpen} />

      {selectedIssueId && notifyOpen && (
        <NotifyDialog issueId={selectedIssueId} open={notifyOpen} onOpenChange={setNotifyOpen} />
      )}

      {selectedIssueId && assignOpen && (
        <AssignDialog issueId={selectedIssueId} open={assignOpen} onOpenChange={setAssignOpen} />
      )}

      {selectedIssueId && updateStatusOpen && (
        <UpdateStatusDialog issueId={selectedIssueId} open={updateStatusOpen} onOpenChange={setUpdateStatusOpen} userRole={user?.role || ""} />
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

/* ========== Stat Card ========== */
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

/* ========== Issue Detail Dialog ========== */
function IssueDetailDialog({
  issueId, onClose, userRole, onNotify, onAssign, onUpdateStatus,
}: {
  issueId: number; onClose: () => void; userRole: string;
  onNotify: () => void; onAssign: () => void; onUpdateStatus: () => void;
}) {
  const { data: issue, isLoading } = useQuery<Issue>({
    queryKey: ["/api/issues", issueId],
  });

  const { data: logs } = useQuery<LogEntry[]>({
    queryKey: ["/api/issues", issueId, "log"],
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
  const canAssign = (userRole === "maintenance_head" || userRole === "super_admin") && (issue.status === "open" || issue.status === "notified");
  const canUpdateStatus = (userRole === "team_member" || userRole === "super_admin") && (issue.status === "assigned" || issue.status === "in_progress");
  const canClose = userRole === "super_admin" && issue.status === "resolved";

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
            {issue.dept && <Badge variant="secondary" className="text-xs">{issue.dept}</Badge>}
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

          {/* Activity Log */}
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

          {/* Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-border">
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

/* ========== Create Issue Dialog ========== */
function CreateIssueDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [priority, setPriority] = useState("medium");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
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
  }, [open, clearCanvas]);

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
      setTitle(""); setDescription(""); setLocation(""); setPriority("medium"); setPhotoFile(null);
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
            <Label htmlFor="issue-title">Title</Label>
            <Input id="issue-title" data-testid="input-issue-title" value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Brief issue title" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="issue-desc">Description</Label>
            <Textarea id="issue-desc" data-testid="input-issue-description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the issue" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="issue-location">Location</Label>
            <Input id="issue-location" data-testid="input-issue-location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g., Building A, Floor 2" />
          </div>
          <div className="space-y-2">
            <Label>Priority</Label>
            <Select value={priority} onValueChange={setPriority}>
              <SelectTrigger data-testid="select-priority">
                <SelectValue />
              </SelectTrigger>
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
            <div className="flex items-center gap-2">
              <Input
                type="file"
                accept="image/*"
                data-testid="input-issue-photo"
                onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
              />
            </div>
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
              className="w-full rounded-md border border-border cursor-crosshair"
              onMouseDown={handleCanvasMouseDown}
              onMouseMove={handleCanvasMouseMove}
              onMouseUp={handleCanvasMouseUp}
              onMouseLeave={handleCanvasMouseUp}
              data-testid="canvas-scribble"
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={submitting} data-testid="button-submit-issue">
              {submitting ? "Submitting..." : "Submit Issue"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ========== Notify Dialog ========== */
function NotifyDialog({ issueId, open, onOpenChange }: { issueId: number; open: boolean; onOpenChange: (v: boolean) => void }) {
  const [message, setMessage] = useState("");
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
      toast({ title: "Notification sent" });
      onOpenChange(false);
      setMessage("");
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Notify Team</DialogTitle>
          <DialogDescription className="sr-only">Send a notification about this issue</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Message</Label>
            <Textarea data-testid="input-notify-message" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Enter notification message" />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending} data-testid="button-send-notify">
            <Send className="w-4 h-4 mr-1" />{mutation.isPending ? "Sending..." : "Send"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ========== Assign Dialog ========== */
function AssignDialog({ issueId, open, onOpenChange }: { issueId: number; open: boolean; onOpenChange: (v: boolean) => void }) {
  const [dept, setDept] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: departments } = useQuery<string[]>({
    queryKey: ["/api/departments"],
  });

  const { data: teamMembers } = useQuery<TeamMember[]>({
    queryKey: ["/api/team-members"],
    queryFn: async () => {
      if (!dept) return [];
      const res = await fetch(`/api/team-members?dept=${encodeURIComponent(dept)}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch team members");
      return res.json();
    },
    enabled: !!dept,
  });

  useEffect(() => {
    setAssignedTo("");
  }, [dept]);

  const mutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/issues/${issueId}/verify`, { dept, assigned_to: assignedTo });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/issues"] });
      queryClient.invalidateQueries({ queryKey: ["/api/issues", issueId] });
      queryClient.invalidateQueries({ queryKey: ["/api/issues", issueId, "log"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      toast({ title: "Issue assigned" });
      onOpenChange(false);
      setDept(""); setAssignedTo("");
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Assign Issue</DialogTitle>
          <DialogDescription className="sr-only">Select department and team member to assign</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Department</Label>
            <Select value={dept} onValueChange={setDept}>
              <SelectTrigger data-testid="select-dept">
                <SelectValue placeholder="Select department" />
              </SelectTrigger>
              <SelectContent>
                {(departments || []).map((d) => (
                  <SelectItem key={d} value={d}>{d}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {dept && (
            <div className="space-y-2">
              <Label>Assign To</Label>
              <Select value={assignedTo} onValueChange={setAssignedTo}>
                <SelectTrigger data-testid="select-assign-to">
                  <SelectValue placeholder="Select team member" />
                </SelectTrigger>
                <SelectContent>
                  {(teamMembers || []).map((m) => (
                    <SelectItem key={m.username} value={m.username}>{m.fullName || m.username}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending || !dept || !assignedTo} data-testid="button-confirm-assign">
            {mutation.isPending ? "Assigning..." : "Assign"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ========== Update Status Dialog ========== */
function UpdateStatusDialog({ issueId, open, onOpenChange, userRole }: { issueId: number; open: boolean; onOpenChange: (v: boolean) => void; userRole: string }) {
  const [status, setStatus] = useState("in_progress");
  const [notes, setNotes] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append("status", status);
      form.append("resolution_notes", notes);
      if (photoFile) form.append("resolved_photo", photoFile);

      const res = await fetch(`/api/issues/${issueId}/update-status`, {
        method: "POST",
        body: form,
        credentials: "include",
      });
      if (!res.ok) throw new Error(await res.text());

      queryClient.invalidateQueries({ queryKey: ["/api/issues"] });
      queryClient.invalidateQueries({ queryKey: ["/api/issues", issueId] });
      queryClient.invalidateQueries({ queryKey: ["/api/issues", issueId, "log"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      toast({ title: "Status updated" });
      onOpenChange(false);
      setStatus("in_progress"); setNotes(""); setPhotoFile(null);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Update Status</DialogTitle>
          <DialogDescription className="sr-only">Change the status of this issue</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger data-testid="select-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="resolved">Resolved</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Resolution Notes</Label>
            <Textarea data-testid="input-resolution-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes about the resolution" />
          </div>
          <div className="space-y-2">
            <Label>Resolution Photo</Label>
            <Input type="file" accept="image/*" data-testid="input-resolved-photo" onChange={(e) => setPhotoFile(e.target.files?.[0] || null)} />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={handleSubmit} disabled={submitting} data-testid="button-submit-status">
            {submitting ? "Updating..." : "Update"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ========== Admin Panel ========== */
function AdminPanel({
  users, onCreateUser, onResetPassword, onDeleteUser,
}: {
  users: AppUser[]; onCreateUser: () => void; onResetPassword: (id: string) => void; onDeleteUser: (id: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h2 className="text-xl font-bold font-display" data-testid="text-admin-heading">User Management</h2>
        <Button onClick={onCreateUser} data-testid="button-create-user">
          <UserPlus className="w-4 h-4 mr-1" />Create User
        </Button>
      </div>
      <Card>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Username</TableHead>
                <TableHead>Full Name</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id} data-testid={`row-user-${u.id}`}>
                  <TableCell className="font-medium" data-testid={`text-username-${u.id}`}>{u.username}</TableCell>
                  <TableCell>{u.fullName}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={`role-tag-${u.role} text-xs`} data-testid={`badge-role-${u.id}`}>
                      {roleLabel(u.role)}
                    </Badge>
                  </TableCell>
                  <TableCell>{u.dept || "-"}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={u.active ? "text-green-400 border-green-800" : "text-red-400 border-red-800"}>
                      {u.active ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => onResetPassword(u.id)} data-testid={`button-reset-password-${u.id}`}>
                        <KeyRound className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => onDeleteUser(u.id)} data-testid={`button-delete-user-${u.id}`}>
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {users.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-8">No users found</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}

/* ========== Create User Dialog ========== */
function CreateUserDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("team_member");
  const [dept, setDept] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: departments } = useQuery<string[]>({
    queryKey: ["/api/departments"],
  });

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
          <DialogDescription className="sr-only">Add a new user to the system</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Username</Label>
            <Input data-testid="input-new-username" value={username} onChange={(e) => setUsername(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label>Password</Label>
            <Input type="password" data-testid="input-new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label>Full Name</Label>
            <Input data-testid="input-new-fullname" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Email</Label>
            <Input type="email" data-testid="input-new-email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Role</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger data-testid="select-new-role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="security_staff">Security Staff</SelectItem>
                <SelectItem value="security_head">Security Head</SelectItem>
                <SelectItem value="maintenance_head">Maintenance Head</SelectItem>
                <SelectItem value="team_member">Team Member</SelectItem>
                <SelectItem value="super_admin">Super Admin</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Department</Label>
            <Select value={dept} onValueChange={setDept}>
              <SelectTrigger data-testid="select-new-dept">
                <SelectValue placeholder="Select department" />
              </SelectTrigger>
              <SelectContent>
                {(departments || []).map((d) => (
                  <SelectItem key={d} value={d}>{d}</SelectItem>
                ))}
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

/* ========== Reset Password Dialog ========== */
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

/* ========== Delete User Dialog ========== */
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

/* ========== Danger Zone ========== */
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

/* ========== Clear Issues Dialog ========== */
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

/* ========== Dashboard Skeleton ========== */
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
