import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Crown, Plane, Shield, UserRound, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";

type Variant = "benefits" | "travel";

const copy = {
  ka: {
    badge: "პარტნიორის შეთავაზება · დემო",
    benefits: {
      title: "SOLO Executive Perk",
      desc: "ექსკლუზიური პრემიუმ საბანკო პაკეტი ხელმძღვანელებისა და ტოპ-სპეციალისტებისთვის.",
      items: ["პერსონალური ბანკირი", "SOLO Lounge წვდომა", "სპეციალური საკრედიტო პირობები"],
      cta: "პერსონალურ ბანკირთან დაკავშირება",
    },
    travel: {
      title: "SOLO Travel & Concierge",
      desc: "უცხოური მივლინებისას ისარგებლეთ SOLO-ს სამოგზაურო უპირატესობებით.",
      items: ["აეროპორტის ლაუნჯი", "სამოგზაურო დაზღვევა", "კონსიერჟ-სერვისი"],
      cta: "კონსიერჟის მოთხოვნა",
    },
    toast: "დემო რეჟიმი: პარტნიორობის გაფორმების შემდეგ მოთხოვნა SOLO-ს გაეგზავნება.",
  },
  en: {
    badge: "Partner offer · Demo",
    benefits: {
      title: "SOLO Executive Perk",
      desc: "Exclusive premium banking package for executives and senior professionals.",
      items: ["Personal banker", "SOLO Lounge access", "Preferential credit terms"],
      cta: "Contact a personal banker",
    },
    travel: {
      title: "SOLO Travel & Concierge",
      desc: "Use SOLO travel privileges on your international business trips.",
      items: ["Airport lounges", "Travel insurance", "Concierge service"],
      cta: "Request concierge",
    },
    toast: "Demo mode: once the partnership is signed, this request will be sent to SOLO.",
  },
};

const icons = [UserRound, Crown, Shield];
const travelIcons = [Plane, Shield, Sparkles];

export function SoloPartnerCard({ variant }: { variant: Variant }) {
  const { language } = useLanguage();
  const c = copy[language === "en" ? "en" : "ka"];
  const v = c[variant];
  const ic = variant === "travel" ? travelIcons : icons;

  return (
    <Card className="p-5 border-primary/30 bg-gradient-to-br from-card to-primary/5">
      <div className="flex flex-col md:flex-row md:items-center gap-4 justify-between">
        <div className="space-y-2">
          <Badge variant="outline" className="border-primary/40 text-primary">{c.badge}</Badge>
          <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Crown className="h-5 w-5 text-primary" /> {v.title}
          </h3>
          <p className="text-sm text-muted-foreground max-w-xl">{v.desc}</p>
          <div className="flex flex-wrap gap-3 pt-1">
            {v.items.map((item, i) => {
              const Icon = ic[i];
              return (
                <span key={item} className="flex items-center gap-1.5 text-sm text-foreground">
                  <Icon className="h-4 w-4 text-primary" /> {item}
                </span>
              );
            })}
          </div>
        </div>
        <Button onClick={() => toast.info(c.toast)} className="shrink-0">{v.cta}</Button>
      </div>
    </Card>
  );
}
