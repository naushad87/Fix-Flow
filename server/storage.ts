import { db } from "./db";
import {
  users, issues, activityLog,
  type User, type Issue, type ActivityLog,
} from "@shared/schema";
import { eq, desc, and, or, sql } from "drizzle-orm";
import crypto from "crypto";

function hashPassword(pw: string): string {
  return crypto.createHash("sha256").update(pw).digest("hex");
}

export interface IStorage {
  authenticateUser(username: string, password: string): Promise<User | null>;
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUsers(): Promise<User[]>;
  createUser(data: { username: string; password: string; role: string; dept?: string; fullName?: string; email?: string }): Promise<User>;
  updateUser(id: string, data: { role: string; dept: string; fullName: string; email: string; active: boolean }): Promise<User>;
  deleteUser(id: string): Promise<void>;
  resetPassword(id: string, password: string): Promise<void>;

  getIssues(userRole: string, username: string, dept: string): Promise<Issue[]>;
  getIssue(id: number): Promise<Issue | undefined>;
  createIssue(data: Partial<Issue>): Promise<Issue>;
  updateIssue(id: number, data: Partial<Issue>): Promise<Issue>;

  logActivity(issueId: number, action: string, performedBy: string, details?: string): Promise<void>;
  getActivityLog(issueId: number): Promise<ActivityLog[]>;

  getStats(): Promise<{ statusCounts: { status: string; count: number }[]; priorityCounts: { priority: string; count: number }[]; total: number }>;
  getDepartments(): Promise<string[]>;
  getTeamMembers(dept?: string): Promise<{ username: string; fullName: string | null; dept: string | null }[]>;
  clearIssues(): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async authenticateUser(username: string, password: string): Promise<User | null> {
    const hash = hashPassword(password);
    const [user] = await db.select().from(users)
      .where(and(eq(users.username, username), eq(users.password, hash), eq(users.active, true)));
    return user || null;
  }

  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async getUsers(): Promise<User[]> {
    return db.select().from(users);
  }

  async createUser(data: { username: string; password: string; role: string; dept?: string; fullName?: string; email?: string }): Promise<User> {
    const [user] = await db.insert(users).values({
      username: data.username,
      password: hashPassword(data.password),
      role: data.role,
      dept: data.dept || "",
      fullName: data.fullName || "",
      email: data.email || "",
    }).returning();
    return user;
  }

  async updateUser(id: string, data: { role: string; dept: string; fullName: string; email: string; active: boolean }): Promise<User> {
    const [updated] = await db.update(users).set({
      role: data.role,
      dept: data.dept,
      fullName: data.fullName,
      email: data.email,
      active: data.active,
    }).where(eq(users.id, id)).returning();
    return updated;
  }

  async deleteUser(id: string): Promise<void> {
    await db.delete(users).where(and(eq(users.id, id)));
  }

  async resetPassword(id: string, password: string): Promise<void> {
    await db.update(users).set({ password: hashPassword(password) }).where(eq(users.id, id));
  }

  async getIssues(userRole: string, username: string, dept: string): Promise<Issue[]> {
    if (userRole === "security_staff") {
      return db.select().from(issues).where(eq(issues.submittedBy, username)).orderBy(desc(issues.createdAt));
    } else if (userRole === "team_member") {
      return db.select().from(issues)
        .where(or(eq(issues.dept, dept), eq(issues.assignedTo, username)))
        .orderBy(desc(issues.createdAt));
    }
    return db.select().from(issues).orderBy(desc(issues.createdAt));
  }

  async getIssue(id: number): Promise<Issue | undefined> {
    const [issue] = await db.select().from(issues).where(eq(issues.id, id));
    return issue;
  }

  async createIssue(data: Partial<Issue>): Promise<Issue> {
    const [issue] = await db.insert(issues).values({
      title: data.title!,
      description: data.description || "",
      location: data.location || "",
      priority: data.priority || "medium",
      status: "open",
      photo: data.photo || "",
      scribbleData: data.scribbleData || "",
      submittedBy: data.submittedBy!,
    }).returning();
    return issue;
  }

  async updateIssue(id: number, data: Partial<Issue>): Promise<Issue> {
    const [updated] = await db.update(issues).set({
      ...data,
      updatedAt: new Date(),
    }).where(eq(issues.id, id)).returning();
    return updated;
  }

  async logActivity(issueId: number, action: string, performedBy: string, details: string = ""): Promise<void> {
    await db.insert(activityLog).values({ issueId, action, performedBy, details });
  }

  async getActivityLog(issueId: number): Promise<ActivityLog[]> {
    return db.select().from(activityLog)
      .where(eq(activityLog.issueId, issueId))
      .orderBy(desc(activityLog.createdAt));
  }

  async getStats() {
    const statusCounts = await db.select({
      status: issues.status,
      count: sql<number>`count(*)::int`,
    }).from(issues).groupBy(issues.status);

    const priorityCounts = await db.select({
      priority: issues.priority,
      count: sql<number>`count(*)::int`,
    }).from(issues).groupBy(issues.priority);

    const [totalRow] = await db.select({
      total: sql<number>`count(*)::int`,
    }).from(issues);

    return { statusCounts, priorityCounts, total: totalRow?.total || 0 };
  }

  async getDepartments(): Promise<string[]> {
    const rows = await db.selectDistinct({ dept: users.dept })
      .from(users)
      .where(and(sql`${users.dept} != ''`, eq(users.active, true)));
    return rows.map(r => r.dept!).filter(Boolean);
  }

  async getTeamMembers(dept?: string) {
    let query = db.select({
      username: users.username,
      fullName: users.fullName,
      dept: users.dept,
    }).from(users).where(and(eq(users.role, "team_member"), eq(users.active, true)));

    if (dept) {
      query = db.select({
        username: users.username,
        fullName: users.fullName,
        dept: users.dept,
      }).from(users).where(and(eq(users.role, "team_member"), eq(users.active, true), eq(users.dept, dept)));
    }

    return query;
  }

  async clearIssues(): Promise<void> {
    await db.delete(activityLog);
    await db.delete(issues);
  }
}

export const storage = new DatabaseStorage();

export async function seedDefaultUsers() {
  const existing = await db.select({ id: users.id }).from(users).limit(1);
  if (existing.length > 0) return;

  const defaultUsers = [
    { username: "admin", password: "admin", role: "super_admin", dept: "", fullName: "Super Admin", email: "admin@fixflow.com" },
    { username: "sec_head", password: "pass123", role: "security_head", dept: "security", fullName: "Security Head", email: "sechead@fixflow.com" },
    { username: "sec_staff1", password: "pass123", role: "security_staff", dept: "security", fullName: "Security Staff 1", email: "secstaff1@fixflow.com" },
    { username: "maint_head", password: "pass456", role: "maintenance_head", dept: "maintenance", fullName: "Maintenance Head", email: "mainthead@fixflow.com" },
    { username: "team_elec", password: "pass789", role: "team_member", dept: "electrical", fullName: "Electrical Team", email: "elec@fixflow.com" },
    { username: "team_plumb", password: "pass789", role: "team_member", dept: "plumbing", fullName: "Plumbing Team", email: "plumb@fixflow.com" },
    { username: "team_hvac", password: "pass789", role: "team_member", dept: "hvac", fullName: "HVAC Team", email: "hvac@fixflow.com" },
  ];

  for (const u of defaultUsers) {
    await storage.createUser(u);
  }
  console.log("Default users seeded successfully");
}
