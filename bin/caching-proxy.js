#!/usr/bin/env node

const { Command } = require('commander');
const { startServer } = require('../src/server');
const cache = require('../src/cache');

const program = new Command();

program
  .name('caching-proxy')
  .description('CLI tool to start a caching proxy server')
  .version('1.0.0')
  .option('--port <number>', 'Port on which the proxy server will run')
  .option('--origin <url>', 'Origin server URL')
  .option('--clear-cache', 'Clear the cache');

program.parse(process.argv);
const options = program.opts();

// Debug log to verify arguments
console.log('Parsed options:', options);

if (options.clearCache) {
  cache.clear();
  process.exit(0);
}

if (!options.port || !options.origin) {
  console.error('❌ Error: --port and --origin are required.');
  process.exit(1);
}

// Start the server
startServer(parseInt(options.port, 10), options.origin);