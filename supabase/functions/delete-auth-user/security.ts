export function deletionBlock(callerId: string, targets: string[], adminIds: string[]): string | null {
  if (targets.includes(callerId)) return "self_deletion_forbidden";
  const remaining = adminIds.filter((id) => !targets.includes(id));
  if (adminIds.length > 0 && remaining.length === 0) return "last_admin_deletion_forbidden";
  return null;
}