// This project can be connected to Redis in two different ways depending
// on how the integration was set up in Vercel:
//   - REDIS_URL: a standard redis:// or rediss:// connection string (TCP)
//   - UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN (or the KV_REST_API_*
//     equivalents): Upstash's HTTP REST API
// We support both so this keeps working regardless of which one Vercel gave you.

let restClient = null;
let tcpClient = null;

function getRestClient(){
  if(restClient) return restClient;
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if(!url || !token) return null;
  const { Redis } = require('@upstash/redis');
  restClient = new Redis({ url, token });
  return restClient;
}

function getTcpClient(){
  if(tcpClient) return tcpClient;
  const url = process.env.REDIS_URL;
  if(!url) return null;
  const IORedis = require('ioredis');
  tcpClient = new IORedis(url, { maxRetriesPerRequest: 3 });
  tcpClient.on('error', (e) => console.error('redis connection error', e));
  return tcpClient;
}

async function redisGet(key){
  const rest = getRestClient();
  if(rest) return await rest.get(key);
  const tcp = getTcpClient();
  if(tcp){
    const raw = await tcp.get(key);
    return raw ? JSON.parse(raw) : null;
  }
  throw new Error('No Redis credentials found. Set REDIS_URL, or UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN.');
}

async function redisSet(key, value){
  const rest = getRestClient();
  if(rest){ await rest.set(key, value); return; }
  const tcp = getTcpClient();
  if(tcp){ await tcp.set(key, JSON.stringify(value)); return; }
  throw new Error('No Redis credentials found. Set REDIS_URL, or UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN.');
}

const CODE_RE = /^[A-Z0-9]{4,10}$/;

module.exports = async (req, res) => {
  const code = String(req.query.code || '').toUpperCase();

  if (!CODE_RE.test(code)) {
    res.status(400).json({ error: 'Invalid tab code' });
    return;
  }

  const key = `tally:group:${code}`;

  try {
    if (req.method === 'GET') {
      const data = await redisGet(key);
      if (!data) {
        res.status(404).json({ error: 'not found' });
        return;
      }
      res.status(200).json(data);
      return;
    }

    if (req.method === 'POST' || req.method === 'PUT') {
      let body = req.body;
      if (typeof body === 'string') {
        try { body = JSON.parse(body); } catch (e) { body = null; }
      }
      if (!body || !body.meta || !Array.isArray(body.members) ||
          !Array.isArray(body.expenses) || !Array.isArray(body.payments)) {
        res.status(400).json({ error: 'Invalid group payload' });
        return;
      }
      await redisSet(key, body);
      res.status(200).json({ ok: true });
      return;
    }

    res.setHeader('Allow', 'GET, POST, PUT');
    res.status(405).json({ error: 'method not allowed' });
  } catch (err) {
    console.error('tally api error', err);
    res.status(500).json({ error: err.message || 'storage error' });
  }
};
