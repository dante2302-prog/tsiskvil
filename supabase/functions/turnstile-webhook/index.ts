import { withSafeErrors } from '../_shared/safeErrors.ts';
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-device-key, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// ჩვენი სტანდარტული ფორმატი
interface StandardEvent {
  employee_id?: string;
  card_number?: string;
  personal_id?: string;
  timestamp: string;
  event_type: 'entry' | 'exit';
  device_id: string;
  device_name?: string;
  location?: string;
}

// ===================== XML Helper =====================
// მარტივი XML tag ამომღები — არ საჭიროებს გარე ბიბლიოთეკას
function xmlTag(xml: string, tag: string): string | null {
  // ეძებს <tag>value</tag> ან <tag attr="...">value</tag>
  const re = new RegExp(`<${tag}[^>]*>([^<]*)</${tag}>`, 'i');
  const m = xml.match(re);
  return m ? m[1].trim() : null;
}

// ===================== Hikvision ISAPI =====================
function isHikvisionXml(rawBody: string): boolean {
  return rawBody.includes('<EventNotificationAlert') || rawBody.includes('EventNotificationAlert');
}

function extractXmlFromMultipart(rawBody: string): string | null {
  // Multipart boundary-ით გაყოფილ მონაცემებში ეძებს XML ნაწილს
  const xmlMatch = rawBody.match(/<EventNotificationAlert[\s\S]*?<\/EventNotificationAlert>/i);
  return xmlMatch ? xmlMatch[0] : null;
}

function parseHikvisionEvents(rawBody: string, deviceId: string): StandardEvent[] {
  const events: StandardEvent[] = [];

  // შეიძლება multipart-ში იყოს ან პირდაპირ XML
  let xmlContent = rawBody;
  if (rawBody.includes('boundary') || rawBody.includes('--')) {
    const extracted = extractXmlFromMultipart(rawBody);
    if (extracted) xmlContent = extracted;
  }

  // შეიძლება რამდენიმე EventNotificationAlert იყოს (იშვიათი, მაგრამ შესაძლებელი)
  const alertRegex = /<EventNotificationAlert[\s\S]*?<\/EventNotificationAlert>/gi;
  const alerts = xmlContent.match(alertRegex) || [];

  if (alerts.length === 0 && xmlContent.includes('<EventNotificationAlert')) {
    // თუ closing tag არ არის, მთლიანი body-ა ერთი alert
    alerts.push(xmlContent);
  }

  for (const alert of alerts) {
    const eventType = xmlTag(alert, 'eventType');
    const eventState = xmlTag(alert, 'eventState');

    // Hikvision Access Control event types
    // AccessControllerEvent, doorEvent, cardEvent, etc.
    // heartBeat event-ებს ვიგნორებთ
    if (eventType === 'heartBeat') continue;

    // ბარათის ნომერი
    const cardNo = xmlTag(alert, 'cardNo') || xmlTag(alert, 'employeeNoString');

    // Person ID (Hikvision-ის employeeNo)
    const employeeNo = xmlTag(alert, 'employeeNoString') || xmlTag(alert, 'serialNo');

    // მიმართულება: Hikvision იყენებს <currentVerifyMode>, <doorNo>, და <eventType>
    // entry/exit განსაზღვრა: cardReader direction ან eventType-ით
    const direction = xmlTag(alert, 'direction');  // in / out (თუ კონფიგურირებულია)
    const doorNo = xmlTag(alert, 'doorNo') || '1';
    const cardReaderNo = xmlTag(alert, 'cardReaderNo');

    // Hikvision: ლუწი cardReaderNo = exit, კენტი = entry (სტანდარტი)
    let inferredDirection: 'entry' | 'exit' = 'entry';
    if (direction) {
      inferredDirection = direction.toLowerCase() === 'out' ? 'exit' : 'entry';
    } else if (cardReaderNo) {
      const readerNum = parseInt(cardReaderNo, 10);
      inferredDirection = readerNum % 2 === 0 ? 'exit' : 'entry';
    }

    // Timestamp: ISO 8601 ფორმატი
    const dateTime = xmlTag(alert, 'dateTime') || xmlTag(alert, 'time');
    let timestamp: string;
    if (dateTime) {
      // Hikvision ფორმატი: 2026-03-31T10:30:00+04:00 ან 2026-03-31T06:30:00Z
      timestamp = dateTime;
    } else {
      timestamp = new Date().toISOString();
    }

    // თუ არც ბარათი და არც employeeNo არ გვაქვს, ვიგნორებთ
    if (!cardNo && !employeeNo) {
      console.log('Hikvision event without card/employee ID, skipping. eventType:', eventType);
      continue;
    }

    events.push({
      card_number: cardNo || undefined,
      employee_id: undefined, // ბაზაში ვეძებთ ბარათით
      personal_id: employeeNo || undefined,
      timestamp,
      event_type: inferredDirection,
      device_id: deviceId,
      device_name: `Hikvision Door ${doorNo}`,
    });
  }

  return events;
}

// ===================== Dahua =====================
interface DahuaEvent {
  Code?: string;
  Action?: string;
  Index?: number;
  Data?: {
    CardNo?: string;
    UserID?: string;
    CardName?: string;
    Method?: number;
    Status?: number;
    Direction?: string;
    EventType?: string;
    CreateTime?: string;
    UTC?: number;
    Door?: number;
  };
  Events?: DahuaEvent[];
}

function parseDahuaEvents(body: any, deviceId: string): StandardEvent[] {
  const events: StandardEvent[] = [];
  const rawEvents: DahuaEvent[] = body.Events || (body.Code ? [body] : []);

  for (const evt of rawEvents) {
    if (evt.Code !== 'AccessControl' && evt.Code !== 'AlarmLocal') continue;

    const data = evt.Data || {};
    const direction = (data.Direction || '').toLowerCase();

    let timestamp: string;
    if (data.CreateTime) {
      timestamp = data.CreateTime.replace(' ', 'T') + '+04:00';
    } else if (data.UTC) {
      timestamp = new Date(data.UTC * 1000).toISOString();
    } else {
      timestamp = new Date().toISOString();
    }

    events.push({
      card_number: data.CardNo || undefined,
      employee_id: data.UserID || undefined,
      timestamp,
      event_type: direction === 'exit' ? 'exit' : 'entry',
      device_id: deviceId,
      device_name: `Dahua Door ${data.Door ?? 0}`,
    });
  }

  return events;
}

function isDahuaFormat(body: any): boolean {
  return !!(body.Code || body.Events || (body.Data && body.Data.CardNo !== undefined));
}

// ===================== თანამშრომლის ძებნა =====================
async function findEmployee(supabase: any, event: StandardEvent): Promise<{ id: string } | null> {
  const rawCard = event.card_number?.trim();
  const rawPersonalId = event.personal_id?.trim();

  if (rawCard) {
    // 1) turnstile_card_number
    const { data: byTurnstile } = await supabase
      .from('employees').select('id')
      .eq('turnstile_card_number', rawCard).maybeSingle();
    if (byTurnstile) return byTurnstile;

    // 2) card_number (legacy)
    const { data: byLegacy } = await supabase
      .from('employees').select('id')
      .eq('card_number', rawCard).maybeSingle();
    if (byLegacy) return byLegacy;

    // 3) ნორმალიზებული (წამყვანი ნულების გარეშე)
    if (/^0+\d+$/.test(rawCard)) {
      const normalized = rawCard.replace(/^0+/, '');
      const { data: byNormTurnstile } = await supabase
        .from('employees').select('id')
        .eq('turnstile_card_number', normalized).maybeSingle();
      if (byNormTurnstile) return byNormTurnstile;

      const { data: byNormLegacy } = await supabase
        .from('employees').select('id')
        .eq('card_number', normalized).maybeSingle();
      if (byNormLegacy) return byNormLegacy;
    }
  }

  if (rawPersonalId) {
    const { data: byPersonalId } = await supabase
      .from('employees').select('id')
      .eq('personal_id', rawPersonalId).maybeSingle();
    if (byPersonalId) return byPersonalId;
  }

  return null;
}

// ===================== Attendance დამუშავება =====================
// check_in/check_out სვეტები არის "time without time zone" ტიპის
// Edge Function UTC-ში მუშაობს, ამიტომ timezone offset-ით ვიანგარიშებთ ლოკალურ დროს
function extractLocalTime(timestamp: string): { date: string; time: string } {
  // Parse timezone offset from ISO string (e.g., +04:00, -05:00, Z)
  const offsetMatch = timestamp.match(/([+-])(\d{2}):(\d{2})$/);
  const date = new Date(timestamp);
  
  if (offsetMatch) {
    const sign = offsetMatch[1] === '+' ? 1 : -1;
    const offsetHours = parseInt(offsetMatch[2], 10);
    const offsetMinutes = parseInt(offsetMatch[3], 10);
    const totalOffsetMs = sign * (offsetHours * 60 + offsetMinutes) * 60 * 1000;
    
    // UTC time + offset = local time
    const localMs = date.getTime() + totalOffsetMs;
    const localDate = new Date(localMs);
    
    const yyyy = localDate.getUTCFullYear();
    const mm = String(localDate.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(localDate.getUTCDate()).padStart(2, '0');
    const hh = String(localDate.getUTCHours()).padStart(2, '0');
    const min = String(localDate.getUTCMinutes()).padStart(2, '0');
    const ss = String(localDate.getUTCSeconds()).padStart(2, '0');
    
    return { date: `${yyyy}-${mm}-${dd}`, time: `${hh}:${min}:${ss}` };
  }
  
  // No offset (Z or no timezone) — assume +04:00 (Georgia)
  const georgiaOffsetMs = 4 * 60 * 60 * 1000;
  const localMs = date.getTime() + georgiaOffsetMs;
  const localDate = new Date(localMs);
  
  const yyyy = localDate.getUTCFullYear();
  const mm = String(localDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(localDate.getUTCDate()).padStart(2, '0');
  const hh = String(localDate.getUTCHours()).padStart(2, '0');
  const min = String(localDate.getUTCMinutes()).padStart(2, '0');
  const ss = String(localDate.getUTCSeconds()).padStart(2, '0');
  
  return { date: `${yyyy}-${mm}-${dd}`, time: `${hh}:${min}:${ss}` };
}

async function processAttendanceEvent(
  supabase: any, event: StandardEvent, employeeId: string,
  deviceDbId: string, deviceLocation: string | null
): Promise<any> {
  const { date: eventDate, time: eventTimeOnly } = extractLocalTime(event.timestamp);

  // მრავალჯერადი შესვლა/გასვლა: ბოლო ჩანაწერს ვიღებთ
  const { data: existingRecords } = await supabase
    .from('attendance').select('*')
    .eq('employee_id', employeeId)
    .eq('date', eventDate)
    .order('created_at', { ascending: false })
    .limit(1);
  const existing = existingRecords && existingRecords.length > 0 ? existingRecords[0] : null;

  // Toggle რეჟიმი: თუ event_type არ არის მითითებული ან "entry"/"exit" ვერ გაირჩა,
  // ავტომატურად განსაზღვრავს — შესვლა თუ გასვლაა
  let effectiveEventType = event.event_type;

  // თუ ტურნიკეტი ყოველთვის "entry"-ს აგზავნის (ერთი რიდერი), toggle-ით ვმუშაობთ
  if (effectiveEventType === 'entry' && existing && existing.check_in && !existing.check_out) {
    console.log('Toggle mode: entry received but already checked in, treating as exit');
    effectiveEventType = 'exit';
  }

  if (effectiveEventType === 'entry') {
    if (existing && existing.check_in && !existing.check_out) {
      // უკვე შესულია და ჯერ არ გასულა — ვიგნორებთ
      return { success: true, action: 'skipped', reason: 'Already checked in, waiting for check_out', employee_id: employeeId };
    }
    // თუ existing არსებობს check_out-ით, ახალ ჩანაწერს ვქმნით (მრავალჯერადი შესვლა/გასვლა)
    const { error } = await supabase.from('attendance').insert({
      employee_id: employeeId, date: eventDate,
      check_in: eventTimeOnly, check_in_method: 'turnstile',
      check_in_location: event.location || deviceLocation, device_id: deviceDbId, status: 'present'
    });
    return error
      ? { success: false, error: error.message }
      : { success: true, action: 'check_in', employee_id: employeeId, time: eventTimeOnly };
  }

  if (effectiveEventType === 'exit') {
    if (existing && !existing.check_out) {
      const { error } = await supabase.from('attendance')
        .update({ check_out: eventTimeOnly, check_out_method: 'turnstile', check_out_location: event.location || deviceLocation })
        .eq('id', existing.id);
      return error
        ? { success: false, error: error.message }
        : { success: true, action: 'check_out', employee_id: employeeId, time: eventTimeOnly };
    }
    if (!existing) {
      const { error } = await supabase.from('attendance').insert({
        employee_id: employeeId, date: eventDate,
        check_out: eventTimeOnly, check_out_method: 'turnstile',
        check_out_location: event.location || deviceLocation, device_id: deviceDbId, status: 'present',
        notes: 'გამოსვლა შესვლის გარეშე'
      });
      return error
        ? { success: false, error: error.message }
        : { success: true, action: 'check_out_only', employee_id: employeeId };
    }
    return { success: true, action: 'skipped', reason: 'Already checked out', employee_id: employeeId };
  }

  return { success: false, error: 'Unknown event type' };
}

// ===================== Main Handler =====================
serve(withSafeErrors('turnstile-webhook', async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const url = new URL(req.url);
    const deviceKey = req.headers.get('x-device-key') || url.searchParams.get('key') || '';
    const contentType = req.headers.get('content-type') || '';
    console.log('Webhook received, device key:', deviceKey ? deviceKey.substring(0, 8) + '...' : 'none', 'content-type:', contentType);

    if (!deviceKey) {
      return new Response(
        JSON.stringify({ success: false, error: 'Missing API key. Use x-device-key header or ?key= query parameter' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 }
      );
    }

    const { data: deviceRecord } = await supabase
      .from('attendance_devices')
      .select('id, device_name, is_active, location')
      .eq('api_key', deviceKey)
      .maybeSingle();

    if (!deviceRecord) {
      console.error('Invalid API key:', deviceKey.substring(0, 8) + '...');
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid API key' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403 }
      );
    }

    if (!deviceRecord.is_active) {
      return new Response(
        JSON.stringify({ success: false, error: 'Device is deactivated' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403 }
      );
    }

    // განვაახლოთ last_sync
    await supabase
      .from('attendance_devices')
      .update({ last_sync: new Date().toISOString() })
      .eq('id', deviceRecord.id);

    const rawBody = await req.text();
    console.log('Raw body (first 500 chars):', rawBody.substring(0, 500));

    if (!rawBody || rawBody.trim() === '') {
      return new Response(
        JSON.stringify({ success: true, message: 'Heartbeat acknowledged' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    // ===================== ფორმატის ამოცნობა =====================
    let events: StandardEvent[] = [];

    // 1) Hikvision ISAPI XML ფორმატი
    if (contentType.includes('xml') || isHikvisionXml(rawBody)) {
      console.log('Detected Hikvision ISAPI XML format');
      events = parseHikvisionEvents(rawBody, deviceKey);
      if (events.length === 0) {
        // heartBeat ან არა-Access event
        return new Response(
          JSON.stringify({ success: true, message: 'Non-access event ignored (Hikvision)' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        );
      }
    }
    // 2) Multipart რომელიც შეიძლება Hikvision XML-ს შეიცავს
    else if (contentType.includes('multipart') && isHikvisionXml(rawBody)) {
      console.log('Detected Hikvision multipart XML format');
      events = parseHikvisionEvents(rawBody, deviceKey);
      if (events.length === 0) {
        return new Response(
          JSON.stringify({ success: true, message: 'Non-access event ignored (Hikvision multipart)' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
        );
      }
    }
    // 3) JSON ფორმატი (Dahua ან სტანდარტული)
    else {
      let body: any;
      try {
        body = JSON.parse(rawBody);
      } catch {
        console.log('Non-JSON body, trying alternative formats');

        if (contentType.includes('form-urlencoded') || rawBody.includes('=')) {
          const params = new URLSearchParams(rawBody);
          body = Object.fromEntries(params.entries());
          for (const [key, value] of Object.entries(body)) {
            try { body[key] = JSON.parse(value as string); } catch { /* keep */ }
          }
        } else if (contentType.includes('multipart')) {
          const jsonMatch = rawBody.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            body = JSON.parse(jsonMatch[0]);
          } else {
            return new Response(
              JSON.stringify({ success: false, error: 'Unsupported content format' }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
            );
          }
        } else {
          const jsonMatch = rawBody.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            body = JSON.parse(jsonMatch[0]);
          } else {
            return new Response(
              JSON.stringify({ success: false, error: 'Cannot parse request body', rawPreview: rawBody.substring(0, 200) }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
            );
          }
        }
      }

      console.log('Parsed body:', JSON.stringify(body).substring(0, 500));

      if (isDahuaFormat(body)) {
        console.log('Detected Dahua format');
        events = parseDahuaEvents(body, deviceKey);
        if (events.length === 0) {
          return new Response(
            JSON.stringify({ success: true, message: 'Non-access event ignored (Dahua)' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          );
        }
      } else {
        // სტანდარტული JSON ფორმატი
        events = Array.isArray(body) ? body : [body];
      }
    }

    console.log(`Processing ${events.length} event(s)`);
    const results = [];

    for (const event of events) {
      console.log('Event:', JSON.stringify(event));

      let employeeId = event.employee_id;

      if (!employeeId) {
        if (!event.card_number && !event.personal_id) {
          results.push({ success: false, error: 'No employee identifier' });
          continue;
        }

        const employee = await findEmployee(supabase, event);
        if (!employee) {
          console.error('Employee not found:', event.card_number || event.personal_id);
          results.push({
            success: false, error: 'Employee not found',
            identifier: event.card_number || event.personal_id
          });
          continue;
        }
        employeeId = employee.id;
      }

      const result = await processAttendanceEvent(
        supabase, event, employeeId,
        deviceRecord.id, deviceRecord.location
      );
      results.push(result);
    }

    return new Response(
      JSON.stringify({ success: true, processed: events.length, results }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    );

  } catch (error: unknown) {
    console.error('Webhook error:', error);
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : 'Unknown error' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
}));
