import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { KeyRound, Copy } from "lucide-react";

const ENDPOINT = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/enterprise-sync/employees`;

async function sha256(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export default function EnterpriseApi() {
  const { language } = useLanguage();
  const t = (ka: string, en: string) => (language === "en" ? en : ka);
  const [keys, setKeys] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [write, setWrite] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null);

  const load = async () => {
    const [k, l] = await Promise.all([
      supabase.from("enterprise_api_keys").select("*").order("created_at", { ascending: false }),
      supabase.from("enterprise_sync_log").select("*").order("created_at", { ascending: false }).limit(50),
    ]);
    setKeys(k.data ?? []); setLogs(l.data ?? []);
  };
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!name.trim()) return;
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const raw = "tos_" + [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("enterprise_api_keys").insert({
      name: name.trim().slice(0, 100), key_prefix: raw.slice(0, 12), key_hash: await sha256(raw),
      scopes: write ? ["read", "write"] : ["read"], created_by: u.user?.id,
    });
    if (error) return toast.error(t("გასაღები ვერ შეიქმნა", "Could not create key"));
    setNewKey(raw); setName(""); setWrite(false); load();
  };

  const revoke = async (id: string) => {
    await supabase.from("enterprise_api_keys").update({ revoked_at: new Date().toISOString() }).eq("id", id);
    load();
  };

  const copy = (s: string) => { navigator.clipboard.writeText(s); toast.success(t("დაკოპირდა", "Copied")); };

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold">{t("Enterprise API და ინტეგრაციები", "Enterprise API & integrations")}</h1>
        <p className="text-muted-foreground">{t("თანამშრომლების სინქრონიზაცია SAP SuccessFactors-თან, Oracle HCM-თან, 1C-თან ან ნებისმიერ სისტემასთან.", "Sync employees with SAP SuccessFactors, Oracle HCM, 1C or any system.")}</p>
      </div>

      <Card>
        <CardHeader><CardTitle>{t("ახალი API გასაღები", "New API key")}</CardTitle>
          <CardDescription>{t("გასაღები მხოლოდ ერთხელ გამოჩნდება — შეინახეთ უსაფრთხოდ.", "The key is shown only once — store it safely.")}</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Input placeholder={t("სახელი, მაგ. SAP Production", "Name, e.g. SAP Production")} value={name} onChange={(e) => setName(e.target.value)} maxLength={100} />
            <label className="flex items-center gap-2 text-sm whitespace-nowrap"><Checkbox checked={write} onCheckedChange={(v) => setWrite(!!v)} />{t("ჩაწერის უფლება", "Write access")}</label>
            <Button onClick={create}><KeyRound className="mr-2 h-4 w-4" />{t("შექმნა", "Create")}</Button>
          </div>
          {newKey && (
            <div className="rounded-md border border-primary/40 bg-primary/5 p-3 text-sm">
              <div className="flex items-center gap-2"><code className="break-all flex-1">{newKey}</code>
                <Button size="sm" variant="outline" onClick={() => copy(newKey)}><Copy className="h-4 w-4" /></Button></div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{t("გასაღებები", "Keys")}</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {keys.length === 0 && <p className="text-sm text-muted-foreground">{t("ჯერ არ არის", "None yet")}</p>}
          {keys.map((k) => (
            <div key={k.id} className="flex flex-wrap items-center gap-2 border-b py-2 text-sm">
              <span className="font-medium">{k.name}</span><code className="text-muted-foreground">{k.key_prefix}…</code>
              {k.scopes.map((s: string) => <Badge key={s} variant="secondary">{s}</Badge>)}
              {k.revoked_at ? <Badge variant="destructive">{t("გაუქმებული", "Revoked")}</Badge> : null}
              <span className="ml-auto text-muted-foreground">{k.last_used_at ? new Date(k.last_used_at).toLocaleString() : t("არ გამოყენებულა", "Never used")}</span>
              {!k.revoked_at && <Button size="sm" variant="outline" onClick={() => revoke(k.id)}>{t("გაუქმება", "Revoke")}</Button>}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{t("დოკუმენტაცია", "Documentation")}</CardTitle>
          <CardDescription>{t("გადაეცით ეს თქვენს IT გუნდს. მგრძნობიარე ველები (ხელფასი, პირადი ნომერი, ბანკი) API-ით არ გადაიცემა.", "Share with your IT team. Sensitive fields (salary, personal ID, bank) are never exposed.")}</CardDescription></CardHeader>
        <CardContent>
          <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs">{`# ${t("წაკითხვა", "Read")}
curl -H "x-api-key: YOUR_KEY" "${ENDPOINT}?updated_since=2026-01-01"

# ${t("ჩაწერა / განახლება (employee_number-ით)", "Create / update (by employee_number)")}
curl -X POST -H "x-api-key: YOUR_KEY" -H "Content-Type: application/json" \\
  -d '{"employees":[{"employee_number":"E-1001","full_name":"Nino","last_name":"Beridze","position":"Analyst","department":"Finance","hire_date":"2026-03-01"}]}' \\
  "${ENDPOINT}"`}</pre>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>{t("სინქრონიზაციის ჟურნალი", "Sync log")}</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm">
          {logs.length === 0 && <p className="text-muted-foreground">{t("ჯერ არ არის მოთხოვნები", "No requests yet")}</p>}
          {logs.map((l) => (
            <div key={l.id} className="flex flex-wrap gap-3 border-b py-1">
              <span className="text-muted-foreground">{new Date(l.created_at).toLocaleString()}</span>
              <Badge variant={l.status_code < 300 ? "secondary" : "destructive"}>{l.status_code}</Badge>
              <span>{l.method} /{l.resource}</span><span>{l.records} {t("ჩანაწერი", "records")}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
