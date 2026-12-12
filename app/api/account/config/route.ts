import { mailConfigured } from "@/lib/auth-mail";
export const dynamic = "force-dynamic";
export function GET() {
  return Response.json(
    {
      google: !!(
        process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ),
      email: mailConfigured(process.env),
      configured: !!(
        process.env.BETTER_AUTH_SECRET &&
        process.env.BETTER_AUTH_SECRET.length >= 32 &&
        process.env.DATABASE_URL
      ),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
