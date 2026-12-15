import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { UserRole } from "@prisma/client";

declare module "next-auth" {
  interface User {
    role: UserRole;
    employeeId?: string;
    companyId?: string;
  }
  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      role: UserRole;
      employeeId?: string;
      companyId?: string;
    };
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: 24 * 60 * 60 }, // 24 hours
  pages: {
    signIn: "/login",
  },
  cookies: {
    sessionToken: {
      name: process.env.NODE_ENV === "production"
        ? "__Secure-authjs.session-token"
        : "authjs.session-token",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
      },
    },
  },
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const user = await prisma.user.findUnique({
          where: { email: credentials.email as string },
          include: { employee: { select: { id: true, companyId: true } } },
        });

        if (!user || !user.isActive) return null;

        const valid = await bcrypt.compare(
          credentials.password as string,
          user.passwordHash
        );
        if (!valid) return null;

        // Fall back to matching by email if the User→Employee link is missing
        // (e.g. seed ran out of order). This keeps managers/employees who ARE
        // in the Employee table from being treated as profile-less.
        let employee = user.employee;
        if (!employee) {
          employee = await prisma.employee.findFirst({
            where: { email: user.email, isActive: true },
            select: { id: true, companyId: true },
          });
          if (employee) {
            await prisma.employee.update({
              where: { id: employee.id },
              data: { userId: user.id },
            }).catch(() => {});
          }
        }

        let companyId = employee?.companyId;
        if (!companyId && (user.role === UserRole.ADMIN || user.role === UserRole.MANAGER)) {
          const company = await prisma.company.findFirst({ select: { id: true } });
          companyId = company?.id;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          employeeId: employee?.id,
          companyId,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.employeeId = user.employeeId;
        token.companyId = user.companyId;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as UserRole;
        session.user.employeeId = token.employeeId as string | undefined;
        session.user.companyId = token.companyId as string | undefined;
      }
      return session;
    },
  },
});
