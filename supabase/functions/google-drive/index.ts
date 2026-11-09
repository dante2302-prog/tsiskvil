import { withSafeErrors } from '../_shared/safeErrors.ts';
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import {
  appUserReconnectRequired,
  callAsAppUser,
  disconnectAppUser,
} from "../_shared/appUserConnector.ts";
import {
  deleteConnectionForUser,
  getConnectionKeyForUser,
} from "../_shared/appUserConnections.ts";
import { GOOGLE_DRIVE_SCOPES } from "../_shared/appUserScopes.ts";

const GATEWAY_BASE_URL = "https://connector-gateway.lovable.dev";
const CONNECTOR_ID = "google_drive";
const ROOT_FOLDER_NAME = "TalentOS დოკუმენტები";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

async function drive(connectionAPIKey: string, path: string, init?: RequestInit) {
  const res = await callAsAppUser({
    gatewayBaseUrl: GATEWAY_BASE_URL,
    connectionAPIKey,
    connectorId: CONNECTOR_ID,
    path,
    init,
    requiredScopes: GOOGLE_DRIVE_SCOPES,
  });
  if (await appUserReconnectRequired(res)) {
    throw Object.assign(new Error("reconnect"), { reconnect: true });
  }
  const text = await res.text();
  if (!res.ok) {
    console.error(`Drive call failed [${res.status}]: ${text}`);
    throw new Error(`Drive error ${res.status}`);
  }
  return text ? JSON.parse(text) : {};
}

async function ensureFolder(connectionAPIKey: string, name: string, parentId?: string) {
  const safe = name.replace(/'/g, "\\'");
  const parentClause = parentId ? ` and '${parentId}' in parents` : "";
  const q = encodeURIComponent(
    `name='${safe}' and mimeType='application/vnd.google-apps.folder'${parentClause} and trashed=false`,
  );
  const found = await drive(connectionAPIKey, `/drive/v3/files?q=${q}&fields=files(id,name)`);
  if (found.files?.length) return found.files[0].id as string;
  const created = await drive(connectionAPIKey, "/drive/v3/files?fields=id", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name,
      mimeType: "application/vnd.google-apps.folder",
      ...(parentId ? { parents: [parentId] } : {}),
    }),
  });
  return created.id as string;
}

Deno.serve(withSafeErrors('google-drive', async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } },
    );
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return json({ error: "ავტორიზაცია საჭიროა" }, 401);

    const body = await req.json().catch(() => ({}));
    const action = body.action || "status";

    const connectionAPIKey = await getConnectionKeyForUser(user.id, CONNECTOR_ID);
    if (!connectionAPIKey) {
      if (action === "status") return json({ connected: false });
      return json({ error: "Google Drive არ არის დაკავშირებული" }, 400);
    }

    if (action === "disconnect") {
      await disconnectAppUser({ gatewayBaseUrl: GATEWAY_BASE_URL, connectionAPIKey, connectorId: CONNECTOR_ID })
        .catch((e) => console.error("disconnect gateway error:", e?.message));
      await deleteConnectionForUser(user.id, CONNECTOR_ID);
      return json({ connected: false });
    }

    if (action === "status") {
      const about = await drive(connectionAPIKey, "/drive/v3/about?fields=user(emailAddress,displayName)");
      return json({
        connected: true,
        account: { email: about?.user?.emailAddress, name: about?.user?.displayName },
      });
    }

    if (action === "upload") {
      const { employeeName, fileName, mimeType, contentBase64, subFolder } = body;
      if (!employeeName || !fileName || !contentBase64) return json({ error: "არასრული მონაცემები" }, 400);

      const rootId = await ensureFolder(connectionAPIKey, ROOT_FOLDER_NAME);
      let parentId = await ensureFolder(connectionAPIKey, String(employeeName), rootId);
      if (subFolder) parentId = await ensureFolder(connectionAPIKey, String(subFolder), parentId);

      const boundary = `bnd${crypto.randomUUID()}`;
      const meta = JSON.stringify({ name: fileName, parents: [parentId] });
      const payload =
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n` +
        `--${boundary}\r\nContent-Type: ${mimeType || "application/octet-stream"}\r\n` +
        `Content-Transfer-Encoding: base64\r\n\r\n${contentBase64}\r\n--${boundary}--`;

      const file = await drive(
        connectionAPIKey,
        "/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink",
        {
          method: "POST",
          headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
          body: payload,
        },
      );
      return json({ success: true, file });
    }

    return json({ error: "უცნობი მოქმედება" }, 400);
  } catch (e) {
    if ((e as { reconnect?: boolean })?.reconnect) {
      return json({ connected: false, reconnectRequired: true });
    }
    console.error("google-drive error:", (e as Error)?.message);
    return json({ error: "ოპერაცია ვერ შესრულდა" }, 500);
  }
}));
