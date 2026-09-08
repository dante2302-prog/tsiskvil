import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Save, CheckCircle, XCircle, Loader2, HardDrive } from "lucide-react";

const GoogleDriveSettings = () => {
  const [clientEmail, setClientEmail] = useState("");
  const [privateKey, setPrivateKey] = useState("");
  const [rootFolderId, setRootFolderId] = useState("");
  const [saJson, setSaJson] = useState("");
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  useEffect(() => { load(); }, []);

  const load = async () => {
    const { data } = await supabase
      .from("integration_settings")
      .select("settings")
      .eq("provider", "google_drive")
      .maybeSingle();
    const s = data?.settings as Record<string, any> | null;
    if (s?.client_email) {
      setConnected(true);
      setClientEmail(s.client_email);
      setRootFolderId(s.root_folder_id || "");
    }
  };

  const applyJson = () => {
    try {
      const parsed = JSON.parse(saJson);
      if (!parsed.client_email || !parsed.private_key) throw new Error("no fields");
      setClientEmail(parsed.client_email);
      setPrivateKey(parsed.private_key);
      toast.success("JSON წაკითხულია — შეამოწმეთ და შეინახეთ");
    } catch {
      toast.error("არასწორი JSON ფაილის შიგთავსი");
    }
  };

  const save = async () => {
    if (!clientEmail.trim() || !rootFolderId.trim()) {
      toast.error("შეავსეთ სერვის-ანგარიშის ელფოსტა და საქაღალდის ID");
      return;
    }
    setLoading(true);
    try {
      const { data: existing } = await supabase
        .from("integration_settings")
        .select("id, settings")
        .eq("provider", "google_drive")
        .maybeSingle();

      const prev = (existing?.settings as Record<string, any>) || {};
      const payload: Record<string, any> = {
        client_email: clientEmail.trim(),
        private_key: privateKey.trim() || prev.private_key,
        root_folder_id: rootFolderId.trim(),
      };
      if (!payload.private_key) {
        toast.error("შეიყვანეთ პრივატული გასაღები");
        setLoading(false);
        return;
      }

      if (existing) {
        const { error } = await supabase
          .from("integration_settings")
          .update({ settings: payload, is_active: true, updated_at: new Date().toISOString() })
          .eq("id", existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("integration_settings")
          .insert({ provider: "google_drive", settings: payload, is_active: true });
        if (error) throw error;
      }
      setConnected(true);
      setPrivateKey("");
      setSaJson("");
      toast.success("Google Drive შენახულია");
    } catch (e: any) {
      toast.error("შენახვა ვერ მოხერხდა");
    } finally {
      setLoading(false);
    }
  };

  const test = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("google-drive", {
        body: { action: "test" },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);
      setTestResult({ success: true, message: `დაკავშირებულია საქაღალდესთან: ${data?.folder?.name || rootFolderId}` });
    } catch (e: any) {
      setTestResult({ success: false, message: e.message || "კავშირი ვერ მოხერხდა" });
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <HardDrive className="h-5 w-5" />
          Google Drive
          {connected && <Badge variant="secondary">დაკავშირებულია</Badge>}
        </CardTitle>
        <CardDescription>
          კომპანიის Google Drive — გენერირებული დოკუმენტები და ხელშეკრულებები ავტომატურად შეინახება
          თანამშრომლის სახელის მიხედვით შექმნილ საქაღალდეებში.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-lg border p-4 text-sm text-muted-foreground space-y-1">
          <p className="font-medium text-foreground">როგორ მივიღოთ მონაცემები:</p>
          <p>1. Google Cloud Console → შექმენით Service Account და ჩამოტვირთეთ JSON გასაღები.</p>
          <p>2. ჩართეთ Google Drive API.</p>
          <p>3. Google Drive-ში შექმენით საქაღალდე და გაუზიარეთ სერვის-ანგარიშის ელფოსტას (Editor).</p>
          <p>4. საქაღალდის ID არის ბმულის ბოლო ნაწილი: /folders/<b>ID</b>.</p>
        </div>

        <div>
          <Label htmlFor="saJson">Service Account JSON (ჩასვით სრულად)</Label>
          <Textarea
            id="saJson"
            rows={4}
            value={saJson}
            onChange={(e) => setSaJson(e.target.value)}
            placeholder='{"client_email": "...", "private_key": "-----BEGIN PRIVATE KEY-----..."}'
          />
          <Button variant="outline" size="sm" className="mt-2" onClick={applyJson} disabled={!saJson.trim()}>
            JSON-ის წაკითხვა
          </Button>
        </div>

        <div>
          <Label htmlFor="clientEmail">სერვის-ანგარიშის ელფოსტა</Label>
          <Input
            id="clientEmail"
            value={clientEmail}
            onChange={(e) => setClientEmail(e.target.value)}
            placeholder="talentos@project.iam.gserviceaccount.com"
          />
        </div>

        <div>
          <Label htmlFor="privateKey">პრივატული გასაღები</Label>
          <Textarea
            id="privateKey"
            rows={3}
            value={privateKey}
            onChange={(e) => setPrivateKey(e.target.value)}
            placeholder={connected ? "შენახულია — შეავსეთ მხოლოდ შესაცვლელად" : "-----BEGIN PRIVATE KEY-----"}
          />
        </div>

        <div>
          <Label htmlFor="rootFolderId">ძირითადი საქაღალდის ID</Label>
          <Input
            id="rootFolderId"
            value={rootFolderId}
            onChange={(e) => setRootFolderId(e.target.value)}
            placeholder="1AbCdEf..."
          />
        </div>

        <div className="flex gap-2">
          <Button onClick={save} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            შენახვა
          </Button>
          <Button variant="outline" onClick={test} disabled={testing || !connected}>
            {testing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
            კავშირის შემოწმება
          </Button>
        </div>

        {testResult && (
          <div className={`flex items-center gap-2 text-sm ${testResult.success ? "text-green-600" : "text-destructive"}`}>
            {testResult.success ? <CheckCircle className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
            {testResult.message}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default GoogleDriveSettings;
