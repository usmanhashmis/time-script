#!/usr/bin/env node

/**
 * Local Cron Worker
 *
 * Runs all Vercel cron jobs locally for development/testing
 * This simulates the production cron behavior on your local machine
 *
 * Usage: node cron-worker.js
 */

const cron = require("node-cron");
const axios = require("axios");

// Configuration
const BASE_URL = process.env.BASE_URL || "https://sense-plus-live.vercel.app";
const ENABLE_LOGS = process.env.ENABLE_LOGS !== "false";

// Color codes for terminal output
const colors = {
  reset: "\x1b[0m",
  bright: "\x1b[1m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
  blue: "\x1b[34m",
  cyan: "\x1b[36m",
};

/**
 * Log with timestamp and color
 */
function log(message, color = colors.cyan) {
  if (ENABLE_LOGS) {
    const timestamp = new Date().toLocaleString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    console.log(
      `${colors.bright}[${timestamp}]${colors.reset} ${color}${message}${colors.reset}`
    );
  }
}

/**
 * Call API endpoint
 */
async function callEndpoint(path, name) {
  const url = `${BASE_URL}${path}`;
  const startTime = Date.now();
  let progressInterval; // Define outside try-catch for proper cleanup

  // Increase timeout for heavy processing endpoints
  const isHeavyEndpoint =
    path.includes("process-live-events") ||
    path.includes("process-queue") ||
    path.includes("process-calculation-queue");

  const timeoutDuration = isHeavyEndpoint ? 300000 : 120000; // 5 minutes for heavy, 2 minutes for others

  try {
    log(`🚀 Starting: ${name}`, colors.blue);
    if (isHeavyEndpoint) {
      log(`   ⏱️  Using extended timeout (5 minutes)`, colors.cyan);
    }

    // Show progress for long-running requests
    if (isHeavyEndpoint) {
      progressInterval = setInterval(() => {
        const elapsed = Math.round((Date.now() - startTime) / 1000);
        log(`   ⏳ Still processing... ${elapsed}s elapsed`, colors.yellow);
      }, 30000); // Every 30 seconds
    }

    const response = await axios.get(url, {
      timeout: timeoutDuration,
      headers: {
        "User-Agent": "CronWorker/1.0",
        "X-Cron-Worker": "true",
      },
      maxRedirects: 5,
      validateStatus: (status) => status >= 200 && status < 500, // Accept 2xx, 3xx, 4xx
    });

    // Clear progress interval
    if (progressInterval) {
      clearInterval(progressInterval);
    }

    const duration = Date.now() - startTime;

    if (response.status >= 200 && response.status < 300) {
      log(`✅ Success: ${name} (${duration}ms)`, colors.green);
      // Log response summary if available
      if (response.data) {
        const data = response.data;
        if (data.message) {
          log(`   📝 ${data.message}`, colors.cyan);
        }
        if (data.status) {
          log(`   📊 Status: ${JSON.stringify(data.status)}`, colors.cyan);
        }
      }
    } else if (response.status >= 300 && response.status < 400) {
      log(
        `⚠️  Redirect: ${name} (${response.status}) - ${duration}ms`,
        colors.yellow
      );
    } else {
      log(
        `⚠️  Warning: ${name} returned status ${response.status} (${duration}ms)`,
        colors.yellow
      );
      if (response.data) {
        log(
          `   📋 Response: ${JSON.stringify(response.data).substring(0, 200)}`,
          colors.yellow
        );
      }
    }

    return { success: true, duration };
  } catch (error) {
    // Clear progress interval on error
    if (progressInterval) {
      clearInterval(progressInterval);
    }

    const duration = Date.now() - startTime;

    if (error.code === "ECONNREFUSED") {
      log(`❌ Error: ${name} - Server not running at ${BASE_URL}`, colors.red);
    } else if (error.code === "ETIMEDOUT") {
      log(`❌ Error: ${name} - Request timeout (${duration}ms)`, colors.red);
    } else {
      log(`❌ Error: ${name} - ${error.message}`, colors.red);
      if (error.response?.data) {
        log(
          `   📋 Details: ${JSON.stringify(error.response.data)}`,
          colors.red
        );
      }
    }

    return { success: false, duration, error: error.message };
  }
}

/**
 * Setup cron jobs based on vercel.json configuration
 */
function setupCronJobs() {
  log("🎯 Setting up cron jobs...", colors.bright);
  log(`📍 Base URL: ${BASE_URL}`, colors.bright);
  log("", colors.reset);

  // Job 1: Process Queue - Every 2 minutes
  cron.schedule("*/2 * * * *", () => {
    callEndpoint("/api/process-queue", "Process Queue");
  });
  log("⏰ Scheduled: Process Queue (every 2 minutes)", colors.green);

  // Job 2: Clean Queue - Every hour
  cron.schedule("0 * * * *", () => {
    callEndpoint("/api/clean-queue", "Clean Queue");
  });
  log("⏰ Scheduled: Clean Queue (every hour)", colors.green);

  // Job 3: Process Live Events - Every 3 minutes
  cron.schedule("*/3 * * * *", () => {
    callEndpoint("/api/process-live-events", "Process Live Events");
  });
  log("⏰ Scheduled: Process Live Events (every 3 minutes)", colors.green);

  // Job 4: Initial Setup - Every minute
  cron.schedule("* * * * *", () => {
    callEndpoint("/api/cron/initial-setup", "Initial Setup");
  });
  log("⏰ Scheduled: Initial Setup (every minute)", colors.green);

  // Job 5: Hourly Beacon Update - Every hour
  cron.schedule("0 * * * *", () => {
    callEndpoint("/api/cron/hourly-beacon-update", "Hourly Beacon Update");
  });
  log("⏰ Scheduled: Hourly Beacon Update (every hour)", colors.green);

  log("", colors.reset);
  log("✅ All cron jobs scheduled successfully!", colors.bright + colors.green);
  log("👀 Watching for scheduled tasks...", colors.cyan);
  log("", colors.reset);
}

/**
 * Test all endpoints once on startup
 */
async function testEndpoints() {
  log("🔍 Testing all endpoints...", colors.bright);
  log("", colors.reset);

  const endpoints = [
    { path: "/api/process-queue", name: "Process Queue" },
    { path: "/api/clean-queue", name: "Clean Queue" },
    { path: "/api/process-live-events", name: "Process Live Events" },
    { path: "/api/cron/initial-setup", name: "Initial Setup" },
    { path: "/api/cron/hourly-beacon-update", name: "Hourly Beacon Update" },
  ];

  const results = [];

  for (const endpoint of endpoints) {
    const result = await callEndpoint(endpoint.path, endpoint.name);
    results.push({ ...endpoint, ...result });
    // Wait 2 seconds between requests to avoid overwhelming the server
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }

  log("", colors.reset);
  log("📊 Test Summary:", colors.bright);

  const successful = results.filter((r) => r.success).length;
  const failed = results.filter((r) => !r.success).length;

  log(`   ✅ Successful: ${successful}`, colors.green);
  log(`   ❌ Failed: ${failed}`, failed > 0 ? colors.red : colors.green);

  const avgDuration = Math.round(
    results.reduce((sum, r) => sum + r.duration, 0) / results.length
  );
  log(`   ⏱️  Average Duration: ${avgDuration}ms`, colors.cyan);
  log("", colors.reset);
}

/**
 * Main entry point
 */
async function main() {
  console.clear();
  log("═══════════════════════════════════════════════════", colors.bright);
  log(
    "        🤖 Cron Worker - Production Mode         ",
    colors.bright + colors.green
  );
  log("═══════════════════════════════════════════════════", colors.bright);
  log("", colors.reset);

  // Check if server is running
  log(`🔍 Checking server connection at ${BASE_URL}...`, colors.cyan);

  let retries = 3;
  let connected = false;

  while (retries > 0 && !connected) {
    try {
      const response = await axios.get(BASE_URL, {
        timeout: 10000,
        validateStatus: () => true, // Accept any status code
      });
      log(`✅ Server is running! (Status: ${response.status})`, colors.green);
      connected = true;
    } catch (error) {
      retries--;
      if (retries > 0) {
        log(
          `⚠️  Connection attempt failed, retrying... (${retries} attempts left)`,
          colors.yellow
        );
        await new Promise((resolve) => setTimeout(resolve, 2000));
      } else {
        log(`❌ Error: Cannot connect to ${BASE_URL}`, colors.red);
        log(`   Error Details: ${error.message}`, colors.red);
        log(``, colors.reset);
        log(`   Possible issues:`, colors.yellow);
        log(`   1. Server is down or unreachable`, colors.yellow);
        log(`   2. Network connection issues`, colors.yellow);
        log(`   3. Server URL is incorrect`, colors.yellow);
        log(``, colors.reset);
        process.exit(1);
      }
    }
  }

  log(``, colors.reset);

  // Test all endpoints first
  const shouldTest =
    process.argv.includes("--test") || process.argv.includes("-t");

  if (shouldTest) {
    await testEndpoints();
  }

  // Setup cron jobs
  setupCronJobs();

  // Keep the process alive
  process.on("SIGINT", () => {
    log("", colors.reset);
    log("👋 Shutting down cron worker...", colors.yellow);
    log("✅ All cron jobs stopped", colors.green);
    process.exit(0);
  });
}

// Run the worker
main().catch((error) => {
  log(`❌ Fatal Error: ${error.message}`, colors.red);
  console.error(error);
  process.exit(1);
});

