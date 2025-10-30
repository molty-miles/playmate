import { Router, type Router as ExpressRouter } from "express";
import { db, users, games, leaderboard } from "../db";
import { eq, desc, or, inArray } from "drizzle-orm";
import { SignatureService } from "../services/SignatureService";
import { AppError } from "../middleware/errorHandler";

export const apiRouter: ExpressRouter = Router();

const signatureService = new SignatureService();

// Helper function to convert bigints to strings for JSON serialization
function serializeBigInts(obj: any): any {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === "bigint") return obj.toString();
  if (Array.isArray(obj)) return obj.map(serializeBigInts);
  if (typeof obj === "object") {
    const serialized: any = {};
    for (const key in obj) {
      serialized[key] = serializeBigInts(obj[key]);
    }
    return serialized;
  }
  return obj;
}

/**
 * Create or get user
 */
apiRouter.post("/users", async (req, res, next) => {
  try {
    const { farcaster_id, wallet_address } = req.body;

    if (!farcaster_id || !wallet_address) {
      throw new AppError(400, "farcaster_id and wallet_address required");
    }

    const walletAddress = wallet_address.toLowerCase();

    // Check if user exists
    let [user] = await db
      .select()
      .from(users)
      .where(eq(users.farcaster_id, farcaster_id));

    if (!user) {
      // Create new user
      [user] = await db
        .insert(users)
        .values({
          farcaster_id,
          wallet_address: walletAddress,
        })
        .returning();
    } else {
      // Update wallet address if changed
      if (user.wallet_address !== walletAddress) {
        [user] = await db
          .update(users)
          .set({ wallet_address: walletAddress, updated_at: new Date() })
          .where(eq(users.id, user.id))
          .returning();
      }
    }

    res.json({ success: true, data: serializeBigInts(user) });
  } catch (error) {
    next(error);
  }
});

/**
 * Get user stats by wallet address
 */
apiRouter.get("/users/:address/stats", async (req, res, next) => {
  try {
    const { address } = req.params;

    if (!address) {
      throw new AppError(400, "Wallet address is required");
    }

    // Find user by wallet address
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.wallet_address, address.toLowerCase()));

    if (!user) {
      // Return empty stats for new users
      return res.json({
        success: true,
        data: {
          totalGames: 0,
          totalWins: 0,
          totalLosses: 0,
          winRate: 0,
          totalEarned: 0,
          recentGames: [],
        },
      });
    }

    // Get recent competitive games (exclude free play)
    const recentGames = await db
      .select()
      .from(games)
      .where(eq(games.player1_id, user.id))
      .orderBy(desc(games.created_at))
      .limit(10);

    // Filter out free play games from stats
    const competitiveGames = recentGames.filter(game => game.game_mode !== "free_play");

    const totalGames = user.total_games;
    const totalWins = user.total_wins;
    const totalLosses = totalGames - totalWins;
    const winRate = totalGames > 0 ? (totalWins / totalGames) * 100 : 0;

    res.json({
      success: true,
      data: serializeBigInts({
        totalGames,
        totalWins,
        totalLosses,
        winRate,
        totalEarned: Number(user.total_earned) / 1_000_000, // Convert to USDC
        recentGames: competitiveGames,
      }),
    });
  } catch (error: any) {
    console.error("Error fetching user stats:", error);
    next(error);
  }
});

/**
 * Get user dashboard data
 */
apiRouter.get("/dashboard/:userId", async (req, res, next) => {
  try {
    const { userId } = req.params;

    // Get user
    const [user] = await db.select().from(users).where(eq(users.id, userId));

    if (!user) {
      throw new AppError(404, "User not found");
    }

    // Get recent games
    const recentGames = await db
      .select()
      .from(games)
      .where(eq(games.player1_id, userId))
      .orderBy(desc(games.created_at))
      .limit(10);

    // Get active games
    const activeGames = await db
      .select()
      .from(games)
      .where(eq(games.player1_id, userId));

    // Calculate stats
    const totalGames = user.total_games;
    const totalWins = user.total_wins;
    const totalLosses = totalGames - totalWins;
    const winRate = totalGames > 0 ? (totalWins / totalGames) * 100 : 0;

    const stats = {
      total_games: totalGames,
      total_wins: totalWins,
      total_losses: totalLosses,
      total_earned: user.total_earned.toString(),
      total_staked: "0", // TODO: Calculate from transactions
      win_rate: winRate,
    };

    res.json({
      success: true,
      data: serializeBigInts({
        user,
        stats,
        recentGames,
        activeGames,
      }),
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Get leaderboard
 */
apiRouter.get("/leaderboard", async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit as string) || 100;

    const leaderboardData = await db
      .select()
      .from(leaderboard)
      .orderBy(desc(leaderboard.total_earned))
      .limit(limit);

    res.json({ success: true, data: serializeBigInts(leaderboardData) });
  } catch (error) {
    next(error);
  }
});

/**
 * Get active games (waiting, matched, or playing)
 */
apiRouter.get("/games/active", async (req, res, next) => {
  try {
    // Get all games that are waiting, matched, or playing
    // Exclude free play games from active games list
    const activeGames = await db
      .select()
      .from(games)
      .where(
        or(
          eq(games.status, "waiting"),
          eq(games.status, "matched"),
          eq(games.status, "playing")
        )
      )
      .orderBy(desc(games.created_at))
      .limit(50); // Limit to 50 most recent active games

    // Filter out free play games
    const competitiveGames = activeGames.filter(game => game.game_mode !== "free_play");

    res.json({ success: true, data: { games: serializeBigInts(competitiveGames) } });
  } catch (error: any) {
    console.error("Error fetching active games:", error);
    next(error);
  }
});

/**
 * Get game details
 */
apiRouter.get("/games/:gameId", async (req, res, next) => {
  try {
    const { gameId } = req.params;

    const [game] = await db.select().from(games).where(eq(games.id, gameId));

    if (!game) {
      throw new AppError(404, "Game not found");
    }

    let player1Wallet: string | null = null;
    let player2Wallet: string | null = null;
    let player1Farcaster: string | null = null;
    let player2Farcaster: string | null = null;

    if (game.player1_id) {
      const [player1] = await db
        .select({
          wallet_address: users.wallet_address,
          farcaster_id: users.farcaster_id,
        })
        .from(users)
        .where(eq(users.id, game.player1_id));

      if (player1) {
        player1Wallet = player1.wallet_address;
        player1Farcaster = player1.farcaster_id;
      }
    }

    if (game.player2_id) {
      const [player2] = await db
        .select({
          wallet_address: users.wallet_address,
          farcaster_id: users.farcaster_id,
        })
        .from(users)
        .where(eq(users.id, game.player2_id));

      if (player2) {
        player2Wallet = player2.wallet_address;
        player2Farcaster = player2.farcaster_id;
      }
    }

    res.json({
      success: true,
      data: serializeBigInts({
        ...game,
        player1_wallet_address: player1Wallet,
        player2_wallet_address: player2Wallet,
        player1_farcaster_id: player1Farcaster,
        player2_farcaster_id: player2Farcaster,
      }),
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Request winner signature (after game ends)
 */
apiRouter.post("/games/:gameId/sign-winner", async (req, res, next) => {
  try {
    const { gameId } = req.params;
    const { winner_address } = req.body;

    if (!winner_address) {
      throw new AppError(400, "winner_address required");
    }

    // Verify game exists and is completed
    const [game] = await db.select().from(games).where(eq(games.id, gameId));

    if (!game) {
      throw new AppError(404, "Game not found");
    }

    if (game.status !== "completed") {
      throw new AppError(400, "Game is not completed");
    }

    // Get winner user
    const [winner] = await db
      .select()
      .from(users)
      .where(eq(users.id, game.winner_id!));

    if (!winner) {
      throw new AppError(404, "Winner not found");
    }

    if (winner.wallet_address.toLowerCase() !== winner_address.toLowerCase()) {
      throw new AppError(400, "Winner address mismatch");
    }

    // Sign the winner report
    const signature = await signatureService.signWinnerReport(
      game.contract_game_id!,
      winner_address
    );

    res.json({ success: true, data: serializeBigInts(signature) });
  } catch (error) {
    next(error);
  }
});

/**
 * Health check
 */
apiRouter.get("/health", (req, res) => {
  res.json({
    success: true,
    data: {
      status: "ok",
      timestamp: new Date().toISOString(),
      signerAddress: signatureService.getSignerAddress(),
    },
  });
});
