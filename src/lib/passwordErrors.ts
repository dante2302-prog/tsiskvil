export function mapPasswordError(error: unknown): string {
  const e = error as { code?: string; message?: string } | null;
  const code = e?.code ?? "";
  const msg = (e?.message ?? "").toLowerCase();
  if (code === "weak_password" && (msg.includes("pwned") || msg.includes("leak") || msg.includes("known")))
    return "ეს პაროლი გაჟონილ პაროლებს შორისაა — აირჩიეთ სხვა";
  if (code === "weak_password" || msg.includes("weak")) return "პაროლი ძალიან სუსტია — გამოიყენეთ მეტი სიმბოლო და სხვადასხვა ტიპი";
  if (code === "same_password" || msg.includes("different from the old")) return "ახალი პაროლი უნდა განსხვავდებოდეს ძველისგან";
  if (msg.includes("expired") || msg.includes("session") || code === "session_not_found")
    return "ბმული ვადაგასულია — მოითხოვეთ აღდგენა თავიდან";
  return "პაროლის შეცვლა ვერ მოხერხდა";
}
