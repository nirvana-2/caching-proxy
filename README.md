A lightweight Node.js proxy server that forwards requests to any URL and caches GET responses in memory.

Super useful when you want to avoid hitting the same API repeatedly during development or testing.

### Features

- Simple proxy using `?url=` query parameter
- In-memory caching for GET requests (fast second requests)
- Shows whether response came from cache using `X-Cache: HIT` / `X-Cache: MISS`
- Automatically adds a `cache` field in JSON responses ("HIT" or "MISS")
- Works with JSON, text, and other response types
- Clean and minimal code
