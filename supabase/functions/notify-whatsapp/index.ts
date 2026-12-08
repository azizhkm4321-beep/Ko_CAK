import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
}

function normalizePhone(value: string) {
  let phone = value.replace(/\D/g, '')
  if (phone.startsWith('0')) phone = `62${phone.slice(1)}`
  return phone
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const metaAccessToken = Deno.env.get('WHATSAPP_META_ACCESS_TOKEN')
  const metaPhoneNumberId = Deno.env.get('WHATSAPP_META_PHONE_NUMBER_ID')
  const recipient = Deno.env.get('WHATSAPP_RECIPIENT_PHONE')

  if (!supabaseUrl || !serviceRoleKey || !metaAccessToken || !metaPhoneNumberId || !recipient) {
    return new Response(JSON.stringify({ error: 'Konfigurasi WhatsApp belum lengkap.' }), {
      status: 503,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }

  const authorization = request.headers.get('Authorization')
  if (!authorization) {
    return new Response(JSON.stringify({ error: 'Authorization required' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }

  const admin = createClient(supabaseUrl, serviceRoleKey)
  const jwt = authorization.replace(/^Bearer\s+/i, '')
  const { data: authData, error: authError } = await admin.auth.getUser(jwt)
  if (authError || !authData.user) {
    return new Response(JSON.stringify({ error: 'Sesi tidak valid.' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }

  const payload = await request.json()
  const reportCode = String(payload.report_code ?? '')
  if (!reportCode) {
    return new Response(JSON.stringify({ error: 'Kode laporan wajib ada.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }

  const { data: report, error: reportError } = await admin
    .from('reports')
    .select('code,user_id,title,category,location,house_number,status,description')
    .eq('code', reportCode)
    .maybeSingle()

  if (reportError || !report) {
    return new Response(JSON.stringify({ error: 'Laporan tidak ditemukan.' }), {
      status: 404,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }

  if (payload.event === 'report_status_changed') {
    const { data: role } = await admin
      .from('user_roles')
      .select('role')
      .eq('user_id', authData.user.id)
      .maybeSingle()
    if (role?.role !== 'admin') {
      return new Response(JSON.stringify({ error: 'Hanya admin yang dapat mengirim notifikasi status.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }
  } else if (report.user_id !== authData.user.id) {
    return new Response(JSON.stringify({ error: 'Anda tidak berhak mengirim notifikasi laporan ini.' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }

  const event = payload.event === 'report_status_changed'
    ? 'Perubahan status laporan'
    : 'Laporan baru'
  const previousStatus = payload.previous_status ? `\nStatus sebelumnya: ${payload.previous_status}` : ''
  const message = [
    `*LaporWarga - ${event}*`,
    `Kode: ${report.code}`,
    `Judul: ${report.title}`,
    `Kategori: ${report.category}`,
    `Lokasi: ${report.location}${report.house_number ? ` - Rumah ${report.house_number}` : ''}`,
    `Status: ${report.status}${previousStatus}`,
    report.description ? `Deskripsi: ${report.description}` : ''
  ].filter(Boolean).join('\n')

  const response = await fetch(
    `https://graph.facebook.com/v22.0/${metaPhoneNumberId}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${metaAccessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: normalizePhone(recipient),
        type: 'text',
        text: { body: message }
      })
    }
  )

  const providerResponse = await response.text()
  await admin.from('whatsapp_notification_logs').insert({
    report_code: report.code,
    event: String(payload.event ?? 'report_created'),
    recipient: normalizePhone(recipient),
    status: response.ok ? 'sent' : 'failed',
    provider_response: providerResponse.slice(0, 4000)
  })

  return new Response(JSON.stringify({
    success: response.ok,
    status: response.status
  }), {
    status: response.ok ? 200 : 502,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  })
})
