import { getAuth } from "@/lib/auth";
import { handleAvatar } from "@/lib/avatar-api";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function handle(request: Request) {
  return handleAvatar(request, {
    origin: new URL(process.env.BETTER_AUTH_URL || request.url).origin,
    session: () => getAuth().api.getSession({ headers: request.headers }),
    save: async (id, image) => {
      const context = await getAuth().$context;
      await context.internalAdapter.updateUser(id, { image });
    },
  });
}
export { handle as POST, handle as DELETE };
