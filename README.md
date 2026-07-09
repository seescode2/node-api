# Network Tools API

An Express API for running common networking diagnostics from HTTP endpoints.

## Setup

```bash
npm install
npm start
```

The server listens on `PORT` when set, or port `3000` by default.

## Endpoints

### `GET /health`

Returns service health.

### `POST /api/ping`

Runs `ping` against a host.

```json
{
  "host": "example.com",
  "count": 4,
  "timeoutMs": 10000
}
```

### `POST /api/tracert`

Runs `tracert` on Windows or `traceroute` on Unix-like systems.

```json
{
  "host": "example.com",
  "maxHops": 30,
  "timeoutMs": 10000
}
```

### `POST /api/dns`

Resolves DNS records. Supported types are `A`, `AAAA`, `CNAME`, `MX`, `NS`, `PTR`, `SOA`, `SRV`, and `TXT`.

```json
{
  "host": "example.com",
  "type": "A"
}
```

### `POST /api/socket`

Checks whether a TCP socket can be opened.

```json
{
  "host": "example.com",
  "port": 443,
  "timeoutMs": 5000
}
```

## Safety

The API validates hosts, numeric ranges, and uses `execFile` instead of a shell for command-based diagnostics to reduce command-injection risk.
