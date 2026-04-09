/**
 * src/server.js - Caching Proxy Server
 * 
 * Features:
 * 1. Built-in fetch API usage.
 * 2. SSL/TLS workaround for development environments.
 * 3. Detailed error logging for easier debugging.
 * 4. In-memory MD5-based caching for GET requests.
 * 5. JSON body injection for cache status ("cache": "HIT/MISS").
 * 6. URL validation and header cleaning.
 */

const express = require('express');
const crypto = require('crypto');
const https = require('https');

// Initialize Express app
const app = express();
app.use(express.json());

// Simple in-memory cache store
const cacheStore = new Map();

/**
 * Generate an MD5 hash of the URL to use as a cache key.
 */
function generateKey(url) {
  return crypto.createHash('md5').update(url).digest('hex');
}

/**
 * Validate that the URL is properly formatted and uses HTTP/HTTPS.
 */
function isValidUrl(url) {
  try {
    const parsed = new URL(url);
    return ['http:', 'https:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}

/**
 * SSL Workaround for Development.
 * 
 * Note: Node's built-in fetch (undici) does not use the standard https.Agent.
 * Setting NODE_TLS_REJECT_UNAUTHORIZED=0 is the cleanest global workaround for native fetch in dev.
 */
if (process.env.NODE_ENV !== 'production') {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
}

const httpsAgent = new https.Agent({
  rejectUnauthorized: false
});

/**
 * Main Proxy Handler
 */
app.all('/', async (req, res) => {
  const targetUrl = req.query.url;

  // 1. URL Validation
  if (!targetUrl) {
    return res.status(400).json({ error: 'Missing "url" query parameter' });
  }

  if (!isValidUrl(targetUrl)) {
    return res.status(400).json({ error: 'Invalid URL. Must start with http or https.' });
  }

  const cacheKey = generateKey(targetUrl);

  // 2. Cache HIT Logic (GET only)
  if (req.method === 'GET' && cacheStore.has(cacheKey)) {
    const cached = cacheStore.get(cacheKey);
    res.setHeader('X-Cache', 'HIT');

    // Set original headers back
    Object.entries(cached.headers).forEach(([key, value]) => {
      res.setHeader(key, value);
    });

    try {
      // Inject cache status into JSON
      const jsonData = JSON.parse(cached.body.toString());
      if (Array.isArray(jsonData)) {
        jsonData.forEach(item => { if (item && typeof item === 'object') item.cache = 'HIT'; });
      } else if (typeof jsonData === 'object' && jsonData !== null) {
        jsonData.cache = 'HIT';
      }
      return res.status(cached.status).json(jsonData);
    } catch {
      return res.status(cached.status).send(cached.body);
    }
  }

  // 3. Forward Request (Cache MISS)
  try {
    // Clean headers before forwarding
    const headers = { ...req.headers };
    delete headers.host;
    delete headers['content-length'];
    delete headers['connection'];

    const fetchOptions = {
      method: req.method,
      headers: headers,
    };

    // Include body for non-GET methods
    if (!['GET', 'HEAD'].includes(req.method) && req.body) {
      fetchOptions.body = JSON.stringify(req.body);
      fetchOptions.headers['content-type'] = 'application/json';
    }

    const response = await fetch(targetUrl, fetchOptions);
    const data = await response.arrayBuffer();
    const bodyBuffer = Buffer.from(data);

    // Prepare response headers
    const resHeaders = {};
    response.headers.forEach((value, key) => {
      // Don't forward transfer-encoding or high-level hop-by-hop headers
      if (!['transfer-encoding', 'connection', 'keep-alive'].includes(key.toLowerCase())) {
        resHeaders[key] = value;
        res.setHeader(key, value);
      }
    });

    res.setHeader('X-Cache', 'MISS');

    let finalBody = bodyBuffer;

    // 4. JSON Injection for MISS
    try {
      const bodyStr = bodyBuffer.toString();
      const jsonData = JSON.parse(bodyStr);
      if (Array.isArray(jsonData)) {
        jsonData.forEach(item => { if (item && typeof item === 'object') item.cache = 'MISS'; });
      } else if (typeof jsonData === 'object' && jsonData !== null) {
        jsonData.cache = 'MISS';
      }
      finalBody = JSON.stringify(jsonData);
      res.setHeader('Content-Type', 'application/json');
    } catch {
      // Not JSON, continue with original body
    }

    res.status(response.status).send(finalBody);

    // 5. Cache the response (GET 200 OK only)
    if (req.method === 'GET' && response.status === 200) {
      cacheStore.set(cacheKey, {
        status: response.status,
        headers: resHeaders,
        body: bodyBuffer // Store original buffer to allow future modifications
      });
    }

  } catch (err) {
    // 6. Detailed Error Logging
    console.error('\n❌ [PROXY ERROR]');
    console.error('Target URL :', targetUrl);
    console.error('Method     :', req.method);
    console.error('Error Name :', err.name);
    console.error('Message    :', err.message);
    console.error('Code       :', err.code || 'N/A');
    console.error('Stack      :\n', err.stack);
    console.error('----------------------------\n');

    res.status(500).json({
      error: 'Failed to fetch target URL',
      details: err.message,
      target: targetUrl,
      type: err.name
    });
  }
});

/**
 * Start the server
 */
function startServer(port = 3000, origin = null) {
  const finalPort = port || process.env.PORT || 3000;
  app.listen(finalPort, () => {
    console.log(`🚀 Proxy server running at http://localhost:${finalPort}`);
    if (origin) console.log(`🔗 Default Origin: ${origin}`);
    console.log(`Example: http://localhost:${finalPort}/?url=https://jsonplaceholder.typicode.com/posts`);
  });
}

// Export for CLI usage
module.exports = { startServer, app };

// Self-start if run directly
if (require.main === module) {
  startServer();
}