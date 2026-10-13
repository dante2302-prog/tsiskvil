import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const CONNECTOR_ID = "google_drive";

export default function GoogleDriveReturn() {
  const [message, setMessage] = useState("მიმდინარეობს დაკავშირება…");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const notify = (type: "appUserConnectorOAuthComplete" | "appUserConnectorOAuthFailed") => {
      window.opener?.postMessage({ type, connectorId: CONNECTOR_ID }, window.location.origin);
      window.close();
    };

    if (params.get("success") !== "true") {
      setMessage("დაკავშირება არ დასრულდა.");
      notify("appUserConnectorOAuthFailed");
      return;
    }

    const code = params.get("code");
    if (!code) {
      if (params.get("offline_access_allowed") === "false") {
        const reason = "კავშირი ვერ გამოიყენება - საჭიროა offline წვდომის ჩართვა.";
        setMessage(reason);
        window.opener?.postMessage(
          { type: "appUserConnectorOAuthFailed", connectorId: CONNECTOR_ID, reason },
          window.location.origin,
        );
        return;
      }
      setMessage("დაკავშირება არ დასრულდა.");
      notify("appUserConnectorOAuthFailed");
      return;
    }

    void supabase.functions
      .invoke("app-user-oauth-complete", { body: { code } })
      .then(({ error }) => {
        if (error) throw error;
        notify("appUserConnectorOAuthComplete");
      })
      .catch(() => {
        setMessage("დაკავშირება ვერ დასრულდა.");
        notify("appUserConnectorOAuthFailed");
      });
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center p-6 text-center text-muted-foreground">
      {message}
    </div>
  );
}
