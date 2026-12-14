/**
 * Environment configuration validator and loader
 * Validates required environment variables on startup
 */

const requiredEnvVars = ["DATABASE_URL", "ALLOWED_ORIGINS"];

const optionalEnvVars = {
  NODE_ENV: "development",
};

export function validateEnv() {
  const missing = [];

  for (const varName of requiredEnvVars) {
    if (!process.env[varName]) {
      missing.push(varName);
    }
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}\n` +
        `Please check your .env file and ensure all required variables are set.`,
    );
  }
}

export const config = {
  port: parseInt(
    process.env.PORT || process.env.SERVER_PORT || optionalEnvVars.PORT,
    10,
  ),

  database: {
    connectionString: process.env.DATABASE_URL,
  },

  cors: {
    allowedOrigins: process.env.ALLOWED_ORIGINS
      ? process.env.ALLOWED_ORIGINS.split(",").map((o) => o.trim())
      : ["http://localhost:3000"],
  },

  openai: {
    apiKey: process.env.OPENAI_API_KEY || "",
    model: process.env.OPENAI_MODEL || "gpt-3.5-turbo",
    temperature: parseFloat(process.env.OPENAI_TEMPERATURE || "0.4"),
    maxTokens: parseInt(process.env.OPENAI_MAX_TOKENS || "500", 10),
    timeout: parseInt(process.env.OPENAI_TIMEOUT || "15000", 10), // 15 seconds
  },

  nodeEnv: process.env.NODE_ENV || optionalEnvVars.NODE_ENV,

  isDevelopment: () => config.nodeEnv === "development",
  isProduction: () => config.nodeEnv === "production",
};
