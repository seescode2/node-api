const { execFile } = require('node:child_process');
const dns = require('node:dns').promises;
const net = require('node:net');
const os = require('node:os');

const DEFAULT_TIMEOUT_MS = 10000;
const MAX_TIMEOUT_MS = 30000;
const MAX_COUNT = 10;
const MAX_HOPS = 64;
const DNS_TYPES = new Set(['A', 'AAAA', 'CNAME', 'MX', 'NS', 'PTR', 'SOA', 'SRV', 'TXT']);
const HOST_PATTERN = /^[a-zA-Z0-9_.:-]+$/;

function validateHost(host) {
  if (typeof host !== 'string' || host.trim().length === 0) {
    throw Object.assign(new Error('host is required'), { statusCode: 400 });
  }

  const normalized = host.trim();
  if (normalized.length > 253 || !HOST_PATTERN.test(normalized)) {
    throw Object.assign(new Error('host contains invalid characters'), { statusCode: 400 });
  }

  return normalized;
}

function integerInRange(value, fallback, min, max, fieldName) {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw Object.assign(new Error(`${fieldName} must be an integer between ${min} and ${max}`), { statusCode: 400 });
  }

  return parsed;
}

function runCommand(command, args, timeoutMs = DEFAULT_TIMEOUT_MS) {
  return new Promise((resolve) => {
    execFile(command, args, { timeout: timeoutMs, windowsHide: true }, (error, stdout, stderr) => {
      resolve({
        command,
        args,
        exitCode: typeof error?.code === 'number' ? error.code : 0,
        timedOut: Boolean(error?.killed),
        stdout: stdout.trim(),
        stderr: stderr.trim(),
      });
    });
  });
}

async function ping({ host, count = 4, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const target = validateHost(host);
  const safeCount = integerInRange(count, 4, 1, MAX_COUNT, 'count');
  const safeTimeout = integerInRange(timeoutMs, DEFAULT_TIMEOUT_MS, 1000, MAX_TIMEOUT_MS, 'timeoutMs');

  const platform = os.platform();
  const args = platform === 'win32'
    ? ['-n', String(safeCount), '-w', String(safeTimeout), target]
    : ['-c', String(safeCount), '-W', String(Math.ceil(safeTimeout / 1000)), target];

  return runCommand('ping', args, safeTimeout + 1000);
}

async function traceRoute({ host, maxHops = 30, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const target = validateHost(host);
  const safeMaxHops = integerInRange(maxHops, 30, 1, MAX_HOPS, 'maxHops');
  const safeTimeout = integerInRange(timeoutMs, DEFAULT_TIMEOUT_MS, 1000, MAX_TIMEOUT_MS, 'timeoutMs');

  const platform = os.platform();
  const command = platform === 'win32' ? 'tracert' : 'traceroute';
  const args = platform === 'win32'
    ? ['-h', String(safeMaxHops), target]
    : ['-m', String(safeMaxHops), target];

  return runCommand(command, args, safeTimeout);
}

async function dnsLookup({ host, type = 'A' } = {}) {
  const target = validateHost(host);
  const recordType = String(type || 'A').toUpperCase();

  if (!DNS_TYPES.has(recordType)) {
    throw Object.assign(new Error(`type must be one of: ${Array.from(DNS_TYPES).join(', ')}`), { statusCode: 400 });
  }

  const records = await dns.resolve(target, recordType);
  return { host: target, type: recordType, records };
}

async function socketCheck({ host, port, timeoutMs = 5000 } = {}) {
  const target = validateHost(host);
  const safePort = integerInRange(port, undefined, 1, 65535, 'port');
  const safeTimeout = integerInRange(timeoutMs, 5000, 1000, MAX_TIMEOUT_MS, 'timeoutMs');

  return new Promise((resolve) => {
    const startedAt = Date.now();
    const socket = net.createConnection({ host: target, port: safePort, timeout: safeTimeout });
    let settled = false;

    const finish = (status, error) => {
      if (settled) {
        return;
      }

      settled = true;
      socket.destroy();
      resolve({
        host: target,
        port: safePort,
        reachable: status === 'open',
        status,
        latencyMs: Date.now() - startedAt,
        error: error ? error.message : undefined,
      });
    };

    socket.once('connect', () => finish('open'));
    socket.once('timeout', () => finish('timeout', new Error('connection timed out')));
    socket.once('error', (error) => finish('closed', error));
  });
}

module.exports = {
  dnsLookup,
  ping,
  socketCheck,
  traceRoute,
  validateHost,
};
