/**
 * SPEC §4: an admin cannot remove their own admin role or disable themselves.
 */
export function adminSelfChangeBlock(args: {
  actorId: string;
  targetId: string;
  nextRole?: "customer" | "admin";
  nextStatus?: "active" | "disabled";
}): string | null {
  if (args.actorId !== args.targetId) {
    return null;
  }
  if (args.nextRole === "customer") {
    return "You cannot remove your own admin role.";
  }
  if (args.nextStatus === "disabled") {
    return "You cannot disable your own account.";
  }
  return null;
}
