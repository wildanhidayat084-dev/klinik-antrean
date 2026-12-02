import { NextResponse } from "next/server";
import { STAFF_COOKIE } from "@/lib/staff-session";

export async function POST() {
  const response = NextResponse.json({ message: "Anda sudah keluar." });

  response.cookies.set({
    name: STAFF_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });

  return response;
}