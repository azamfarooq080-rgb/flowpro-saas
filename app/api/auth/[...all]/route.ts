import { NextResponse } from "next/server";
import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/db";

const handler = toNextJsHandler((request: Request) => {
  if (!isDatabaseConfigured()) {
    return Promise.resolve(
      NextResponse.json(
        {
          error:
            "Database is not configured. Set DATABASE_URL to a Neon PostgreSQL connection string.",
        },
        { status: 503 }
      )
    );
  }
  return getAuth().handler(request);
});

export const { GET, POST } = handler;
