import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, TrendingDown, Minus, RefreshCw, Coins } from "lucide-react";
import { cn } from "@/lib/utils";

type Rate = {
  code: string;
  quantity: number;
  rateFormated: string;
  rate: number;
  diff: number;
  name?: string;
};

const TRACKED = ["USD", "EUR", "GBP", "RUB", "TRY", "AZN"];
const FLAG: Record<string, string> = {
  USD: "🇺🇸", EUR: "🇪🇺", GBP: "🇬🇧", RUB: "🇷🇺", TRY: "🇹🇷", AZN: "🇦🇿",
};

export function CurrencyRatesCard() {
  const [rates, setRates] = useState<Rate[]>([]);
  const [loading, setLoading] = useState(true);
  const [updated, setUpdated] = useState<string>("");

  const load = async () => {
    setLoading(true);
    try {
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/nbg-currency-proxy`;
      const res = await fetch(url, {
        headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
      });
      const json = await res.json();
      const list: Rate[] = json?.[0]?.currencies ?? [];
      const filtered = TRACKED
        .map((c) => list.find((r) => r.code === c))
        .filter(Boolean) as Rate[];
      setRates(filtered);
      const d = json?.[0]?.date;
      if (d) setUpdated(new Date(d).toLocaleDateString("ka-GE"));
    } catch {
      setRates([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <Card className="group relative overflow-hidden border-border/50 bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-cyan-500/10 hover:shadow-lg transition-all">
      <CardContent className="p-3 sm:p-4 md:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 mb-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 sm:p-2 rounded-lg bg-emerald-500/20">
              <Coins className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-600" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-semibold">ვალუტის კურსი</h3>
              <p className="text-[10px] sm:text-xs text-muted-foreground">
                ეროვნული ბანკი {updated && `· ${updated}`}
              </p>
            </div>
          </div>
          <Button
            onClick={load}
            size="sm"
            variant="ghost"
            disabled={loading}
            className="w-full sm:w-auto text-xs gap-1"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            განახლება
          </Button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3">
          {loading && rates.length === 0
            ? Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-[88px] rounded-lg" />
              ))
            : rates.map((r) => {
                const up = r.diff < 0; // diff negative = GEL stronger? NBG: positive diff = currency went up vs GEL
                const isUp = r.diff > 0;
                const isDown = r.diff < 0;
                const TrendIcon = isUp ? TrendingUp : isDown ? TrendingDown : Minus;
                const trendColor = isUp
                  ? "text-rose-600 bg-rose-500/10"
                  : isDown
                  ? "text-emerald-600 bg-emerald-500/10"
                  : "text-muted-foreground bg-muted";
                return (
                  <div
                    key={r.code}
                    className="p-2.5 sm:p-3 rounded-lg bg-card/70 backdrop-blur border border-border/50 hover:border-emerald-500/40 hover:shadow-md transition-all"
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-base leading-none">{FLAG[r.code]}</span>
                        <span className="text-xs sm:text-sm font-semibold">
                          {r.quantity > 1 ? `${r.quantity} ` : ""}{r.code}
                        </span>
                      </div>
                      <span
                        className={cn(
                          "flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded-full",
                          trendColor
                        )}
                      >
                        <TrendIcon className="h-2.5 w-2.5" />
                        {Math.abs(r.diff).toFixed(4)}
                      </span>
                    </div>
                    <div className="text-lg sm:text-xl font-bold tabular-nums">
                      {r.rate.toFixed(4)} <span className="text-xs font-normal text-muted-foreground">₾</span>
                    </div>
                  </div>
                );
              })}
        </div>

        {!loading && rates.length === 0 && (
          <div className="text-center text-xs text-muted-foreground py-4">
            კურსების ჩატვირთვა ვერ მოხერხდა
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default CurrencyRatesCard;
