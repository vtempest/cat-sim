# Cat Simulator

A lightweight browser cat-petting simulator, packaged as a Cloudflare Worker with static assets and a Durable Object lobby for presence, votes, pet counts, and chat.

## Develop

```bash
npm install
npm run dev
```

## Deploy

```bash
npm run deploy
```

The Worker serves files from `public/` and handles `/cat-room` (+ `/cat-room/chat`) through the `CatRoom` Durable Object.
