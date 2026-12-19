import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { canSignIn, parseAllowedEmails } from "@/lib/allowed-emails";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  // Sesi disimpan di cookie (JWT). Data keluarga ada di database, bukan di sesi.
  session: { strategy: "jwt" },
  pages: { signIn: "/masuk", error: "/masuk" },
  callbacks: {
    // Hanya email di ALLOWED_EMAILS yang boleh masuk. Selain itu ditolak (AccessDenied).
    signIn({ profile }) {
      return canSignIn(profile, parseAllowedEmails(process.env.ALLOWED_EMAILS));
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
});
