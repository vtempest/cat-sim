import { CatRoom } from './room.js'

export { CatRoom }

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    if (url.pathname === '/cat-room' || url.pathname.startsWith('/cat-room/')) {
      if (request.method === 'OPTIONS') {
        return new Response(null, {
          status: 204,
          headers: corsHeaders(request),
        })
      }
      if (request.method !== 'POST') {
        return json({ error: 'method not allowed' }, 405, request)
      }

      const id = env.CAT_ROOM.idFromName('lobby')
      const stub = env.CAT_ROOM.get(id)
      const response = await stub.fetch(request)
      const headers = new Headers(response.headers)
      for (const [key, value] of Object.entries(corsHeaders(request))) {
        headers.set(key, value)
      }
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      })
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request)
    }

    return new Response('Not found', { status: 404 })
  },
}

function corsHeaders(request) {
  const origin = request.headers.get('Origin') || '*'
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

function json(body, status = 200, request) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders(request),
    },
  })
}
