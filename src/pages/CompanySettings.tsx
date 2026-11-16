import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, Building2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { wrapPageWithTransition } from "@/lib/wrapPageWithTransition";
import { useLanguage } from "@/contexts/LanguageContext";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { monthlyWorkingHours, type HourlyRateMethod } from "@/lib/monthlyWorkingHours";

interface CompanyFormData {
  company_name: string;
  identification_code: string;
  contact_person: string;
  email: string;
  phone: string;
  legal_address: string;
  physical_address: string;
  hourly_rate_method: HourlyRateMethod;
}

function CompanySettings() {
  const { userRole } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [companyId, setCompanyId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CompanyFormData>({ defaultValues: { hourly_rate_method: "fixed_160" } as Partial<CompanyFormData> });
  const { language } = useLanguage();
  const ka = language === "ka";
  const rateMethod = watch("hourly_rate_method") ?? "fixed_160";
  const now = new Date();
  const calHours = monthlyWorkingHours(now.getFullYear(), now.getMonth() + 1, "calendar_month");

  useEffect(() => {
    fetchCompanyData();
  }, []);

  const fetchCompanyData = async () => {
    try {
      const { data, error } = await supabase
        .from("companies")
        .select("*")
        .eq("is_active", true)
        .maybeSingle();

      if (error && error.code !== "PGRST116") {
        throw error;
      }

      if (data) {
        setCompanyId(data.id);
        reset(data as unknown as CompanyFormData);
      }
    } catch (error: any) {
      console.error("Error fetching company:", error);
      toast.error("მონაცემების ჩატვირთვისას მოხდა შეცდომა");
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (data: CompanyFormData) => {
    setSaving(true);
    try {
      if (companyId) {
        // Update existing company
        const { error } = await supabase
          .from("companies")
          .update(data)
          .eq("id", companyId);

        if (error) throw error;
        toast.success("კომპანიის მონაცემები განახლდა");
      } else {
        // Create new company
        const { error } = await supabase
          .from("companies")
          .insert([data]);

        if (error) throw error;
        toast.success("კომპანია წარმატებით დარეგისტრირდა");
        fetchCompanyData();
      }
    } catch (error: any) {
      console.error("Error saving company:", error);
      toast.error("შენახვისას მოხდა შეცდომა");
    } finally {
      setSaving(false);
    }
  };

  if (userRole !== "admin") {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Card>
          <CardContent className="pt-6">
            <p className="text-muted-foreground">
              მხოლოდ ადმინისტრატორს შეუძლია კომპანიის მონაცემების მართვა
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="max-w-3xl mx-auto">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Building2 className="h-6 w-6 text-primary" />
              <CardTitle>კომპანიის რეგისტრაცია</CardTitle>
            </div>
            <CardDescription>
              შეიყვანეთ თქვენი კომპანიის სრული ინფორმაცია
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="company_name">
                    კომპანიის სახელი <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="company_name"
                    {...register("company_name", {
                      required: "კომპანიის სახელი აუცილებელია",
                    })}
                  />
                  {errors.company_name && (
                    <p className="text-sm text-destructive">
                      {errors.company_name.message}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="identification_code">
                    საიდენტიფიკაციო კოდი <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="identification_code"
                    {...register("identification_code", {
                      required: "საიდენტიფიკაციო კოდი აუცილებელია",
                    })}
                  />
                  {errors.identification_code && (
                    <p className="text-sm text-destructive">
                      {errors.identification_code.message}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="contact_person">საკონტაქტო პირი</Label>
                  <Input
                    id="contact_person"
                    {...register("contact_person")}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone">ტელეფონი</Label>
                  <Input id="phone" {...register("phone")} />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">
                    ელ. ფოსტა <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    {...register("email", {
                      required: "ელ. ფოსტა აუცილებელია",
                      pattern: {
                        value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                        message: "არასწორი ელ. ფოსტის ფორმატი",
                      },
                    })}
                  />
                  {errors.email && (
                    <p className="text-sm text-destructive">
                      {errors.email.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="legal_address">
                  იურიდიული მისამართი <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="legal_address"
                  {...register("legal_address", {
                    required: "იურიდიული მისამართი აუცილებელია",
                  })}
                />
                {errors.legal_address && (
                  <p className="text-sm text-destructive">
                    {errors.legal_address.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="physical_address">
                  ფიზიკური მისამართი <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="physical_address"
                  {...register("physical_address", {
                    required: "ფიზიკური მისამართი აუცილებელია",
                  })}
                />
                {errors.physical_address && (
                  <p className="text-sm text-destructive">
                    {errors.physical_address.message}
                  </p>
                )}
              </div>

              <div className="space-y-3 rounded-md border p-4">
                <Label>{ka ? "საათობრივი განაკვეთის მეთოდი" : "Hourly rate method"}</Label>
                <p className="text-sm text-muted-foreground">
                  {ka ? "ხელფასი იყოფა თვის საათებზე — ეს ცვლის ოვერტაიმის ღირებულებას. დამტკიცებული/გადახდილი ხელფასები არ გადაითვლება."
                      : "Salary is divided by monthly hours — this changes overtime value. Approved/paid payroll is not recalculated."}
                </p>
                <RadioGroup value={rateMethod} onValueChange={(v) => setValue("hourly_rate_method", v as HourlyRateMethod, { shouldDirty: true })}>
                  <div className="flex items-start gap-2">
                    <RadioGroupItem value="fixed_160" id="rm_fixed" className="mt-1" />
                    <Label htmlFor="rm_fixed" className="font-normal">
                      {ka ? "ფიქსირებული 160 საათი" : "Fixed 160 hours"}
                      <span className="block text-xs text-muted-foreground">1,000 ₾ → {(1000 / 160).toFixed(2)} ₾/{ka ? "სთ" : "h"}</span>
                    </Label>
                  </div>
                  <div className="flex items-start gap-2">
                    <RadioGroupItem value="calendar_month" id="rm_cal" className="mt-1" />
                    <Label htmlFor="rm_cal" className="font-normal">
                      {ka ? "კალენდარული თვის სამუშაო საათები" : "Calendar month working hours"}
                      <span className="block text-xs text-muted-foreground">
                        {ka ? "ორშ–პარ × 8 სთ, უქმე დღეების გარეშე. მიმდინარე თვე: " : "Mon–Fri × 8h, excluding holidays. This month: "}
                        {calHours} {ka ? "სთ" : "h"} → 1,000 ₾ → {(1000 / calHours).toFixed(2)} ₾/{ka ? "სთ" : "h"}
                      </span>
                    </Label>
                  </div>
                </RadioGroup>
              </div>

              <Button type="submit" disabled={saving} className="w-full">
                {saving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    შენახვა...
                  </>
                ) : companyId ? (
                  "მონაცემების განახლება"
                ) : (
                  "კომპანიის რეგისტრაცია"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default wrapPageWithTransition(CompanySettings);
