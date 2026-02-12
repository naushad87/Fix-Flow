import { db } from "./db";
import { 
  requests, comments, users,
  type Request, type InsertRequest, type Comment, type InsertComment,
  type User
} from "@shared/schema";
import { eq, desc, and } from "drizzle-orm";

export interface IStorage {
  // Requests
  getRequests(filters?: { 
    status?: string, 
    priority?: string, 
    assignedTo?: string, 
    createdBy?: string 
  }): Promise<(Request & { creator: User, assignee: User | null })[]>;
  getRequest(id: number): Promise<(Request & { 
    creator: User, 
    assignee: User | null,
    comments: (Comment & { author: User })[]
  }) | undefined>;
  createRequest(request: InsertRequest): Promise<Request>;
  updateRequest(id: number, request: Partial<InsertRequest>): Promise<Request>;
  deleteRequest(id: number): Promise<void>;

  // Comments
  createComment(comment: InsertComment): Promise<Comment & { author: User }>;
  getComments(requestId: number): Promise<(Comment & { author: User })[]>;

  // Users
  getUsers(): Promise<User[]>;
  getUser(id: string): Promise<User | undefined>;
}

export class DatabaseStorage implements IStorage {
  async getRequests(filters?: { 
    status?: string, 
    priority?: string, 
    assignedTo?: string, 
    createdBy?: string 
  }) {
    const query = db.query.requests.findMany({
      with: {
        creator: true,
        assignee: true,
      },
      orderBy: desc(requests.createdAt),
      where: (fields, { eq, and }) => {
        const conditions = [];
        if (filters?.status) conditions.push(eq(fields.status, filters.status as any));
        if (filters?.priority) conditions.push(eq(fields.priority, filters.priority as any));
        if (filters?.assignedTo) conditions.push(eq(fields.assignedTo, filters.assignedTo));
        if (filters?.createdBy) conditions.push(eq(fields.createdBy, filters.createdBy));
        return and(...conditions);
      }
    });
    return query;
  }

  async getRequest(id: number) {
    const request = await db.query.requests.findFirst({
      where: eq(requests.id, id),
      with: {
        creator: true,
        assignee: true,
        comments: {
          with: {
            author: true
          },
          orderBy: desc(comments.createdAt)
        }
      }
    });
    return request;
  }

  async createRequest(request: InsertRequest) {
    const [newRequest] = await db.insert(requests).values(request).returning();
    return newRequest;
  }

  async updateRequest(id: number, updates: Partial<InsertRequest>) {
    const [updated] = await db
      .update(requests)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(requests.id, id))
      .returning();
    return updated;
  }

  async deleteRequest(id: number) {
    await db.delete(comments).where(eq(comments.requestId, id));
    await db.delete(requests).where(eq(requests.id, id));
  }

  async createComment(comment: InsertComment) {
    const [newComment] = await db.insert(comments).values(comment).returning();
    // Return with author for immediate UI update
    const author = await this.getUser(newComment.userId);
    return { ...newComment, author: author! };
  }

  async getComments(requestId: number) {
    return db.query.comments.findMany({
      where: eq(comments.requestId, requestId),
      with: {
        author: true
      },
      orderBy: desc(comments.createdAt)
    });
  }

  async getUsers() {
    return db.select().from(users);
  }

  async getUser(id: string) {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }
}

export const storage = new DatabaseStorage();
