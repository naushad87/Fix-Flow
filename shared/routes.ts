import { z } from 'zod';
import { insertRequestSchema, insertCommentSchema, requests, comments, users } from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
  unauthorized: z.object({
    message: z.string(),
  }),
};

export const api = {
  requests: {
    list: {
      method: 'GET' as const,
      path: '/api/requests' as const,
      input: z.object({
        status: z.enum(["pending", "in_progress", "completed", "rejected"]).optional(),
        priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
        assignedTo: z.string().optional(),
      }).optional(),
      responses: {
        200: z.array(z.custom<typeof requests.$inferSelect & { 
          creator: typeof users.$inferSelect, 
          assignee: typeof users.$inferSelect | null 
        }>()),
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/requests/:id' as const,
      responses: {
        200: z.custom<typeof requests.$inferSelect & { 
          creator: typeof users.$inferSelect, 
          assignee: typeof users.$inferSelect | null,
          comments: (typeof comments.$inferSelect & { author: typeof users.$inferSelect })[]
        }>(),
        404: errorSchemas.notFound,
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/requests' as const,
      input: insertRequestSchema,
      responses: {
        201: z.custom<typeof requests.$inferSelect>(),
        400: errorSchemas.validation,
        401: errorSchemas.unauthorized,
      },
    },
    update: {
      method: 'PUT' as const,
      path: '/api/requests/:id' as const,
      input: insertRequestSchema.partial().extend({
        assignedTo: z.string().nullable().optional(), // Allow unassigning
      }),
      responses: {
        200: z.custom<typeof requests.$inferSelect>(),
        400: errorSchemas.validation,
        404: errorSchemas.notFound,
        401: errorSchemas.unauthorized,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/requests/:id' as const,
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
        401: errorSchemas.unauthorized,
      },
    },
  },
  comments: {
    create: {
      method: 'POST' as const,
      path: '/api/requests/:requestId/comments' as const,
      input: z.object({ content: z.string().min(1) }),
      responses: {
        201: z.custom<typeof comments.$inferSelect & { author: typeof users.$inferSelect }>(),
        400: errorSchemas.validation,
        401: errorSchemas.unauthorized,
      },
    },
  },
  users: {
    list: {
      method: 'GET' as const,
      path: '/api/users' as const,
      responses: {
        200: z.array(z.custom<typeof users.$inferSelect>()),
      },
    },
  }
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
