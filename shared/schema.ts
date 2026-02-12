export * from "./models/auth";
import { pgTable, text, serial, timestamp, varchar, integer } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { users } from "./models/auth";

export const issues = pgTable("issues", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").default(""),
  location: text("location").default(""),
  priority: varchar("priority").notNull().default("medium"),
  status: varchar("status").notNull().default("open"),
  photo: text("photo").default(""),
  scribbleData: text("scribble_data").default(""),
  dept: varchar("dept").default(""),
  submittedBy: varchar("submitted_by").notNull(),
  assignedTo: varchar("assigned_to").default(""),
  assignedBy: varchar("assigned_by").default(""),
  verifiedBy: varchar("verified_by").default(""),
  resolvedPhoto: text("resolved_photo").default(""),
  resolutionNotes: text("resolution_notes").default(""),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const activityLog = pgTable("activity_log", {
  id: serial("id").primaryKey(),
  issueId: integer("issue_id").references(() => issues.id),
  action: text("action").notNull(),
  performedBy: varchar("performed_by").notNull(),
  details: text("details").default(""),
  createdAt: timestamp("created_at").defaultNow(),
});

export const issuesRelations = relations(issues, ({ many }) => ({
  logs: many(activityLog),
}));

export const activityLogRelations = relations(activityLog, ({ one }) => ({
  issue: one(issues, {
    fields: [activityLog.issueId],
    references: [issues.id],
  }),
}));

export const insertIssueSchema = createInsertSchema(issues).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertActivityLogSchema = createInsertSchema(activityLog).omit({
  id: true,
  createdAt: true,
});

export type Issue = typeof issues.$inferSelect;
export type InsertIssue = z.infer<typeof insertIssueSchema>;
export type ActivityLog = typeof activityLog.$inferSelect;
export type InsertActivityLog = z.infer<typeof insertActivityLogSchema>;
