import { Socket } from "socket.io";
import { db, users } from "../db";
import { eq } from "drizzle-orm";
import { logger } from "../utils/logger";

interface SocketAuthData {
  farcaster_id: string;
  wallet_address: string;
}

/**
 * Socket.IO middleware for Farcaster authentication
 * Expects auth data in socket.handshake.auth containing:
 * - farcaster_id: User's Farcaster ID
 * - wallet_address: User's wallet address
 */
export async function socketAuthMiddleware(
  socket: Socket,
  next: (err?: Error) => void
) {
  try {
    const auth = socket.handshake.auth as SocketAuthData;

    // Validate auth data
    if (!auth || !auth.farcaster_id || !auth.wallet_address) {
      logger.warn(`Socket connection rejected: Missing auth data`);
      return next(new Error("Authentication required"));
    }

    const walletAddress = auth.wallet_address.toLowerCase();

    // Find or create user in database
    let [user] = await db
      .select()
      .from(users)
      .where(eq(users.farcaster_id, auth.farcaster_id));

    if (!user) {
      // Create new user if doesn't exist
      [user] = await db
        .insert(users)
        .values({
          farcaster_id: auth.farcaster_id,
          wallet_address: walletAddress,
        })
        .returning();

      logger.info(`New user created: ${user.id} (Farcaster: ${auth.farcaster_id})`);
    } else {
      // Update wallet address if changed
      if (user.wallet_address !== walletAddress) {
        [user] = await db
          .update(users)
          .set({
            wallet_address: walletAddress,
            updated_at: new Date(),
          })
          .where(eq(users.id, user.id))
          .returning();

        logger.info(`User wallet updated: ${user.id}`);
      }
    }

    // Attach user data to socket
    (socket as any).userId = user.id;
    (socket as any).farcasterID = user.farcaster_id;
    (socket as any).walletAddress = walletAddress;

    logger.info(`Socket authenticated: ${socket.id} (User: ${user.id})`);
    next();
  } catch (error) {
    logger.error("Socket authentication error:", error);
    next(new Error("Authentication failed"));
  }
}
