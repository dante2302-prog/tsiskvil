import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { monthlyWorkingHours, type HourlyRateMethod } from "@/lib/monthlyWorkingHours";

/** Hour norm for the given month based on the company's hourly-rate method. */
export function useMonthlyWorkingHours(year: number, month: number) {
  const [hours, setHours] = useState(160);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: company } = await supabase
        .from("companies").select("hourly_rate_method").eq("is_active", true).limit(1).maybeSingle();
      const method = (company?.hourly_rate_method ?? "fixed_160") as HourlyRateMethod;
      if (method !== "calendar_month") { if (!cancelled) setHours(160); return; }
      const start = `${year}-${String(month).padStart(2, "0")}-01`;
      const end = `${year}-${String(month).padStart(2, "0")}-${new Date(Date.UTC(year, month, 0)).getUTCDate()}`;
      const { data: hol } = await supabase
        .from("public_holidays").select("holiday_date").eq("is_active", true)
        .gte("holiday_date", start).lte("holiday_date", end);
      if (!cancelled) setHours(monthlyWorkingHours(year, month, method, (hol ?? []).map(h => h.holiday_date)) || 160);
    })();
    return () => { cancelled = true; };
  }, [year, month]);
  return hours;
}
