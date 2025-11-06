# Cron Worker Script

This script runs scheduled cron jobs to call API endpoints on `https://sense-plus-live.vercel.app/`

## Prerequisites

- Node.js (v14 or higher)
- npm or yarn

## Installation

1. Install dependencies:
```bash
npm install
```

Or with yarn:
```bash
yarn install
```

## Usage

### Start the cron worker:
```bash
npm start
```

Or directly:
```bash
node cron-worker.js
```

### Test all endpoints once:
```bash
npm test
```

Or:
```bash
node cron-worker.js --test
```

## Scheduled Jobs

The worker runs the following cron jobs:

1. **Process Queue** - Every 2 minutes
   - Endpoint: `/api/process-queue`

2. **Clean Queue** - Every hour
   - Endpoint: `/api/clean-queue`

3. **Process Live Events** - Every 3 minutes
   - Endpoint: `/api/process-live-events`

4. **Initial Setup** - Every minute
   - Endpoint: `/api/cron/initial-setup`

5. **Hourly Beacon Update** - Every hour
   - Endpoint: `/api/cron/hourly-beacon-update`

## Environment Variables

- `BASE_URL` - Override the default base URL (default: `https://sense-plus-live.vercel.app`)
- `ENABLE_LOGS` - Enable/disable logging (default: `true`)

Example:
```bash
BASE_URL=https://custom-url.com node cron-worker.js
```

## Stopping the Worker

Press `Ctrl+C` to stop the worker gracefully.

## Features

- ✅ Colorful terminal output with timestamps
- ✅ Progress tracking for long-running requests
- ✅ Automatic retry on connection failure
- ✅ Extended timeouts for heavy processing endpoints
- ✅ Detailed error reporting
- ✅ Endpoint testing mode

