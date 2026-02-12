import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { setupAuth, registerAuthRoutes } from "./replit_integrations/auth";
import { z } from "zod";
import { db } from "./db";
import { users } from "@shared/models/auth";
import { eq } from "drizzle-orm";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Setup Auth
  await setupAuth(app);
  registerAuthRoutes(app);

  // === API Routes ===

  // Middleware to check auth
  const requireAuth = (req: any, res: any, next: any) => {
    if (req.isAuthenticated()) return next();
    res.status(401).json({ message: "Unauthorized" });
  };

  const requireAdmin = async (req: any, res: any, next: any) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = await storage.getUser(req.user.claims.sub);
    if (!user?.isAdmin) return res.status(403).json({ message: "Forbidden" });
    next();
  };

  // Requests
  app.get(api.requests.list.path, requireAuth, async (req, res) => {
    const user = await storage.getUser(req.user!.claims.sub);
    const filters: any = {};
    
    // Parse query params
    if (req.query.status) filters.status = req.query.status;
    if (req.query.priority) filters.priority = req.query.priority;
    if (req.query.assignedTo) filters.assignedTo = req.query.assignedTo;

    // Standard users only see their own requests unless filtering by others?
    // Actually, usually standard users see *their own* requests.
    // Admins see all.
    if (!user?.isAdmin) {
      filters.createdBy = user!.id;
    }

    const requests = await storage.getRequests(filters);
    res.json(requests);
  });

  app.get(api.requests.get.path, requireAuth, async (req, res) => {
    const request = await storage.getRequest(Number(req.params.id));
    if (!request) return res.status(404).json({ message: "Not found" });
    
    // Check permission
    const user = await storage.getUser(req.user!.claims.sub);
    if (!user?.isAdmin && request.createdBy !== user!.id) {
       return res.status(403).json({ message: "Forbidden" });
    }

    res.json(request);
  });

  app.post(api.requests.create.path, requireAuth, async (req, res) => {
    try {
      const data = api.requests.create.input.parse(req.body);
      const request = await storage.createRequest({
        ...data,
        createdBy: req.user!.claims.sub
      });
      res.status(201).json(request);
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({ message: err.errors[0].message });
      } else {
        res.status(500).json({ message: "Internal Server Error" });
      }
    }
  });

  app.put(api.requests.update.path, requireAuth, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const updates = api.requests.update.input.parse(req.body);
      const existing = await storage.getRequest(id);
      
      if (!existing) return res.status(404).json({ message: "Not found" });

      const user = await storage.getUser(req.user!.claims.sub);
      
      // Permission check:
      // Admins can update everything.
      // Users can maybe update description if pending? Or cancel?
      // For now, let's say only Admins can update status/assignment.
      // Users can update details if it's their own and still pending.
      
      if (!user?.isAdmin) {
         if (existing.createdBy !== user!.id) return res.status(403).json({ message: "Forbidden" });
         if (existing.status !== 'pending') return res.status(400).json({ message: "Cannot edit processed request" });
         // Users cannot assign or change status (unless cancelling?)
         if (updates.assignedTo || updates.status) return res.status(403).json({ message: "Cannot change status/assignee" });
      }

      const updated = await storage.updateRequest(id, updates);
      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({ message: err.errors[0].message });
      } else {
        res.status(500).json({ message: "Internal Server Error" });
      }
    }
  });

  app.delete(api.requests.delete.path, requireAdmin, async (req, res) => {
     // Only admins can delete?
     const id = Number(req.params.id);
     await storage.deleteRequest(id);
     res.status(204).send();
  });

  // Comments
  app.post(api.comments.create.path, requireAuth, async (req, res) => {
    try {
      const requestId = Number(req.params.requestId);
      const { content } = api.comments.create.input.parse(req.body);
      
      // Verify request exists/access
      const request = await storage.getRequest(requestId);
      if (!request) return res.status(404).json({ message: "Not found" });
      
      const user = await storage.getUser(req.user!.claims.sub);
      if (!user?.isAdmin && request.createdBy !== user!.id) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const comment = await storage.createComment({
        requestId,
        content,
        userId: user!.id
      });
      res.status(201).json(comment);
    } catch (err) {
       res.status(400).json({ message: "Invalid input" });
    }
  });

  // Users
  app.get(api.users.list.path, requireAuth, async (req, res) => {
    const users = await storage.getUsers();
    res.json(users);
  });

  // Seed Data (if empty)
  // We need to wait for a user to exist to seed requests... 
  // But we can check if requests exist.
  // Actually, we can't create requests without users due to FK constraint.
  // So we skip seeding requests until a user logs in? 
  // Or we create a dummy system user?
  // Let's create a dummy admin if no users exist.
  
  /* 
  // Removing auto-seeding for now as it requires specific user IDs.
  // We will rely on the first user to be created via login.
  // However, we can make the first user an admin automatically?
  */

  return httpServer;
}
