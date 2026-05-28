import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Smartphone, FileSignature, GraduationCap, ShieldCheck, ExternalLink, ShoppingBag } from "lucide-react";

type Stat = {
  key: string;
  title: string;
  desc: string;
  icon: any;
  color: string;
  link: string;
  linkLabel: string;
  total: number;
  active: number;
  recent: { label: string; sub?: string; status?: string; date?: string }[];
  amount?: number;
};

export default function PurchasedProducts() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<Stat[]>([]);

  useEffect(() => {
    (async () => {
      const [esim, signify, academy, benefits] = await Promise.all([
        supabase
          .from("esim_requests")
          .select("id, status, created_at, notes, esim_plans(name, price)")
          .order("created_at", { ascending: false })
          .limit(50),
        supabase
          .from("signify_signing_requests")
          .select("id, status, created_at, recipient_name, signed_at")
          .order("created_at", { ascending: false })
          .limit(50),
        supabase
          .from("smart_academy_enrollments")
          .select("id, status, created_at, course_title, course_price, full_name")
          .order("created_at", { ascending: false })
          .limit(50),
        supabase
          .from("employee_benefits")
          .select("id, status, created_at, benefit_name, monthly_cost, provider_name")
          .order("created_at", { ascending: false })
          .limit(50)
          .then((r) => (r.error ? { data: [], error: null } : r)),
      ]);

      const esimRows = (esim.data ?? []) as any[];
      const signifyRows = (signify.data ?? []) as any[];
      const academyRows = (academy.data ?? []) as any[];
      const benefitRows = (benefits.data ?? []) as any[];

      const fmtDate = (d?: string) =>
        d ? new Date(d).toLocaleDateString("ka-GE", { day: "2-digit", month: "short", year: "numeric" }) : "";

      setStats([
        {
          key: "esim",
          title: "Global Cell — eSIM",
          desc: "მივლინების eSIM პაკეტები",
          icon: Smartphone,
          color: "from-blue-500/20 to-cyan-500/20",
          link: "/business-trip-requests",
          linkLabel: "მივლინებები",
          total: esimRows.length,
          active: esimRows.filter((r) => r.status === "approved" || r.status === "active").length,
          amount: esimRows.reduce((s, r) => s + Number(r?.esim_plans?.price ?? 0), 0),
          recent: esimRows.slice(0, 5).map((r) => ({
            label: r?.esim_plans?.name ?? "eSIM პაკეტი",
            sub: r?.esim_plans?.price ? `${r.esim_plans.price} ₾` : undefined,
            status: r.status,
            date: fmtDate(r.created_at),
          })),
        },
        {
          key: "signify",
          title: "Signify — ელ. ხელმოწერა",
          desc: "გაგზავნილი დოკუმენტები ხელმოწერისთვის",
          icon: FileSignature,
          color: "from-violet-500/20 to-fuchsia-500/20",
          link: "/signify-integration",
          linkLabel: "Signify",
          total: signifyRows.length,
          active: signifyRows.filter((r) => r.status === "signed" || r.status === "completed").length,
          recent: signifyRows.slice(0, 5).map((r) => ({
            label: r.recipient_name ?? "მიმღები",
            sub: r.signed_at ? `ხელმოწერილია: ${fmtDate(r.signed_at)}` : undefined,
            status: r.status,
            date: fmtDate(r.created_at),
          })),
        },
        {
          key: "academy",
          title: "Smart Academy — კურსები",
          desc: "თანამშრომელთა ჩარიცხვები",
          icon: GraduationCap,
          color: "from-amber-500/20 to-orange-500/20",
          link: "/training",
          linkLabel: "სწავლება",
          total: academyRows.length,
          active: academyRows.filter((r) => r.status === "approved" || r.status === "completed").length,
          amount: academyRows.reduce((s, r) => s + Number(r.course_price ?? 0), 0),
          recent: academyRows.slice(0, 5).map((r) => ({
            label: r.course_title ?? "კურსი",
            sub: `${r.full_name ?? ""}${r.course_price ? ` • ${r.course_price} ₾` : ""}`,
            status: r.status,
            date: fmtDate(r.created_at),
          })),
        },
        {
          key: "insurance",
          title: "დაზღვევა / ბენეფიტები",
          desc: "აქტიური თანამშრომელთა ბენეფიტები",
          icon: ShieldCheck,
          color: "from-emerald-500/20 to-teal-500/20",
          link: "/benefits-admin",
          linkLabel: "ბენეფიტები",
          total: benefitRows.length,
          active: benefitRows.filter((r) => r.status === "active" || r.status === "approved").length,
          amount: benefitRows.reduce((s, r) => s + Number(r.monthly_cost ?? 0), 0),
          recent: benefitRows.slice(0, 5).map((r) => ({
            label: r.benefit_name ?? "ბენეფიტი",
            sub: `${r.provider_name ?? ""}${r.monthly_cost ? ` • ${r.monthly_cost} ₾/თვე` : ""}`,
            status: r.status,
            date: fmtDate(r.created_at),
          })),
        },
      ]);
      setLoading(false);
    })();
  }, []);

  const totalSpent = stats.reduce((s, x) => s + (x.amount ?? 0), 0);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <ShoppingBag className="h-7 w-7 text-primary" />
            შეძენილი პროდუქტები
          </h1>
          <p className="text-muted-foreground mt-1">
            ყველა ინტეგრირებული პროდუქტი და სერვისი, რომელიც აპიდან არის შესყიდული
          </p>
        </div>
        {!loading && totalSpent > 0 && (
          <Card className="px-4 py-3">
            <div className="text-xs text-muted-foreground">სავარაუდო ჯამური ღირებულება</div>
            <div className="text-2xl font-bold text-primary">{totalSpent.toLocaleString("ka-GE")} ₾</div>
          </Card>
        )}
      </div>

      {loading ? (
        <div className="grid md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-64" />
          ))}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {stats.map((s) => {
            const Icon = s.icon;
            return (
              <Card key={s.key} className={`bg-gradient-to-br ${s.color} border-border/50 overflow-hidden`}>
                <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-background/60 backdrop-blur">
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">{s.title}</CardTitle>
                      <CardDescription>{s.desc}</CardDescription>
                    </div>
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <Link to={s.link}>
                      {s.linkLabel}
                      <ExternalLink className="h-3 w-3 ml-1" />
                    </Link>
                  </Button>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex gap-4 flex-wrap">
                    <div>
                      <div className="text-xs text-muted-foreground">სულ</div>
                      <div className="text-2xl font-bold">{s.total}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">აქტიური</div>
                      <div className="text-2xl font-bold text-primary">{s.active}</div>
                    </div>
                    {s.amount !== undefined && s.amount > 0 && (
                      <div>
                        <div className="text-xs text-muted-foreground">ღირებულება</div>
                        <div className="text-2xl font-bold">{s.amount.toLocaleString("ka-GE")} ₾</div>
                      </div>
                    )}
                  </div>

                  {s.recent.length > 0 ? (
                    <div className="space-y-1.5 pt-2 border-t border-border/50">
                      <div className="text-xs font-medium text-muted-foreground mb-1">ბოლო ჩანაწერები</div>
                      {s.recent.map((r, i) => (
                        <div key={i} className="flex items-center justify-between text-sm gap-2 py-1">
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-medium">{r.label}</div>
                            {r.sub && <div className="text-xs text-muted-foreground truncate">{r.sub}</div>}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {r.status && (
                              <Badge variant="outline" className="text-[10px]">
                                {r.status}
                              </Badge>
                            )}
                            {r.date && <span className="text-xs text-muted-foreground">{r.date}</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-sm text-muted-foreground pt-2 border-t border-border/50">
                      ჯერ არ არის ჩანაწერი
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
