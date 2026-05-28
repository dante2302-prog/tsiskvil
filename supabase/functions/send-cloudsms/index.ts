import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.38.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

interface SMSRequest {
  to: string;
  message: string;
  urgent?: boolean;
  employee_id?: string;
  employee_name?: string;
  organization?: string;
}

interface CloudSMSResponse {
  success: boolean;
  message_id?: string;
  error?: string;
}

// Rate limiting: Track requests per user
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT = 5; // 5 SMS per window
const RATE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const userLimit = rateLimitMap.get(userId);
  
  if (!userLimit || now > userLimit.resetTime) {
    rateLimitMap.set(userId, { count: 1, resetTime: now + RATE_WINDOW_MS });
    return true;
  }
  
  if (userLimit.count >= RATE_LIMIT) {
    return false;
  }
  
  userLimit.count++;
  return true;
}

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // ===== AUTHENTICATION CHECK =====
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      console.error('Missing or invalid Authorization header');
      return new Response(
        JSON.stringify({ error: 'Unauthorized - Missing authentication' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    // Create client with user's auth token for validation
    const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    // Validate JWT and get user claims
    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await supabaseAuth.auth.getUser(token);
    
    if (claimsError || !claimsData?.user) {
      console.error('JWT validation failed:', claimsError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized - Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = claimsData.user.id;
    const userEmail = claimsData.user.email;

    // ===== ROLE-BASED ACCESS CONTROL =====
    // Only admin and hr_manager can send SMS
    const supabaseService = createClient(supabaseUrl, supabaseServiceKey);
    
    const { data: userRoles, error: rolesError } = await supabaseService
      .from('user_roles')
      .select('role')
      .eq('user_id', userId);

    if (rolesError) {
      console.error('Error fetching user roles:', rolesError);
      return new Response(
        JSON.stringify({ error: 'Failed to verify permissions' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const roles = userRoles?.map(r => r.role) || [];
    const allowedRoles = ['admin', 'hr_manager'];
    const hasPermission = roles.some(role => allowedRoles.includes(role));

    if (!hasPermission) {
      console.error(`User ${userEmail} attempted SMS send without permission. Roles: ${roles.join(', ')}`);
      return new Response(
        JSON.stringify({ error: 'Forbidden - Insufficient permissions to send SMS' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ===== RATE LIMITING =====
    if (!checkRateLimit(userId)) {
      console.error(`Rate limit exceeded for user ${userEmail}`);
      return new Response(
        JSON.stringify({ error: 'Rate limit exceeded - Try again later' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ===== SMS CONFIGURATION CHECK =====
    const cloudSmsApiKey = Deno.env.get('CLOUDSMS_API_KEY');
    const cloudSmsSender = Deno.env.get('CLOUDSMS_SENDER');

    if (!cloudSmsApiKey) {
      console.error('Missing CLOUDSMS_API_KEY');
      return new Response(
        JSON.stringify({ error: 'CloudSMS API key not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!cloudSmsSender) {
      console.error('Missing CLOUDSMS_SENDER');
      return new Response(
        JSON.stringify({ error: 'CloudSMS sender not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { to, message, urgent = false }: SMSRequest = await req.json();

    if (!to || !message) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: to, message' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Format phone number for Georgian format (995XXXXXXXXX)
    const formatPhoneNumber = (phone: string): string => {
      let cleaned = phone.replace(/\D/g, '');
      
      // If starts with 0, replace with 995
      if (cleaned.startsWith('0')) {
        cleaned = '995' + cleaned.substring(1);
      }
      
      // If doesn't start with 995, add it
      if (!cleaned.startsWith('995')) {
        cleaned = '995' + cleaned;
      }
      
      return cleaned;
    };

    const formattedTo = formatPhoneNumber(to);
    
    console.log(`Attempting to send SMS via CloudSMS.ge to ${formattedTo}`);

    // Send SMS via CloudSMS.ge API
    const cloudSmsUrl = 'https://cloudsms.ge/api/v2/send/';
    
    const formData = new FormData();
    formData.append('key', cloudSmsApiKey);
    formData.append('destination', formattedTo);
    formData.append('sender', cloudSmsSender);
    formData.append('content', message);
    formData.append('urgent', urgent ? 'true' : 'false');

    const cloudSmsResponse = await fetch(cloudSmsUrl, {
      method: 'POST',
      body: formData,
    });

    const responseText = await cloudSmsResponse.text();
    console.log('CloudSMS response:', responseText);

    let cloudSmsData: CloudSMSResponse;
    try {
      cloudSmsData = JSON.parse(responseText);
    } catch {
      // If response is not JSON, treat as success if HTTP status is OK
      cloudSmsData = {
        success: cloudSmsResponse.ok,
        message_id: responseText,
      };
    }

    if (!cloudSmsResponse.ok) {
      console.error('CloudSMS error:', cloudSmsData);
      return new Response(
        JSON.stringify({ 
          error: 'Failed to send SMS', 
          details: cloudSmsData 
        }),
        { status: cloudSmsResponse.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`SMS sent successfully via CloudSMS.ge by user ${userEmail}`);

    // Log SMS in database with user audit trail
    const { error: logInsertError } = await supabaseService.from('sms_logs').insert({
      recipient: formattedTo,
      message: message,
      twilio_sid: cloudSmsData.message_id || null,
      status: 'sent',
      sent_at: new Date().toISOString(),
      sent_by_user_id: userId,
    });

    if (logInsertError) {
      console.error('Failed to insert sms_logs row:', logInsertError);
    } else {
      console.log('SMS log inserted into sms_logs');
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message_id: cloudSmsData.message_id,
        message: 'SMS sent successfully via CloudSMS.ge'
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in send-cloudsms function:', error);
    return new Response(
      JSON.stringify({ error: error.message || 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
};

serve(handler);
