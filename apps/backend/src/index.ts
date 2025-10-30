// Load environment variables FIRST before any other imports
import dotenv from "dotenv";
dotenv.config();

// Debug: Log environment variables
console.log("🔍 Environment check:");
console.log("- NODE_ENV:", process.env.NODE_ENV);
console.log("- DATABASE_URL exists:", !!process.env.DATABASE_URL);
console.log("- PORT:", process.env.PORT);

// Now import everything else
import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";
import { setupSocketHandlers } from "./sockets";
import { apiRouter } from "./routes";
import { errorHandler } from "./middleware/errorHandler";
import { logger } from "./utils/logger";
import { db } from "./db";
import { sql } from "drizzle-orm";

const app = express();
const httpServer = createServer(app);

// Socket.IO setup
const io = new Server(httpServer, {
  cors: {
    origin: process.env.CORS_ORIGIN || "http://localhost:3000",
    credentials: true,
  },
});

// Socket.IO authentication middleware
import { socketAuthMiddleware } from "./middleware/socketAuth";
io.use(socketAuthMiddleware);

// Middleware
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || "http://localhost:3000",
    credentials: true,
  })
);
app.use(express.json());

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// API routes
app.use("/api", apiRouter);

// Error handling
app.use(errorHandler);

// Setup Socket.IO handlers
setupSocketHandlers(io);

// Test database connection
async function testDatabaseConnection() {
  try {
    await db.execute(sql`SELECT 1`);
    logger.info("✅ Database connection successful");
    return true;
  } catch (error: any) {
    logger.error("❌ Database connection failed:", {
      error: error.message,
      stack: error.stack,
    });
    return false;
  }
}

// Start server
const PORT = process.env.PORT || 3001;

async function startServer() {
  const dbConnected = await testDatabaseConnection();
  
  if (!dbConnected) {
    logger.warn("⚠️ Starting server without database connection");
  }

  httpServer.listen(PORT, () => {
    logger.info(`🚀 Server running on port ${PORT}`);
    logger.info(`📡 Socket.IO server ready`);
  });
}

startServer();

// Graceful shutdown
process.on("SIGTERM", () => {
  logger.info("SIGTERM signal received: closing HTTP server");
  httpServer.close(() => {
    logger.info("HTTP server closed");
    process.exit(0);
  });
});

export { io };
