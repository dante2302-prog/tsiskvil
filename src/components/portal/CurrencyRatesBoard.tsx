import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TrendingUp, TrendingDown, Minus, RefreshCw, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { ka } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";

interface Rate {
  code: string;
  name: string;
  quantity: number;
  rate: number;
  diff: number; // current - previous
  flag: string;
}

const FEATURED = ["USD", "EUR", "GBP", "TRY", "RUB", "AZN"];
const FLAGS: Record<string, string> = {
  USD: "🇺🇸", EUR: "🇪🇺", GBP: "🇬🇧", TRY: "🇹🇷", RUB: "🇷🇺", AZN: "🇦🇿",
  CHF: "🇨🇭", JPY: "🇯🇵", CNY: "🇨🇳", UAH: "🇺🇦", AMD: "🇦🇲",
};

const NBG_URL = "https://nbg.gov.ge/gw/api/ct/monetarypolicy/currencies/ka/json/";

export default function CurrencyRatesBoard() {
  const [rates, setRates] = useState<Rate[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true); setError(null);
    try {
      const { data: json, error: fnErr } = await supabase.functions.invoke("nbg-rates", { method: "GET" });
      if (fnErr) throw new Error(fnErr.message);
      const block = Array.isArray(json) ? json[0] : json;
      if (!block || block.error) throw new Error(block?.error || "ცარიელი პასუხი");
      const currencies = block?.currencies || [];
      const mapped: Rate[] = currencies
        .filter((c: any) => FEATURED.includes(c.code))
        .map((c: any) => ({
          code: c.code,
          name: c.name,
          quantity: c.quantity || 1,
          rate: c.rate,
          diff: c.rate - (c.rateFormated ? parseFloat(c.diff || "0") * (c.diff && c.diff.startsWith("-") ? 1 : 1) : 0),
          flag: FLAGS[c.code] || "🏳️",
        }))
        // re-compute diff properly from API field
        .map((r: any, _i: number, _arr: any[]) => {
          const orig = currencies.find((x: any) => x.code === r.code);
          return { ...r, diff: typeof orig?.diff === "number" ? orig.diff : parseFloat(orig?.diff ?? "0") };
        })
        .sort((a, b) => FEATURED.indexOf(a.code) - FEATURED.indexOf(b.code));
      setRates(mapped);
      setUpdatedAt(block?.date ? new Date(block.date) : new Date());
    } catch (e: any) {
      setError(e.message || "ვერ ჩაიტვირთა");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 60 * 60 * 1000); // hourly
    return () => clearInterval(t);
  }, []);

  return (
    <Card className="bg-card/95 backdrop-blur-sm border-border/50 hover:shadow-lg transition-all duration-300">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          ვალუტის კურსი
          <span className="text-xs font-normal text-muted-foreground">(NBG)</span>
        </CardTitle>
        <div className="flex items-center gap-2">
          {updatedAt && (
            <Badge variant="outline" className="text-xs font-normal">
              {format(updatedAt, "dd MMM, HH:mm", { locale: ka })}
            </Badge>
          )}
          <Button size="icon" variant="ghost" onClick={load} disabled={loading} className="h-7 w-7">
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {error ? (
          <div className="text-sm text-destructive py-4 text-center">{error}</div>
        ) : loading && rates.length === 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {FEATURED.map(c => (
              <div key={c} className="h-20 rounded-lg bg-muted/40 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {rates.map(r => {
              const up = r.diff > 0;
              const down = r.diff < 0;
              const TrendIcon = up ? TrendingUp : down ? TrendingDown : Minus;
              const trendColor = up
                ? "text-red-500 bg-red-500/10"
                : down
                ? "text-emerald-500 bg-emerald-500/10"
                : "text-muted-foreground bg-muted";
              return (
                <div
                  key={r.code}
                  className="p-3 rounded-lg border border-border/50 bg-gradient-to-br from-card to-muted/30 hover:border-primary/40 hover:shadow-md transition-all"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xl leading-none">{r.flag}</span>
                      <div>
                        <div className="text-sm font-semibold">{r.quantity} {r.code}</div>
                        <div className="text-[10px] text-muted-foreground line-clamp-1">{r.name}</div>
                      </div>
                    </div>
                    <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium ${trendColor}`}>
                      <TrendIcon className="h-3 w-3" />
                      {Math.abs(r.diff).toFixed(4)}
                    </div>
                  </div>
                  <div className="text-xl font-bold tracking-tight">
                    {r.rate.toFixed(4)} <span className="text-xs font-normal text-muted-foreground">₾</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <div className="text-[10px] text-muted-foreground text-center mt-3">
          წყარო: საქართველოს ეროვნული ბანკი • განახლება ყოველ საათში
        </div>
      </CardContent>
    </Card>
  );
}
