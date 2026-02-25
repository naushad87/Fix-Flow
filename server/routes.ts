import type { Express } from "express";
import { type Server } from "http";
import { storage } from "./storage";
import { loginSchema, createUserSchema, updateUserSchema } from "@shared/routes";
import { DEPARTMENTS } from "@shared/schema";
import { z } from "zod";
import multer from "multer";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { pool } from "./db";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

function fileToDataUrl(file: Express.Multer.File): string {
  const base64 = file.buffer.toString("base64");
  return `data:${file.mimetype};base64,${base64}`;
}

declare module "express-session" {
  interface SessionData {
    user: {
      id: string;
      username: string;
      role: string;
      dept: string;
      fullName: string;
    };
  }
}

function requireAuth(req: any, res: any, next: any) {
  if (!req.session.user) return res.status(401).json({ error: "Not authenticated" });
  next();
}

function requireRole(...roles: string[]) {
  return (req: any, res: any, next: any) => {
    if (!req.session.user) return res.status(401).json({ error: "Not authenticated" });
    if (!roles.includes(req.session.user.role)) return res.status(403).json({ error: "Access denied" });
    next();
  };
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  const PgSession = connectPgSimple(session);
  app.use(session({
    store: new PgSession({
      pool: pool as any,
      tableName: "sessions",
      createTableIfMissing: true,
    }),
    secret: process.env.SESSION_SECRET || "fixflow-secret-key",
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 24 * 60 * 60 * 1000 },
  }));

  app.use("/uploads", (_req, res) => {
    res.status(404).json({ error: "File storage moved to database" });
  });

  app.post("/api/login", async (req, res) => {
    try {
      const { username, password } = loginSchema.parse(req.body);
      const user = await storage.authenticateUser(username, password);
      if (!user) return res.status(401).json({ error: "Invalid credentials" });

      req.session.user = {
        id: user.id,
        username: user.username,
        role: user.role,
        dept: user.dept || "",
        fullName: user.fullName || "",
      };
      res.json({ success: true, user: req.session.user });
    } catch (e) {
      res.status(400).json({ error: "Invalid input" });
    }
  });

  app.post("/api/logout", (req, res) => {
    req.session.destroy(() => {
      res.json({ success: true });
    });
  });

  app.get("/api/me", (req, res) => {
    if (!req.session.user) return res.status(401).json({ error: "Not authenticated" });
    res.json(req.session.user);
  });

  app.get("/api/users", requireRole("super_admin"), async (req, res) => {
    const allUsers = await storage.getUsers();
    const safe = allUsers.map(u => ({
      id: u.id,
      username: u.username,
      role: u.role,
      dept: u.dept,
      fullName: u.fullName,
      email: u.email,
      active: u.active,
      createdAt: u.createdAt,
    }));
    res.json(safe);
  });

  app.post("/api/users", requireRole("super_admin"), async (req, res) => {
    try {
      const data = createUserSchema.parse(req.body);
      const user = await storage.createUser({
        username: data.username,
        password: data.password,
        role: data.role,
        dept: data.dept,
        fullName: data.fullName,
        email: data.email,
      });
      res.json({ success: true, id: user.id });
    } catch (e: any) {
      if (e?.code === "23505") return res.status(400).json({ error: "Username already exists" });
      if (e instanceof z.ZodError) return res.status(400).json({ error: e.errors[0].message });
      res.status(500).json({ error: "Database error" });
    }
  });

  app.put("/api/users/:id", requireRole("super_admin"), async (req, res) => {
    try {
      const data = updateUserSchema.parse(req.body);
      await storage.updateUser(req.params.id, data);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: "Database error" });
    }
  });

  app.delete("/api/users/:id", requireRole("super_admin"), async (req, res) => {
    const user = await storage.getUser(req.params.id);
    if (user?.role === "super_admin") return res.status(400).json({ error: "Cannot delete super admin" });
    await storage.deleteUser(req.params.id);
    res.json({ success: true });
  });

  app.post("/api/users/:id/reset-password", requireRole("super_admin"), async (req, res) => {
    const { password } = req.body;
    if (!password) return res.status(400).json({ error: "Password required" });
    await storage.resetPassword(req.params.id, password);
    res.json({ success: true });
  });

  app.get("/api/issues", requireAuth, async (req, res) => {
    const user = req.session.user!;
    const issuesList = await storage.getIssues(user.role, user.username, user.dept);
    res.json(issuesList);
  });

  app.get("/api/issues/:id", requireAuth, async (req, res) => {
    const issue = await storage.getIssue(Number(req.params.id));
    if (!issue) return res.status(404).json({ error: "Issue not found" });
    res.json(issue);
  });

  app.post("/api/issues", requireAuth, upload.single("photo"), async (req, res) => {
    const { title, description, location, priority, scribble_data } = req.body;
    if (!title) return res.status(400).json({ error: "Title is required" });

    const photo = req.file ? fileToDataUrl(req.file) : "";
    const user = req.session.user!;

    const issue = await storage.createIssue({
      title,
      description: description || "",
      location: location || "",
      priority: priority || "medium",
      photo,
      scribbleData: scribble_data || "",
      submittedBy: user.username,
    });

    await storage.logActivity(issue.id, "created", user.username, `Issue "${title}" created`);
    res.json({ success: true, id: issue.id });
  });

  app.post("/api/issues/:id/notify", requireRole("security_head", "super_admin"), async (req, res) => {
    const { message } = req.body;
    const user = req.session.user!;
    const id = Number(req.params.id);

    await storage.updateIssue(id, { status: "notified" });
    await storage.logActivity(id, "notified", user.username, message || "Team notified to check location");
    res.json({ success: true });
  });

  app.post("/api/issues/:id/verify", requireRole("maintenance_head", "security_head", "super_admin"), async (req, res) => {
    const { dept, assigned_to, title, description, location, priority } = req.body;
    const user = req.session.user!;
    const id = Number(req.params.id);

    const updates: any = {
      status: "assigned",
      dept,
      assignedTo: assigned_to || "",
      verifiedBy: user.username,
      assignedBy: user.username,
    };
    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (location !== undefined) updates.location = location;
    if (priority !== undefined) updates.priority = priority;

    await storage.updateIssue(id, updates);
    await storage.logActivity(id, "verified_assigned", user.username,
      `Assigned to ${dept} dept` + (assigned_to ? ` (${assigned_to})` : ""));
    res.json({ success: true });
  });

  app.post("/api/issues/:id/reassign", requireRole("security_head", "super_admin"), async (req, res) => {
    const { dept, assigned_to, title, description, location, priority } = req.body;
    const user = req.session.user!;
    const id = Number(req.params.id);

    const issue = await storage.getIssue(id);
    if (!issue) return res.status(404).json({ error: "Issue not found" });

    const updates: any = {
      dept,
      assignedTo: assigned_to || "",
      assignedBy: user.username,
    };
    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (location !== undefined) updates.location = location;
    if (priority !== undefined) updates.priority = priority;

    await storage.updateIssue(id, updates);
    await storage.logActivity(id, "reassigned", user.username,
      `Reassigned to ${dept} dept` + (assigned_to ? ` (${assigned_to})` : "") + ` from ${issue.dept || 'unassigned'}`);
    res.json({ success: true });
  });

  app.post("/api/issues/:id/scribble", requireAuth, upload.single("annotated_photo"), async (req, res) => {
    const { scribble_data } = req.body;
    const user = req.session.user!;
    const id = Number(req.params.id);

    const updates: any = {};
    if (scribble_data) updates.scribbleData = scribble_data;
    if (req.file) updates.photo = fileToDataUrl(req.file);

    await storage.updateIssue(id, updates);
    await storage.logActivity(id, "annotated", user.username, "Photo annotated with scribble");
    res.json({ success: true });
  });

  app.post("/api/issues/:id/update-status", requireAuth, upload.single("resolved_photo"), async (req, res) => {
    const { status, resolution_notes } = req.body;
    const resolvedPhoto = req.file ? fileToDataUrl(req.file) : undefined;
    const user = req.session.user!;
    const id = Number(req.params.id);

    const updates: any = { status };
    if (resolution_notes) updates.resolutionNotes = resolution_notes;
    if (resolvedPhoto) updates.resolvedPhoto = resolvedPhoto;

    await storage.updateIssue(id, updates);
    await storage.logActivity(id, "status_updated", user.username, `Status changed to ${status}`);
    res.json({ success: true });
  });

  app.post("/api/issues/:id/escalate-purchasing", requireAuth, async (req, res) => {
    const { reason } = req.body;
    const user = req.session.user!;
    const id = Number(req.params.id);

    const issue = await storage.getIssue(id);
    if (!issue) return res.status(404).json({ error: "Issue not found" });

    await storage.createPurchaseRequest({
      issueId: id,
      requestedBy: user.username,
      reason: reason || "",
    });

    await storage.updateIssue(id, { status: "escalated_purchasing" });
    await storage.logActivity(id, "escalated_purchasing", user.username,
      `Escalated to Purchasing: ${reason || "Item needs purchasing"}`);
    res.json({ success: true });
  });

  app.get("/api/purchase-requests", requireAuth, async (req, res) => {
    const issueId = req.query.issue_id ? Number(req.query.issue_id) : undefined;
    const prs = await storage.getPurchaseRequests(issueId);
    res.json(prs);
  });

  app.get("/api/purchase-requests/pending", requireRole("purchasing_head", "super_admin"), async (req, res) => {
    const prs = await storage.getPendingPurchaseRequests();
    res.json(prs);
  });

  app.post("/api/purchase-requests/:id/approve", requireRole("purchasing_head", "super_admin"), async (req, res) => {
    const { timeframe } = req.body;
    const user = req.session.user!;
    const id = Number(req.params.id);

    const pr = await storage.getPurchaseRequest(id);
    if (!pr) return res.status(404).json({ error: "Purchase request not found" });

    await storage.updatePurchaseRequest(id, {
      status: "approved",
      approvedBy: user.username,
      timeframe: timeframe || "",
    });

    if (pr.issueId) {
      await storage.updateIssue(pr.issueId, { status: "purchasing_approved" });
      await storage.logActivity(pr.issueId, "purchasing_approved", user.username,
        `Purchase approved. Delivery timeframe: ${timeframe || "Not specified"}`);
    }
    res.json({ success: true });
  });

  app.post("/api/purchase-requests/:id/reject", requireRole("purchasing_head", "super_admin"), async (req, res) => {
    const { rejection_reason } = req.body;
    const user = req.session.user!;
    const id = Number(req.params.id);

    const pr = await storage.getPurchaseRequest(id);
    if (!pr) return res.status(404).json({ error: "Purchase request not found" });

    await storage.updatePurchaseRequest(id, {
      status: "rejected",
      approvedBy: user.username,
      rejectionReason: rejection_reason || "",
    });

    if (pr.issueId) {
      await storage.updateIssue(pr.issueId, { status: "purchasing_rejected" });
      await storage.logActivity(pr.issueId, "purchasing_rejected", user.username,
        `Purchase rejected: ${rejection_reason || "No reason given"}`);
    }
    res.json({ success: true });
  });

  app.get("/api/issues/:id/log", requireAuth, async (req, res) => {
    const logs = await storage.getActivityLog(Number(req.params.id));
    res.json(logs);
  });

  app.get("/api/stats", requireAuth, async (req, res) => {
    const stats = await storage.getStats();
    res.json(stats);
  });

  app.get("/api/departments", requireAuth, async (req, res) => {
    const depts = await storage.getDepartments();
    res.json(depts);
  });

  app.get("/api/team-members", requireAuth, async (req, res) => {
    const dept = req.query.dept as string | undefined;
    const members = await storage.getTeamMembers(dept);
    res.json(members);
  });

  app.get("/api/reports/dept-completion", requireRole("super_admin"), async (req, res) => {
    const stats = await storage.getDeptCompletionStats();
    res.json(stats);
  });

  app.get("/api/reports/dept-completion/export", requireRole("super_admin"), async (req, res) => {
    const stats = await storage.getDeptCompletionStats();
    const allIssues = await storage.getIssues("super_admin", "", "");

    let csv = "Department,Total Issues,Resolved,Completion %,Open,In Progress,Escalated\n";
    for (const s of stats) {
      const deptIssues = allIssues.filter(i => i.dept === s.dept);
      const open = deptIssues.filter(i => ["open", "notified"].includes(i.status)).length;
      const inProgress = deptIssues.filter(i => ["assigned", "in_progress"].includes(i.status)).length;
      const escalated = deptIssues.filter(i => i.status.startsWith("escalated") || i.status.startsWith("purchasing")).length;
      csv += `${s.dept.toUpperCase()},${s.total},${s.resolved},${s.percentage}%,${open},${inProgress},${escalated}\n`;
    }

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=dept-completion-report.csv");
    res.send(csv);
  });

  app.post("/api/notifications/weekly", requireRole("security_head", "super_admin"), async (req, res) => {
    try {
      const weeklyIssues = await storage.getWeeklyIssues();
      const deptHeads = await storage.getDeptHeads();

      const summary: Record<string, { total: number; open: number; resolved: number }> = {};
      for (const issue of weeklyIssues) {
        const dept = issue.dept || "unassigned";
        if (!summary[dept]) summary[dept] = { total: 0, open: 0, resolved: 0 };
        summary[dept].total++;
        if (["open", "notified"].includes(issue.status)) summary[dept].open++;
        if (["resolved", "closed"].includes(issue.status)) summary[dept].resolved++;
      }

      res.json({
        success: true,
        message: `Weekly summary generated for ${weeklyIssues.length} issues across ${Object.keys(summary).length} departments`,
        summary,
        recipientCount: deptHeads.length,
        recipients: deptHeads.map(h => ({ name: h.fullName, email: h.email, dept: h.dept })),
      });
    } catch (e: any) {
      res.status(500).json({ error: "Failed to generate weekly notification" });
    }
  });

  app.post("/api/reset-db", requireRole("super_admin"), async (req, res) => {
    const { target } = req.body;
    if (target === "issues") {
      await storage.clearIssues();
      res.json({ success: true, message: "Issues cleared" });
    } else {
      res.status(400).json({ error: "Invalid target" });
    }
  });

  return httpServer;
}
