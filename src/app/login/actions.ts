"use server";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import {
  clearLoginFailures,
  isLoginLocked,
  LOGIN_LOCK_MESSAGE,
  recordLoginFailure,
} from "@/lib/login-rate-limit";
import { loginSchema } from "@/lib/validations";

export type LoginState = { error?: string } | null;

async function clientIp() {
  const h = await headers();
  return (
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "unknown"
  );
}

export async function login(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };
  }

  const email = parsed.data.email.toLowerCase();
  const ip = await clientIp();
  if (isLoginLocked(`web:ip:${ip}`) || isLoginLocked(`web:email:${email}`)) {
    return { error: LOGIN_LOCK_MESSAGE };
  }

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (!user || !user.isActive) {
    recordLoginFailure(`web:ip:${ip}`);
    recordLoginFailure(`web:email:${email}`);
    return { error: "Email atau password salah." };
  }

  const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!valid) {
    recordLoginFailure(`web:ip:${ip}`);
    recordLoginFailure(`web:email:${email}`);
    return { error: "Email atau password salah." };
  }

  clearLoginFailures(`web:ip:${ip}`);
  clearLoginFailures(`web:email:${email}`);

  await createSession({
    userId: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  });

  redirect("/dashboard");
}
