import { z } from "zod";

const text = (max: number) => z.string().trim().min(1).max(max);

export const roleSchema = z.enum(["suami", "istri"]);
export type Role = z.infer<typeof roleSchema>;

export const createHouseholdInput = z.object({
  name: text(60),
  role: roleSchema,
  displayName: text(40),
});

export const joinInput = z.object({
  code: z.string().trim().min(16).max(128),
  displayName: text(40),
});
