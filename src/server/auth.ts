import "server-only";
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/server/db";

// Google sign-in only. No passwords are stored anywhere.
// Reads AUTH_SECRET, AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET from the environment.
// Sessions are stored in the database (the Session table) through the Prisma adapter.
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  providers: [Google],
  session: { strategy: "database" },
  // A cancelled or denied Google sign-in returns to the home page with ?error=...,
  // which shows a short message there (TC-ACCOUNT-004).
  pages: { signIn: "/", error: "/" },
  callbacks: {
    session({ session, user }) {
      // Expose the user id so API routes can scope every query to the signed-in user.
      session.user.id = user.id;
      return session;
    },
  },
});
