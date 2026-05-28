import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle2, XCircle, MailX } from "lucide-react";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

type State =
  | "validating"
  | "ready"
  | "already"
  | "invalid"
  | "submitting"
  | "success"
  | "error";

export default function Unsubscribe() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const [state, setState] = useState<State>("validating");

  useEffect(() => {
    if (!token) {
      setState("invalid");
      return;
    }
    (async () => {
      try {
        const res = await fetch(
          `${SUPABASE_URL}/functions/v1/handle-email-unsubscribe?token=${encodeURIComponent(token)}`,
          { headers: { apikey: SUPABASE_ANON_KEY } }
        );
        const data = await res.json();
        if (!res.ok) {
          setState("invalid");
          return;
        }
        if (data.valid === false && data.reason === "already_unsubscribed") {
          setState("already");
        } else if (data.valid) {
          setState("ready");
        } else {
          setState("invalid");
        }
      } catch {
        setState("invalid");
      }
    })();
  }, [token]);

  const confirm = async () => {
    if (!token) return;
    setState("submitting");
    try {
      const res = await fetch(
        `${SUPABASE_URL}/functions/v1/handle-email-unsubscribe`,
        {
          method: "POST",
          headers: {
            apikey: SUPABASE_ANON_KEY,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ token }),
        }
      );
      const data = await res.json();
      if (data.success || data.reason === "already_unsubscribed") {
        setState("success");
      } else {
        setState("error");
      }
    } catch {
      setState("error");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <Card className="w-full max-w-md p-8 text-center space-y-4">
        {state === "validating" && (
          <>
            <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto" />
            <p className="text-muted-foreground">ვამოწმებთ ბმულს...</p>
          </>
        )}
        {state === "ready" && (
          <>
            <MailX className="h-12 w-12 text-primary mx-auto" />
            <h1 className="text-xl font-semibold">გამოწერის გაუქმება</h1>
            <p className="text-muted-foreground text-sm">
              დაადასტურეთ, რომ გსურთ ჩვენი ელფოსტის შეტყობინებების გამოწერის გაუქმება.
            </p>
            <Button onClick={confirm} className="w-full">
              დადასტურება
            </Button>
          </>
        )}
        {state === "submitting" && (
          <>
            <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto" />
            <p className="text-muted-foreground">მუშავდება...</p>
          </>
        )}
        {state === "success" && (
          <>
            <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto" />
            <h1 className="text-xl font-semibold">გამოწერა გაუქმდა</h1>
            <p className="text-muted-foreground text-sm">
              თქვენ წარმატებით გააუქმეთ გამოწერა. აღარ მიიღებთ ჩვენგან ელფოსტებს.
            </p>
          </>
        )}
        {state === "already" && (
          <>
            <CheckCircle2 className="h-12 w-12 text-muted-foreground mx-auto" />
            <h1 className="text-xl font-semibold">უკვე გაუქმებულია</h1>
            <p className="text-muted-foreground text-sm">
              თქვენი გამოწერა უკვე გაუქმებული იყო ადრე.
            </p>
          </>
        )}
        {state === "invalid" && (
          <>
            <XCircle className="h-12 w-12 text-destructive mx-auto" />
            <h1 className="text-xl font-semibold">ბმული არასწორია</h1>
            <p className="text-muted-foreground text-sm">
              ბმული არასწორია ან ვადა გაუვიდა.
            </p>
          </>
        )}
        {state === "error" && (
          <>
            <XCircle className="h-12 w-12 text-destructive mx-auto" />
            <h1 className="text-xl font-semibold">დაფიქსირდა შეცდომა</h1>
            <p className="text-muted-foreground text-sm">
              გთხოვთ, სცადოთ მოგვიანებით.
            </p>
            <Button variant="outline" onClick={confirm} className="w-full">
              ხელახლა ცდა
            </Button>
          </>
        )}
      </Card>
    </div>
  );
}
