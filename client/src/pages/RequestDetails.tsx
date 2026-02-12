import { useRoute } from "wouter";
import { useRequest, useUpdateRequest, useDeleteRequest, useCreateComment } from "@/hooks/use-requests";
import { useUsers } from "@/hooks/use-users";
import { useAuth } from "@/hooks/use-auth";
import { Navigation } from "@/components/Navigation";
import { StatusBadge } from "@/components/StatusBadge";
import { PriorityBadge } from "@/components/PriorityBadge";
import { RequestDialog } from "@/components/RequestDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { 
  ArrowLeft, 
  MapPin, 
  Calendar, 
  MoreVertical, 
  Edit, 
  Trash2, 
  Send, 
  UserPlus
} from "lucide-react";
import { format } from "date-fns";
import { useState } from "react";
import { Link, useLocation } from "wouter";

export default function RequestDetails() {
  const [match, params] = useRoute("/requests/:id");
  const [, setLocation] = useLocation();
  const id = parseInt(params?.id || "0");
  const { user } = useAuth();
  
  const { data: request, isLoading } = useRequest(id);
  const { data: users } = useUsers();
  const updateMutation = useUpdateRequest();
  const deleteMutation = useDeleteRequest();
  const commentMutation = useCreateComment();

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [comment, setComment] = useState("");

  if (isLoading) return <LoadingDetails />;
  if (!request) return <div className="p-8 text-center">Request not found</div>;

  const isAdmin = user?.isAdmin;
  const isCreator = user?.id === request.createdBy;

  const handleStatusChange = (status: string) => {
    updateMutation.mutate({ id, status: status as any });
  };

  const handleAssign = (userId: string) => {
    updateMutation.mutate({ id, assignedTo: userId });
  };

  const handleDelete = async () => {
    if (confirm("Are you sure you want to delete this request?")) {
      await deleteMutation.mutateAsync(id);
      setLocation("/dashboard");
    }
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    commentMutation.mutate({ requestId: id, content: comment });
    setComment("");
  };

  return (
    <div className="min-h-screen bg-muted/10">
      <Navigation />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link href="/dashboard" className="inline-flex items-center text-muted-foreground hover:text-foreground mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Dashboard
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="rounded-2xl shadow-sm border-border overflow-hidden">
              <CardHeader className="bg-card border-b p-6 sm:p-8">
                <div className="flex justify-between items-start">
                  <div className="space-y-4">
                    <div className="flex gap-3">
                      <PriorityBadge priority={request.priority} />
                      <StatusBadge status={request.status} />
                    </div>
                    <h1 className="text-3xl font-bold font-display text-foreground">{request.title}</h1>
                  </div>
                  {(isAdmin || isCreator) && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="rounded-full">
                          <MoreVertical className="w-5 h-5 text-muted-foreground" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setIsEditOpen(true)}>
                          <Edit className="w-4 h-4 mr-2" /> Edit Request
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={handleDelete} className="text-red-600 focus:text-red-600">
                          <Trash2 className="w-4 h-4 mr-2" /> Delete Request
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </CardHeader>
              
              <CardContent className="p-6 sm:p-8 space-y-8">
                {/* Meta Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                      <MapPin className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Location</p>
                      <p className="font-medium">{request.location}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-purple-50 text-purple-600 rounded-lg">
                      <Calendar className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Reported On</p>
                      <p className="font-medium">{format(new Date(request.createdAt), "MMMM d, yyyy 'at' h:mm a")}</p>
                    </div>
                  </div>
                </div>

                <Separator />

                <div>
                  <h3 className="text-lg font-semibold font-display mb-3">Description</h3>
                  <p className="text-muted-foreground leading-relaxed whitespace-pre-wrap">
                    {request.description}
                  </p>
                </div>

                {request.images && request.images.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold font-display mb-3">Attached Images</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                      {request.images.map((img, i) => (
                        <div key={i} className="aspect-video rounded-xl overflow-hidden border bg-muted">
                           {/* Using dynamic images as per instructions - though simple URL here */}
                           <img src={img} alt="Attachment" className="w-full h-full object-cover" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Comments Section */}
            <Card className="rounded-2xl shadow-sm border-border">
              <CardHeader className="p-6">
                <CardTitle className="font-display text-xl">Activity Timeline</CardTitle>
              </CardHeader>
              <CardContent className="p-6 pt-0 space-y-6">
                <div className="space-y-6">
                  {request.comments?.map((comment) => (
                    <div key={comment.id} className="flex gap-4">
                      <Avatar className="w-10 h-10 border border-border">
                        <AvatarImage src={comment.author.profileImageUrl || undefined} />
                        <AvatarFallback className="bg-muted text-muted-foreground font-medium">
                          {comment.author.firstName?.[0]}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <p className="font-medium text-sm">
                            {comment.author.firstName} {comment.author.lastName}
                          </p>
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(comment.createdAt), "MMM d, h:mm a")}
                          </span>
                        </div>
                        <div className="mt-1 text-muted-foreground bg-muted/30 p-3 rounded-tr-xl rounded-b-xl text-sm">
                          {comment.content}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleCommentSubmit} className="flex gap-4 mt-6 items-start">
                  <Avatar className="w-8 h-8">
                    <AvatarImage src={user?.profileImageUrl || undefined} />
                    <AvatarFallback>{user?.firstName?.[0]}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 gap-2 flex flex-col">
                    <Textarea 
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Write a comment..." 
                      className="min-h-[80px] rounded-xl resize-none"
                    />
                    <div className="flex justify-end">
                      <Button type="submit" size="sm" disabled={!comment.trim() || commentMutation.isPending}>
                        Post Comment <Send className="w-3 h-3 ml-2" />
                      </Button>
                    </div>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Admin Controls */}
            {isAdmin && (
              <Card className="rounded-2xl border-primary/20 bg-primary/5">
                <CardHeader>
                  <CardTitle className="text-primary text-lg">Admin Actions</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Status</label>
                    <div className="grid grid-cols-2 gap-2">
                      {["pending", "in_progress", "completed", "rejected"].map((s) => (
                        <Button
                          key={s}
                          size="sm"
                          variant={request.status === s ? "default" : "outline"}
                          className={`justify-start capitalize ${request.status === s ? "" : "bg-white"}`}
                          onClick={() => handleStatusChange(s)}
                        >
                          {s.replace("_", " ")}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2 pt-4 border-t border-primary/10">
                    <label className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Assigned To</label>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" className="w-full justify-between bg-white">
                          <span className="truncate">
                             {request.assignee 
                               ? `${request.assignee.firstName} ${request.assignee.lastName}`
                               : "Unassigned"}
                          </span>
                          <UserPlus className="w-4 h-4 ml-2 opacity-50" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent className="w-[280px]" align="start">
                        <DropdownMenuItem onClick={() => handleAssign("")}>
                          Unassigned
                        </DropdownMenuItem>
                        {users?.map((u) => (
                          <DropdownMenuItem key={u.id} onClick={() => handleAssign(u.id)}>
                            <Avatar className="w-6 h-6 mr-2">
                              <AvatarFallback className="text-[10px]">{u.firstName?.[0]}</AvatarFallback>
                            </Avatar>
                            {u.firstName} {u.lastName}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Requester Info */}
            <Card className="rounded-2xl">
              <CardHeader>
                <CardTitle className="text-lg">Requested By</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4">
                  <Avatar className="w-12 h-12 border-2 border-background shadow-sm">
                    <AvatarImage src={request.creator.profileImageUrl || undefined} />
                    <AvatarFallback className="bg-primary/10 text-primary text-lg">
                      {request.creator.firstName?.[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-semibold text-foreground">
                      {request.creator.firstName} {request.creator.lastName}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {request.creator.email}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Assigned Info (User View) */}
            {!isAdmin && request.assignee && (
              <Card className="rounded-2xl">
                <CardHeader>
                  <CardTitle className="text-lg">Assigned To</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-4">
                    <Avatar className="w-10 h-10">
                      <AvatarImage src={request.assignee.profileImageUrl || undefined} />
                      <AvatarFallback>{request.assignee.firstName?.[0]}</AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium">{request.assignee.firstName} {request.assignee.lastName}</p>
                      <p className="text-xs text-muted-foreground">Maintenance Staff</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>

      <RequestDialog 
        open={isEditOpen} 
        onOpenChange={setIsEditOpen} 
        initialData={request}
      />
    </div>
  );
}

function LoadingDetails() {
  return (
    <div className="min-h-screen bg-muted/10 p-8">
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="col-span-2 space-y-6">
          <div className="h-64 bg-slate-200 rounded-2xl animate-pulse" />
          <div className="h-40 bg-slate-200 rounded-2xl animate-pulse" />
        </div>
        <div className="h-64 bg-slate-200 rounded-2xl animate-pulse" />
      </div>
    </div>
  );
}
