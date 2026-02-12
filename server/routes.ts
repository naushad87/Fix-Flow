import type { Express } from "express";
import { type Server } from "http";
import { storage } from "./storage";
import { loginSchema, createUserSchema, updateUserSchema } from "@shared/routes";
import { z } from "zod";
import multer from "multer";
import path from "path";
import fs from "fs";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { pool } from "./db";

const uploadsDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const multerStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => cb(null, Date.now() + "-" + file.originalname),
});
const upload = multer({ storage: multerStorage, limits: { fileSize: 10 * 1024 * 1024 } });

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

  app.use("/uploads", (req, res, next) => {
    const filePath = path.join(uploadsDir, path.basename(req.path));
    if (fs.existsSync(filePath)) {
      return res.sendFile(filePath);
    }
    res.status(404).json({ error: "File not found" });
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

    const photo = req.file ? "/uploads/" + req.file.filename : "";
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

  app.post("/api/issues/:id/verify", requireRole("maintenance_head", "super_admin"), async (req, res) => {
    const { dept, assigned_to } = req.body;
    const user = req.session.user!;
    const id = Number(req.params.id);

    await storage.updateIssue(id, {
      status: "assigned",
      dept,
      assignedTo: assigned_to || "",
      verifiedBy: user.username,
      assignedBy: user.username,
    });
    await storage.logActivity(id, "verified_assigned", user.username,
      `Assigned to ${dept} dept` + (assigned_to ? ` (${assigned_to})` : ""));
    res.json({ success: true });
  });

  app.post("/api/issues/:id/update-status", requireAuth, upload.single("resolved_photo"), async (req, res) => {
    const { status, resolution_notes } = req.body;
    const resolvedPhoto = req.file ? "/uploads/" + req.file.filename : undefined;
    const user = req.session.user!;
    const id = Number(req.params.id);

    const updates: any = { status };
    if (resolution_notes) updates.resolutionNotes = resolution_notes;
    if (resolvedPhoto) updates.resolvedPhoto = resolvedPhoto;

    await storage.updateIssue(id, updates);
    await storage.logActivity(id, "status_updated", user.username, `Status changed to ${status}`);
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
