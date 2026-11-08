export function ticketOwner(user: { id: string; email?: string } | null | undefined) {
  if (!user?.id) throw new Error("Authentication required");
  return { created_by: user.id, created_by_email: user.email ?? null };
}