import "server-only";
import postgres from "postgres";

let client: ReturnType<typeof postgres> | undefined;

export class ReportingConfigurationError extends Error {
  constructor() {
    super("The server reporting connection is not configured.");
    this.name = "ReportingConfigurationError";
  }
}

export function getReportingSql() {
  if (client) return client;
  const parsed = getReportingConnection();
  client = postgres(parsed.toString(), {
    ssl: { rejectUnauthorized: true },
    prepare: false,
    max: 5,
    connect_timeout: 8,
    idle_timeout: 20,
    connection: { application_name: "suruchi_reporting" },
  });
  return client;
}

function getReportingConnection() {
  try {
    const value = process.env.TALLY_REPORTING_DATABASE_URL;
    if (!value) throw new ReportingConfigurationError();
    const url = new URL(value);
    const role = decodeURIComponent(url.username).split(".")[0];
    if (!["postgres:", "postgresql:"].includes(url.protocol) || role !== "suruchi_report_reader" ||
        !url.password || !url.hostname || url.pathname.length < 2 || url.search || url.hash) {
      throw new ReportingConfigurationError();
    }
    return url;
  } catch {
    throw new ReportingConfigurationError();
  }
}
