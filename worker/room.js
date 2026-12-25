import { DurableObject } from 'cloudflare:workers'

const CATS = [
  'marmalade',
  'fig',
  'pearl',
  'maple',
  'pepper',
  'mochi',
  'biscuit',
  'truffle',
  'midnight',
  'misty',
  'churro',
  'poppy',
  'kittens',
]

const ACTIVE_MS = 3 * 60 * 1000
const CHAT_HISTORY = 40
const NAME_POOL = [
  'Mochi',
  'Pebble',
  'Nimbus',
  'Clover',
  'Pip',
  'Maple',
  'Socks',
  'Bean',
  'Pudding',
  'Whisk',
  'Pixel',
  'Moss',
]

export class CatRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.visitors = new Map()
    this.votes = new Map()
    this.receipts = new Set()
    this.pets = 0
    this.chat = []
    this.streams = new Map()
    this.names = new Map()
    this.nonces = new Map()
    this.ctx.blockConcurrencyWhile(async () => {
      const storedPets = await this.ctx.storage.get('pets')
      if (Number.isSafeInteger(storedPets)) this.pets = storedPets
      const storedChat = await this.ctx.storage.get('chat')
      if (Array.isArray(storedChat)) this.chat = storedChat
    })
  }

  async fetch(request) {
    const url = new URL(request.url)
    let body
    try {
      body = await request.json()
    } catch {
      return Response.json({ error: 'bad request' }, { status: 400 })
    }

    if (url.pathname.endsWith('/chat') || url.pathname === '/cat-room/chat') {
      return this.handleChat(body)
    }

    return this.handleRoom(body)
  }

  async handleRoom(body) {
    const id = sanitizeId(body.id)
    const cat = sanitizeCat(body.cat)
    if (!id || !cat) return Response.json({ error: 'bad request' }, { status: 400 })

    this.prune()

    if (body.vote === 1 || body.vote === -1 || body.vote === 0) {
      if (body.vote === 0) this.votes.delete(id)
      else this.votes.set(id, { cat, vote: body.vote })
    }

    if (body.stroke || body.pets) {
      const visitor = this.visitors.get(id) || { cat, at: 0 }
      visitor.cat = cat
      visitor.at = Date.now()
      this.visitors.set(id, visitor)
    }

    if (Array.isArray(body.pets) && body.pets.length === 2) {
      const [receipt, count] = body.pets
      if (
        typeof receipt === 'string' &&
        /^[0-9a-f]{24}$/.test(receipt) &&
        Number.isInteger(count) &&
        count > 0 &&
        count <= 32 &&
        !this.receipts.has(receipt)
      ) {
        this.receipts.add(receipt)
        this.pets += count
        if (this.receipts.size > 4000) {
          const drop = [...this.receipts].slice(0, this.receipts.size - 3000)
          for (const key of drop) this.receipts.delete(key)
        }
        await this.ctx.storage.put('pets', this.pets)
      }
    }

    return Response.json({
      rooms: this.snapshot(id),
      pets: this.pets,
      uniqueBrowsers: this.visitors.size,
    })
  }

  async handleChat(body) {
    const id = sanitizeId(body.id)
    if (!id) return Response.json({ error: 'bad request' }, { status: 400 })

    if (typeof body.text === 'string') {
      return this.sendMessage(id, body)
    }

    return this.openStream(id)
  }

  async sendMessage(id, body) {
    const cat = sanitizeCat(body.cat)
    const text = sanitizeText(body.text)
    const nonce = typeof body.nonce === 'string' ? body.nonce.slice(0, 32) : ''
    if (!cat || !text || !nonce) {
      return Response.json({ error: 'bad request' }, { status: 400 })
    }

    const prior = this.nonces.get(`${id}:${nonce}`)
    if (prior && Date.now() - prior < 120000) {
      return Response.json({ ok: true })
    }
    this.nonces.set(`${id}:${nonce}`, Date.now())

    const name = this.ensureName(id)
    const message = {
      id: crypto.randomUUID().replace(/-/g, '').slice(0, 24),
      author: id,
      name,
      text,
      cat,
      at: Date.now(),
    }
    this.chat.push(message)
    if (this.chat.length > CHAT_HISTORY) this.chat = this.chat.slice(-CHAT_HISTORY)
    await this.ctx.storage.put('chat', this.chat)
    this.broadcast(message)
    return Response.json({ ok: true })
  }

  openStream(id) {
    const name = this.ensureName(id)
    const history = this.chat.slice(-CHAT_HISTORY)
    const { readable, writable } = new TransformStream()
    const writer = writable.getWriter()
    const encoder = new TextEncoder()

    const write = async (data) => {
      await writer.write(encoder.encode(`data: ${JSON.stringify(data)}\n\n`))
    }

    const streamId = crypto.randomUUID()
    this.streams.set(streamId, { writer, id })

    write({ author: id, name, history }).catch(() => {})

    const heartbeat = setInterval(() => {
      writer.write(encoder.encode(': ping\n\n')).catch(() => {
        clearInterval(heartbeat)
        this.streams.delete(streamId)
      })
    }, 20000)

    this.ctx.waitUntil(
      (async () => {
        // Keep the stream open until the client disconnects.
        await new Promise((resolve) => {
          const check = setInterval(() => {
            if (!this.streams.has(streamId)) {
              clearInterval(check)
              clearInterval(heartbeat)
              resolve()
            }
          }, 5000)
        })
      })(),
    )

    // Abort cleanup when the writer errors (client gone).
    writer.closed
      .catch(() => {})
      .finally(() => {
        clearInterval(heartbeat)
        this.streams.delete(streamId)
      })

    return new Response(readable, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-store',
        Connection: 'keep-alive',
      },
    })
  }

  broadcast(message) {
    for (const [streamId, stream] of this.streams) {
      stream.writer.write(
        new TextEncoder().encode(`data: ${JSON.stringify(message)}\n\n`),
      ).catch(() => {
        this.streams.delete(streamId)
      })
    }
  }

  ensureName(id) {
    if (this.names.has(id)) return this.names.get(id)
    const name = NAME_POOL[Math.abs(hash(id)) % NAME_POOL.length]
    const suffix = id.slice(0, 2)
    const full = `${name}-${suffix}`
    this.names.set(id, full)
    return full
  }

  prune() {
    const cutoff = Date.now() - ACTIVE_MS
    for (const [id, visitor] of this.visitors) {
      if (visitor.at < cutoff) this.visitors.delete(id)
    }
    for (const [key, at] of this.nonces) {
      if (Date.now() - at > 180000) this.nonces.delete(key)
    }
  }

  snapshot(selfId) {
    const rooms = {}
    for (const cat of CATS) {
      rooms[cat] = { count: 0, up: 0, down: 0, vote: 0, self: 0 }
    }

    for (const [id, visitor] of this.visitors) {
      const room = rooms[visitor.cat]
      if (!room) continue
      room.count++
      if (id === selfId) room.self = 1
    }

    for (const [id, entry] of this.votes) {
      const room = rooms[entry.cat]
      if (!room) continue
      if (entry.vote === 1) room.up++
      if (entry.vote === -1) room.down++
      if (id === selfId) room.vote = entry.vote
    }

    return rooms
  }
}

function sanitizeId(value) {
  return typeof value === 'string' && /^[0-9a-f]{32}$/.test(value) ? value : null
}

function sanitizeCat(value) {
  return typeof value === 'string' && CATS.includes(value) ? value : null
}

function sanitizeText(value) {
  if (typeof value !== 'string') return null
  const text = value.trim().slice(0, 240)
  return text || null
}

function hash(text) {
  let h = 0
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0
  return h
}
