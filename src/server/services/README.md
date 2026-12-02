Services load data, call the pure game rules in `src/server/game/`, and save the results in one Prisma transaction. API route handlers call these; pages never do.
