// Supabase Edge Function: delete-account
// Deletes the authenticated user's cloud account, Storage avatars, and cascaded DB records.
//
// SECURITY:
// - SUPABASE_SERVICE_ROLE_KEY is read ONLY from server-side Deno.env (never sent to frontend).
// - CORS is strictly restricted to official MyKuliahLife domains.
// - Caller must present a valid JWT AND have re-authenticated recently (<= 10 minutes).
//
// MANUAL DEPLOY STEPS (do NOT commit secrets):
//   1. supabase login
//   2. supabase link --project-ref <YOUR_PROJECT_REF>
//   3. supabase functions deploy delete-account
//   (SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY are auto-injected by Supabase.)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const ALLOWED_ORIGINS = new Set([
  'https://www.mykuliahlife.web.id',
  'https://mykuliahlife.web.id'
]);

const REAUTH_MAX_AGE_MS = 10 * 60 * 1000; // 10 minutes

const getCorsHeaders = (origin: string | null) => {
  const allowOrigin = origin && ALLOWED_ORIGINS.has(origin) ? origin : 'https://www.mykuliahlife.web.id';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Vary': 'Origin'
  };
};

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);

  if (req.method === 'OPTIONS') {
    if (origin && !ALLOWED_ORIGINS.has(origin)) {
      return new Response(JSON.stringify({ error: 'Origin tidak diizinkan.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method tidak diizinkan.' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return new Response(JSON.stringify({ error: 'Origin tidak diizinkan.' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  const authHeader = req.headers.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return new Response(JSON.stringify({ error: 'Token sesi diperlukan.' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  let body: { confirmText?: string } = {};
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Payload JSON tidak valid.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  if (String(body?.confirmText || '').trim().toUpperCase() !== 'HAPUS') {
    return new Response(JSON.stringify({ error: 'Konfirmasi HAPUS diperlukan.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: 'Konfigurasi server belum lengkap.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  // 1. Verify caller JWT using user-scoped client
  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false }
  });

  const { data: userData, error: userErr } = await userClient.auth.getUser();
  const user = userData?.user;
  if (userErr || !user) {
    return new Response(JSON.stringify({ error: 'Sesi tidak valid atau telah berakhir.' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  // 2. Enforce recent reauthentication (<= 10 minutes)
  const lastSignInMs = user.last_sign_in_at ? Date.parse(user.last_sign_in_at) : 0;
  if (!lastSignInMs || Date.now() - lastSignInMs > REAUTH_MAX_AGE_MS) {
    return new Response(
      JSON.stringify({
        error: 'Untuk keamanan, silakan login ulang atau verifikasi kata sandi terlebih dahulu sebelum menghapus akun.',
        code: 'REAUTH_REQUIRED'
      }),
      { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  // 3. Delete user storage avatars & auth user using admin client (server-only)
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false }
  });

  try {
    const { data: avatarFiles } = await adminClient.storage.from('avatars').list(user.id);
    if (Array.isArray(avatarFiles) && avatarFiles.length > 0) {
      const paths = avatarFiles.map((f) => `${user.id}/${f.name}`);
      await adminClient.storage.from('avatars').remove(paths);
    }
  } catch (storageErr) {
    console.warn('Avatar cleanup warning (non-fatal):', storageErr);
  }

  const { error: deleteErr } = await adminClient.auth.admin.deleteUser(user.id);
  if (deleteErr) {
    return new Response(JSON.stringify({ error: deleteErr.message || 'Gagal menghapus akun cloud.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  return new Response(JSON.stringify({ success: true, deletedUserId: user.id }), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
});
