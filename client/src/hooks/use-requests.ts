import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type InsertRequest, type InsertComment } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";

export function useRequests(filters?: { status?: string; priority?: string; assignedTo?: string }) {
  // Construct query key based on filters to ensure caching works correctly
  const queryKey = [api.requests.list.path, filters];
  
  return useQuery({
    queryKey,
    queryFn: async () => {
      // Manually construct query string since buildUrl is for path params
      const url = new URL(window.location.origin + api.requests.list.path);
      if (filters?.status && filters.status !== 'all') url.searchParams.append("status", filters.status);
      if (filters?.priority && filters.priority !== 'all') url.searchParams.append("priority", filters.priority);
      if (filters?.assignedTo && filters.assignedTo !== 'all') url.searchParams.append("assignedTo", filters.assignedTo);
      
      const res = await fetch(url.toString(), { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch requests");
      return api.requests.list.responses[200].parse(await res.json());
    },
  });
}

export function useRequest(id: number) {
  return useQuery({
    queryKey: [api.requests.get.path, id],
    queryFn: async () => {
      const url = buildUrl(api.requests.get.path, { id });
      const res = await fetch(url, { credentials: "include" });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch request details");
      return api.requests.get.responses[200].parse(await res.json());
    },
    enabled: !!id,
  });
}

export function useCreateRequest() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: InsertRequest) => {
      const res = await fetch(api.requests.create.path, {
        method: api.requests.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      
      if (!res.ok) {
        if (res.status === 400) {
          const error = api.requests.create.responses[400].parse(await res.json());
          throw new Error(error.message);
        }
        throw new Error("Failed to create request");
      }
      return api.requests.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.requests.list.path] });
      toast({
        title: "Request Created",
        description: "Your maintenance request has been submitted successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

export function useUpdateRequest() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: number } & Partial<InsertRequest>) => {
      const url = buildUrl(api.requests.update.path, { id });
      const res = await fetch(url, {
        method: api.requests.update.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
        credentials: "include",
      });

      if (!res.ok) throw new Error("Failed to update request");
      return api.requests.update.responses[200].parse(await res.json());
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [api.requests.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.requests.get.path, data.id] });
      toast({
        title: "Request Updated",
        description: "The request has been updated successfully.",
      });
    },
  });
}

export function useDeleteRequest() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: number) => {
      const url = buildUrl(api.requests.delete.path, { id });
      const res = await fetch(url, { 
        method: api.requests.delete.method,
        credentials: "include" 
      });
      if (!res.ok) throw new Error("Failed to delete request");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.requests.list.path] });
      toast({
        title: "Deleted",
        description: "Request has been removed.",
      });
    },
  });
}

export function useCreateComment() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ requestId, content }: { requestId: number; content: string }) => {
      const url = buildUrl(api.comments.create.path, { requestId });
      const res = await fetch(url, {
        method: api.comments.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
        credentials: "include",
      });

      if (!res.ok) throw new Error("Failed to add comment");
      return api.comments.create.responses[201].parse(await res.json());
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: [api.requests.get.path, variables.requestId] });
      toast({
        title: "Comment Added",
        description: "Your comment has been posted.",
      });
    },
  });
}
