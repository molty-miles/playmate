# Migration Guide: Adding Pause Fields to Games Table

## Overview

This guide documents the database migration required to add pause functionality to the games table.

## Migration Details

**Migration File**: `apps/backend/drizzle/0002_add_pause_fields.sql`

**Changes Applied**:
1. Adds `paused` status to the `game_status` enum
2. Adds `paused_by` column (UUID reference to users table)
3. Adds `paused_at` column (timestamp)
4. Creates foreign key constraint for `paused_by`
5. Creates indexes for performance optimization

## How to Apply Migration

### Automatic Migration (Recommended)

The migration will be automatically applied when you run:

```bash
cd apps/backend
pnpm db:migrate
```

This uses the Drizzle migration script (`src/db/migrate.ts`) which:
- Connects to the database using `DATABASE_URL` environment variable
- Applies all pending migrations from the `drizzle/` folder
- Tracks applied migrations to prevent duplicate execution

### Manual Migration (Alternative)

If you need to apply the migration manually (e.g., in a production environment with restricted access):

```bash
psql $DATABASE_URL -f apps/backend/drizzle/0002_add_pause_fields.sql
```

## Verification

After running the migration, verify the changes:

```sql
-- Check if paused status was added to enum
SELECT enum_range(NULL::game_status);

-- Check if columns were added
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'games'
  AND column_name IN ('paused_by', 'paused_at');

-- Check if indexes were created
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'games'
  AND indexname IN ('idx_games_paused_by', 'idx_games_paused_at', 'idx_games_status');
```

## Rollback

If you need to rollback this migration:

```sql
-- Remove indexes
DROP INDEX IF EXISTS idx_games_status;
DROP INDEX IF EXISTS idx_games_paused_at;
DROP INDEX IF EXISTS idx_games_paused_by;

-- Remove foreign key constraint
ALTER TABLE games DROP CONSTRAINT IF EXISTS games_paused_by_users_id_fk;

-- Remove columns
ALTER TABLE games DROP COLUMN IF EXISTS paused_at;
ALTER TABLE games DROP COLUMN IF EXISTS paused_by;

-- Note: PostgreSQL does not support removing enum values
-- The 'paused' value will remain in the enum but won't cause issues
```

## Environment Setup

Ensure your `.env` file in `apps/backend/` contains:

```env
DATABASE_URL=postgresql://username:password@host:port/database
```

## Troubleshooting

### Error: "DATABASE_URL is not set"
**Solution**: Create a `.env` file in `apps/backend/` with the `DATABASE_URL` variable.

### Error: "column 'paused_by' of relation 'games' does not exist"
**Solution**: This error occurs when the migration hasn't been applied. Run `pnpm db:migrate`.

### Error: "type 'game_status' already contains value 'paused'"
**Solution**: The enum value already exists. This is safe and can be ignored due to `IF NOT EXISTS` clause.

## Related Files

- Schema definition: `apps/backend/src/db/schema.ts`
- Migration script: `apps/backend/src/db/migrate.ts`
- Migration file: `apps/backend/drizzle/0002_add_pause_fields.sql`
- Drizzle config: `apps/backend/drizzle.config.ts`
