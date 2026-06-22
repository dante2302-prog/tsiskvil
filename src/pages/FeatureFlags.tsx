import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { ToggleLeft, ToggleRight, Search, Zap, CheckCircle2, XCircle, Layers } from "lucide-react";

interface FeatureDef {
  id: string;
  feature_key: string;
  name: string;
  name_ka: string;
  category: string;
}

interface CompanyFeature {
  feature_key: string;
  is_enabled: boolean;
}

const categoryLabels: Record<string, string> = {
  core: "ძირითადი",
  attendance: "დასწრება",
  leave: "შვებულებები",
  finance: "ფინანსები",
  recruitment: "რეკრუტმენტი",
  communication: "კომუნიკაცია",
  performance: "პერფორმანსი",
  development: "განვითარება",
  analytics: "ანალიტიკა",
  advanced: "მოწინავე",
};

export default function FeatureFlags() {
  const { user, userRole } = useAuth();
  const [features, setFeatures] = useState<FeatureDef[]>([]);
  const [companyId, setCompanyId] = useState<string>("");
  const [enabled, setEnabled] = useState<Record<string, boolean>>({});
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);

  const isAdmin = userRole === "admin";

  useEffect(() => {
    (async () => {
      const { data: company } = await supabase
        .from("companies")
        .select("id")
        .eq("is_active", true)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      if (!company) return;
      setCompanyId(company.id);

      const [fRes, cRes] = await Promise.all([
        supabase.from("feature_definitions").select("id, feature_key, name, name_ka, category").order("sort_order"),
        supabase.from("company_features").select("feature_key, is_enabled").eq("company_id", company.id),
      ]);
      if (fRes.data) setFeatures(fRes.data as FeatureDef[]);
      const map: Record<string, boolean> = {};
      (cRes.data as CompanyFeature[] | null)?.forEach((c) => { map[c.feature_key] = c.is_enabled; });
      setEnabled(map);
    })();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return features;
    return features.filter((f) =>
      f.feature_key.toLowerCase().includes(q) ||
      f.name.toLowerCase().includes(q) ||
      f.name_ka.toLowerCase().includes(q) ||
      (categoryLabels[f.category] || f.category).toLowerCase().includes(q)
    );
  }, [features, search]);

  const grouped = useMemo(() => {
    const g: Record<string, FeatureDef[]> = {};
    filtered.forEach((f) => {
      (g[f.category] ||= []).push(f);
    });
    return g;
  }, [filtered]);

  const stats = useMemo(() => {
    const total = features.length;
    const on = features.filter((f) => enabled[f.feature_key]).length;
    return { total, on, off: total - on };
  }, [features, enabled]);

  const applyChanges = async (keys: string[], value: boolean) => {
    if (!isAdmin) { toast.error("მხოლოდ ადმინისტრატორს შეუძლია"); return; }
    if (!companyId || keys.length === 0) return;
    setBusy(true);
    try {
      const rows = keys.map((k) => ({
        company_id: companyId,
        feature_key: k,
        is_enabled: value,
        enabled_by: user?.id,
      }));
      const { error } = await supabase
        .from("company_features")
        .upsert(rows, { onConflict: "company_id,feature_key" });
      if (error) throw error;
      setEnabled((prev) => {
        const next = { ...prev };
        keys.forEach((k) => { next[k] = value; });
        return next;
      });
      toast.success(value ? `ჩაირთო ${keys.length} ფუნქცია` : `გამოირთო ${keys.length} ფუნქცია`);
    } catch (e: any) {
      console.error(e);
      toast.error("შეცდომა შენახვისას");
    } finally {
      setBusy(false);
    }
  };

  const toggleOne = (key: string, value: boolean) => applyChanges([key], value);
  const toggleCategory = (cat: string, value: boolean) => {
    const keys = (grouped[cat] || []).map((f) => f.feature_key);
    applyChanges(keys, value);
  };
  const toggleAll = (value: boolean) => applyChanges(features.map((f) => f.feature_key), value);
  const applyBulk = (value: boolean) => {
    applyChanges(Array.from(selected), value);
    setSelected(new Set());
  };
  const toggleSelect = (key: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };

  if (!isAdmin) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground">
        წვდომა მხოლოდ ადმინისტრატორებისთვის
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <Zap className="h-8 w-8 text-primary" />
          ფუნქციების მართვა
        </h1>
        <p className="mt-2 text-muted-foreground">
          აპლიკაციის ფუნქციების სწრაფი ჩართვა და გამორთვა
        </p>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-6 flex items-center gap-3">
            <Layers className="h-8 w-8 text-muted-foreground" />
            <div>
              <p className="text-2xl font-bold">{stats.total}</p>
              <p className="text-sm text-muted-foreground">სულ ფუნქცია</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 flex items-center gap-3">
            <CheckCircle2 className="h-8 w-8 text-emerald-500" />
            <div>
              <p className="text-2xl font-bold text-emerald-600">{stats.on}</p>
              <p className="text-sm text-muted-foreground">ჩართული</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 flex items-center gap-3">
            <XCircle className="h-8 w-8 text-muted-foreground/60" />
            <div>
              <p className="text-2xl font-bold">{stats.off}</p>
              <p className="text-sm text-muted-foreground">გამორთული</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Controls */}
      <Card>
        <CardContent className="pt-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="ძიება — სახელი, key, კატეგორია..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selected.size > 0 && (
              <>
                <Badge variant="secondary">მონიშნული: {selected.size}</Badge>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => applyBulk(true)}>
                  <ToggleRight className="h-4 w-4 mr-1" /> ჩართე მონიშნული
                </Button>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => applyBulk(false)}>
                  <ToggleLeft className="h-4 w-4 mr-1" /> გამორთე მონიშნული
                </Button>
              </>
            )}
            <Button size="sm" disabled={busy} onClick={() => toggleAll(true)}>
              ყველაფერი ჩართე
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => toggleAll(false)}>
              ყველაფერი გამორთე
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Categories */}
      {Object.keys(grouped).length === 0 ? (
        <div className="flex h-32 items-center justify-center text-muted-foreground">
          ფუნქცია ვერ მოიძებნა
        </div>
      ) : (
        Object.entries(grouped).map(([cat, items]) => {
          const allOn = items.every((f) => enabled[f.feature_key]);
          const someOn = items.some((f) => enabled[f.feature_key]);
          return (
            <Card key={cat}>
              <CardHeader className="pb-3 flex flex-row items-center justify-between">
                <div className="flex items-center gap-3">
                  <CardTitle className="text-lg">{categoryLabels[cat] || cat}</CardTitle>
                  <Badge variant="outline" className="text-xs">
                    {items.filter((f) => enabled[f.feature_key]).length}/{items.length}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">
                    {allOn ? "ყველა ჩართული" : someOn ? "ნაწილობრივ" : "ყველა გამორთული"}
                  </span>
                  <Switch
                    checked={allOn}
                    disabled={busy}
                    onCheckedChange={(v) => toggleCategory(cat, v)}
                  />
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-1">
                  {items.map((f) => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between gap-3 py-2 px-2 rounded-md hover:bg-muted/40 border-b border-border/40 last:border-0"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <Checkbox
                          checked={selected.has(f.feature_key)}
                          onCheckedChange={() => toggleSelect(f.feature_key)}
                        />
                        <div className="min-w-0">
                          <p className="font-medium truncate">{f.name_ka}</p>
                          <p className="text-xs text-muted-foreground truncate">{f.feature_key}</p>
                        </div>
                      </div>
                      <Switch
                        checked={!!enabled[f.feature_key]}
                        disabled={busy}
                        onCheckedChange={(v) => toggleOne(f.feature_key, v)}
                      />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          );
        })
      )}
    </div>
  );
}
