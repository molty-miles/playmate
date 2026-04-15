import { z } from "zod";

export const walletAddressSchema = z
  .string()
  .regex(/^0x[a-fA-F0-9]{40}$/, "Invalid Ethereum wallet address");

export const socketAuthSchema = z.object({
  farcaster_id: z.string().min(1, "Farcaster ID is required").nullable().optional(),
  wallet_address: z.string().min(1, "Wallet address is required").nullable().optional(),
  username: z.string().optional(),
  display_name: z.string().optional(),
  pfp_url: z
    .string()
    .url("Profile picture must be a valid URL")
    .optional()
    .or(z.literal("")),
  wallet_signature: z.string().optional(),
  wallet_signature_message: z.string().optional(),
  turnstile_token: z.string().optional(),
});

export const privyUserSchema = z.object({
  id: z.string().min(1, "User ID is required"),
  email: z.string().email("Invalid email address").optional(),
  name: z.string().optional(),
  avatar: z.string().url("Avatar must be a valid URL").optional(),
  walletAddress: walletAddressSchema.optional(),
  loginMethod: z
    .enum(["google", "twitter", "discord", "email", "farcaster", "wallet"])
    .optional(),
  farcasterFid: z.number().int().positive("FID must be a positive integer").optional(),
  farcasterUsername: z.string().optional(),
  farcasterDisplayName: z.string().optional(),
  farcasterPfp: z.string().url("Farcaster PFP must be a valid URL").optional(),
});

export const farcasterContextUserSchema = z.object({
  fid: z.number().int().positive(),
  username: z.string().optional(),
  displayName: z.string().optional(),
  pfpUrl: z.string().url().optional(),
});

export const userStatsSchema = z.object({
  total_games: z.number().int().min(0),
  total_wins: z.number().int().min(0),
  total_losses: z.number().int().min(0),
  total_earned: z.string(),
  total_staked: z.string(),
  win_rate: z.number().min(0).max(1),
});

export type WalletAddress = z.infer<typeof walletAddressSchema>;
export type SocketAuthData = z.infer<typeof socketAuthSchema>;
export type PrivyUser = z.infer<typeof privyUserSchema>;
export type FarcasterContextUser = z.infer<typeof farcasterContextUserSchema>;
export type UserStats = z.infer<typeof userStatsSchema>;
