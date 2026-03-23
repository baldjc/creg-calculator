import app from "./app";
import { logger } from "./lib/logger";

const REQUIRED_ENV = ["PORT", "DATABASE_URL", "SESSION_SECRET"];
const OPTIONAL_ENV = ["SENDGRID_API_KEY", "FUB_API_KEY"];

for (const key of REQUIRED_ENV) {
  if (!process.env[key]) {
    logger.fatal({ key }, `Required environment variable "${key}" is missing`);
    process.exit(1);
  }
}

for (const key of OPTIONAL_ENV) {
  if (!process.env[key]) {
    logger.warn({ key }, `Optional environment variable "${key}" is not set — related features will be disabled`);
  }
}

const rawPort = process.env["PORT"]!;
const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  logger.fatal({ rawPort }, "Invalid PORT value");
  process.exit(1);
}

process.on("unhandledRejection", (reason) => {
  logger.error({ reason }, "Unhandled promise rejection");
});

process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "Uncaught exception — shutting down");
  process.exit(1);
});

app.listen(port, () => {
  logger.info({ port, env: process.env["NODE_ENV"] ?? "development" }, "Server listening");
});
