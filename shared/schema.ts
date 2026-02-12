export * from "./models/auth";
import { pgTable, text, serial, timestamp, boolean, varchar, pgEnum } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { users } from "./models/auth";

export const statusEnum = pgEnum("status", ["pending", "in_progress", "completed", "rejected"]);
export const priorityEnum = pgEnum("priority", ["low", "medium", "high", "urgent"]);

export const requests = pgTable("requests", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  status: statusEnum("status").default("pending").notNull(),
  priority: priorityEnum("priority").default("medium").notNull(),
  location: text("location").notNull(),
  images: text("images").array(),
  createdBy: varchar("created_by").references(() => users.id).notNull(),
  assignedTo: varchar("assigned_to").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const comments = pgTable("comments", {
  id: serial("id").primaryKey(),
  requestId: integer("request_id").references(() => requests.id).notNull(),
  userId: varchar("user_id").references(() => users.id).notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Relations
export const requestsRelations = relations(requests, ({ one, many }) => ({
  creator: one(users, {
    fields: [requests.createdBy],
    references: [users.id],
    relationName: "creator",
  }),
  assignee: one(users, {
    fields: [requests.assignedTo],
    references: [users.id],
    relationName: "assignee",
  }),
  comments: many(comments),
}));

export const commentsRelations = relations(comments, ({ one }) => ({
  request: one(requests, {
    fields: [comments.requestId],
    references: [requests.id],
  }),
  author: one(users, {
    fields: [comments.userId],
    references: [users.id],
  }),
}));

export const usersRelations = relations(users, ({ many }) => ({
  createdRequests: many(requests, { relationName: "creator" }),
  assignedRequests: many(requests, { relationName: "assignee" }),
  comments: many(comments),
}));

// Schemas
export const insertRequestSchema = createInsertSchema(requests).omit({ 
  id: true, 
  createdBy: true, 
  createdAt: true, 
  updatedAt: true 
});

export const insertCommentSchema = createInsertSchema(comments).omit({
  id: true,
  userId: true,
  createdAt: true
});

// Types
import { integer } from "drizzle-orm/pg-core";

export type Request = typeof requests.$inferSelect;
export type InsertRequest = z.infer<typeof insertRequestSchema>;
export type Comment = typeof comments.$inferSelect;
export type InsertComment = z.infer<typeof insertCommentSchema>;
