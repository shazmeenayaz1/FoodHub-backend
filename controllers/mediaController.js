import crypto from 'crypto';
import fs from 'fs';
import fsp from 'fs/promises';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import Banner from '../models/Banner.js';
import Category from '../models/Category.js';
import Product from '../models/Product.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CACHE_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'foodhub-cache')
  : path.join(__dirname, '..', 'public', 'cache');
const ALLOWED_HOSTS = new Set(['images.unsplash.com', 'res.cloudinary.com']);
const ALLOWED_WIDTHS = [200, 400, 720];

const inFlight = new Map();

const normalizeWidth = (raw) => {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return 400;
  for (const w of ALLOWED_WIDTHS) {
    if (num <= w) return w;
  }
  return 720;
};

export const buildOptimizedRemoteUrl = (rawUrl, width = 400) => {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  if (!ALLOWED_HOSTS.has(parsed.hostname)) return null;

  const w = normalizeWidth(width);

  if (parsed.hostname === 'images.unsplash.com' && parsed.pathname.includes('/photo-')) {
    const idMatch = parsed.pathname.match(/\/(photo-[^/?]+)/);
    if (idMatch) {
      const q = w >= 720 ? 72 : 65;
      return `https://images.unsplash.com/${idMatch[1]}?w=${w}&q=${q}&fm=jpg&fit=crop`;
    }
  }

  if (parsed.hostname === 'res.cloudinary.com' && parsed.pathname.includes('/image/upload/')) {
    let url = rawUrl.startsWith('http://') ? rawUrl.replace('http://', 'https://') : rawUrl;
    const marker = '/image/upload/';
    const idx = url.indexOf(marker) + marker.length;
    const rest = url.slice(idx);
    const alreadyTransformed = /^f_auto,q_auto[^/]*\//.test(rest) || /^w_\d+/.test(rest);
    if (!alreadyTransformed) {
      const qParam = w >= 720 ? 'q_auto:good' : 'q_auto:eco';
      url = `${url.slice(0, idx)}f_auto,${qParam},w_${w}/${rest}`;
    }
    return url;
  }

  return parsed.toString();
};

const getCachePaths = (optimizedUrl) => {
  const hash = crypto.createHash('sha256').update(optimizedUrl).digest('hex');
  return {
    dataPath: path.join(CACHE_DIR, `${hash}.bin`),
    metaPath: path.join(CACHE_DIR, `${hash}.json`),
  };
};

const ensureCached = async (optimizedUrl) => {
  const { dataPath, metaPath } = getCachePaths(optimizedUrl);

  if (fs.existsSync(dataPath) && fs.existsSync(metaPath)) {
    const meta = JSON.parse(await fsp.readFile(metaPath, 'utf8'));
    return { dataPath, contentType: meta.contentType || 'image/jpeg' };
  }

  if (inFlight.has(optimizedUrl)) {
    return inFlight.get(optimizedUrl);
  }

  const job = (async () => {
    await fsp.mkdir(CACHE_DIR, { recursive: true });
    const response = await fetch(optimizedUrl, {
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      throw new Error(`Upstream image fetch failed (${response.status})`);
    }
    const contentType = response.headers.get('content-type') || 'image/jpeg';
    const buffer = Buffer.from(await response.arrayBuffer());
    await fsp.writeFile(dataPath, buffer);
    await fsp.writeFile(metaPath, JSON.stringify({ contentType }));
    return { dataPath, contentType };
  })();

  inFlight.set(optimizedUrl, job);
  try {
    return await job;
  } finally {
    inFlight.delete(optimizedUrl);
  }
};

export const getCachedMedia = async (req, res) => {
  try {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const width = normalizeWidth(req.query.w);
    const optimizedUrl = buildOptimizedRemoteUrl(rawUrl, width);

    if (!optimizedUrl) {
      return res.status(400).json({ success: false, message: 'Invalid or unsupported image URL' });
    }

    const { dataPath, contentType } = await ensureCached(optimizedUrl);

    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    return res.sendFile(dataPath);
  } catch (error) {
    // Fallback to redirect to original CDN if local fetch fails
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const optimizedUrl = buildOptimizedRemoteUrl(rawUrl, req.query.w);
    if (optimizedUrl) {
      return res.redirect(302, optimizedUrl);
    }
    return res.status(502).json({ success: false, message: error.message });
  }
};

export const warmImageCache = async () => {
  try {
    const [banners, categories, products] = await Promise.all([
      Banner.find().select('image').lean(),
      Category.find().select('image').lean(),
      Product.find().select('images').lean(),
    ]);

    const targets = new Set();
    for (const b of banners) {
      if (b.image) {
        const u = buildOptimizedRemoteUrl(b.image, 720);
        if (u) targets.add(u);
      }
    }
    for (const c of categories) {
      if (c.image) {
        const u = buildOptimizedRemoteUrl(c.image, 400);
        if (u) targets.add(u);
      }
    }
    for (const p of products) {
      const img = p.images?.[0];
      if (img) {
        const uCard = buildOptimizedRemoteUrl(img, 400);
        if (uCard) targets.add(uCard);
      }
    }

    const list = Array.from(targets);
    const CONCURRENCY = 5;
    for (let i = 0; i < list.length; i += CONCURRENCY) {
      await Promise.allSettled(list.slice(i, i + CONCURRENCY).map((u) => ensureCached(u)));
    }
    console.log(`Image cache warmed (${list.length} assets)`);
  } catch (error) {
    console.warn('Image cache warmup skipped:', error.message);
  }
};
