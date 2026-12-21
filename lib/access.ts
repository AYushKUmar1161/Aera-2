import type { Role } from "./types";

/** Parts of the dashboard. Each role may use some of them. Safe to use in the browser too. */
export type Area = "front" | "money" | "ops" | "owner";
export type User = { id: string; name: string; role: Role };

export const ACCESS: Record<Role, Area[]> = {
  owner: ["front", "money", "ops", "owner"],
  manager: ["front", "ops"],
  housekeeping: ["ops"],
};

export function can(user: Pick<User, "role"> | null | undefined, area: Area): boolean {
  return Boolean(user && ACCESS[user.role].includes(area));
}

/** Where a role lands after signing in, and when it opens a page it may not use. */
export function homeFor(role: Role): string {
  return role === "housekeeping" ? "/su/housekeeping" : "/su";
}

export const ROLE_LABEL: Record<Role, string> = { owner: "Owner", manager: "Manager", housekeeping: "Housekeeping" };
