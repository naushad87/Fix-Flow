import { db } from "./db";
import {
  users, issues, activityLog, purchaseRequests,
  type User, type Issue, type ActivityLog, type PurchaseRequest,
} from "@shared/schema";
import { eq, desc, and, or, sql, gte } from "drizzle-orm";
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

  createPurchaseRequest(data: { issueId: number; requestedBy: string; reason: string }): Promise<PurchaseRequest>;
  getPurchaseRequests(issueId?: number): Promise<PurchaseRequest[]>;
  getPurchaseRequest(id: number): Promise<PurchaseRequest | undefined>;
  updatePurchaseRequest(id: number, data: Partial<PurchaseRequest>): Promise<PurchaseRequest>;
  getPendingPurchaseRequests(): Promise<PurchaseRequest[]>;

  getStats(): Promise<{ statusCounts: { status: string; count: number }[]; priorityCounts: { priority: string; count: number }[]; total: number }>;
  getDepartments(): Promise<string[]>;
  getTeamMembers(dept?: string): Promise<{ username: string; fullName: string | null; dept: string | null }[]>;
  getDeptHeads(): Promise<{ username: string; fullName: string | null; dept: string | null; email: string | null }[]>;
  getWeeklyIssues(): Promise<Issue[]>;
  getDeptCompletionStats(): Promise<{ dept: string; total: number; resolved: number; percentage: number }[]>;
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

  async createPurchaseRequest(data: { issueId: number; requestedBy: string; reason: string }): Promise<PurchaseRequest> {
    const [pr] = await db.insert(purchaseRequests).values({
      issueId: data.issueId,
      requestedBy: data.requestedBy,
      reason: data.reason,
      status: "pending",
    }).returning();
    return pr;
  }

  async getPurchaseRequests(issueId?: number): Promise<PurchaseRequest[]> {
    if (issueId) {
      return db.select().from(purchaseRequests).where(eq(purchaseRequests.issueId, issueId)).orderBy(desc(purchaseRequests.createdAt));
    }
    return db.select().from(purchaseRequests).orderBy(desc(purchaseRequests.createdAt));
  }

  async getPurchaseRequest(id: number): Promise<PurchaseRequest | undefined> {
    const [pr] = await db.select().from(purchaseRequests).where(eq(purchaseRequests.id, id));
    return pr;
  }

  async updatePurchaseRequest(id: number, data: Partial<PurchaseRequest>): Promise<PurchaseRequest> {
    const [updated] = await db.update(purchaseRequests).set({
      ...data,
      updatedAt: new Date(),
    }).where(eq(purchaseRequests.id, id)).returning();
    return updated;
  }

  async getPendingPurchaseRequests(): Promise<PurchaseRequest[]> {
    return db.select().from(purchaseRequests).where(eq(purchaseRequests.status, "pending")).orderBy(desc(purchaseRequests.createdAt));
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
    return ["cctv", "civil", "mep", "it", "housekeeping", "st", "security", "purchasing"];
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

  async getDeptHeads(): Promise<{ username: string; fullName: string | null; dept: string | null; email: string | null }[]> {
    return db.select({
      username: users.username,
      fullName: users.fullName,
      dept: users.dept,
      email: users.email,
    }).from(users).where(
      and(
        or(eq(users.role, "maintenance_head"), eq(users.role, "purchasing_head")),
        eq(users.active, true)
      )
    );
  }

  async getWeeklyIssues(): Promise<Issue[]> {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    return db.select().from(issues)
      .where(gte(issues.createdAt, weekAgo))
      .orderBy(desc(issues.createdAt));
  }

  async getDeptCompletionStats(): Promise<{ dept: string; total: number; resolved: number; percentage: number }[]> {
    const result = await db.select({
      dept: issues.dept,
      total: sql<number>`count(*)::int`,
      resolved: sql<number>`count(*) filter (where ${issues.status} in ('resolved', 'closed'))::int`,
    }).from(issues)
      .where(sql`${issues.dept} != '' AND ${issues.dept} IS NOT NULL`)
      .groupBy(issues.dept);

    return result.map(r => ({
      dept: r.dept || "",
      total: r.total,
      resolved: r.resolved,
      percentage: r.total > 0 ? Math.round((r.resolved / r.total) * 100) : 0,
    }));
  }

  async clearIssues(): Promise<void> {
    await db.delete(purchaseRequests);
    await db.delete(activityLog);
    await db.delete(issues);
  }
}

export const storage = new DatabaseStorage();

export async function seedDefaultUsers() {
  const defaultUsers = [
    { username: "admin", password: "admin", role: "super_admin", dept: "", fullName: "Super Admin", email: "admin@fixflow.com" },
    { username: "sec_head", password: "pass123", role: "security_head", dept: "security", fullName: "Security Head", email: "sechead@fixflow.com" },
    { username: "sec_staff1", password: "pass123", role: "security_staff", dept: "security", fullName: "Security Staff 1", email: "secstaff1@fixflow.com" },
    { username: "maint_head", password: "pass456", role: "maintenance_head", dept: "maintenance", fullName: "Maintenance Head", email: "mainthead@fixflow.com" },
    { username: "purchase_head", password: "pass456", role: "purchasing_head", dept: "purchasing", fullName: "Purchase Head", email: "purchasehead@fixflow.com" },
    { username: "team_cctv", password: "pass789", role: "team_member", dept: "cctv", fullName: "CCTV Team", email: "cctv@fixflow.com" },
    { username: "team_civil", password: "pass789", role: "team_member", dept: "civil", fullName: "Civil Team", email: "civil@fixflow.com" },
    { username: "team_mep", password: "pass789", role: "team_member", dept: "mep", fullName: "MEP Team", email: "mep@fixflow.com" },
    { username: "team_it", password: "pass789", role: "team_member", dept: "it", fullName: "IT Team", email: "it@fixflow.com" },
    { username: "team_hk", password: "pass789", role: "team_member", dept: "housekeeping", fullName: "Housekeeping Team", email: "hk@fixflow.com" },
    { username: "team_st", password: "pass789", role: "team_member", dept: "st", fullName: "ST Team", email: "st@fixflow.com" },
  ];

  let seeded = 0;
  for (const u of defaultUsers) {
    const existing = await storage.getUserByUsername(u.username);
    if (!existing) {
      await storage.createUser(u);
      seeded++;
    }
  }
  if (seeded > 0) console.log(`Seeded ${seeded} default users`);
}
