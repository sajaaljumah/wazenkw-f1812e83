import { createClient } from "@supabase/supabase-js";
import { expect, it } from "vitest";

// Opt in to a real disposable-account test; never operate on an existing person's account.
it.skipIf(process.env["RUN_ACCOUNT_DELETION_INTEGRATION"] !== "true")(
  "permanently deletes the identity and releases the exact email, without purging active accounts",
  async () => {
    const url = process.env["VITE_SUPABASE_URL"] ?? process.env["SUPABASE_URL"];
    const key = process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) throw new Error("Missing test connection configuration");
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const email = `wazen-deletion-check-${crypto.randomUUID()}@example.com`;
    const password = `Wz!${crypto.randomUUID()}9a`;
    try {
      const first = await client.auth.signUp({ email, password });
      expect(first.error).toBeNull();
      expect(first.data.session).not.toBeNull();
      const active = await client.rpc("purge_deleted_user_by_email", { target_email: email });
      expect(active.error).toBeNull();
      expect(active.data).toBe(false);
      const deleted = await client.rpc("delete_current_user");
      expect(deleted.error).toBeNull();
      await client.auth.signOut({ scope: "local" });
      expect((await client.auth.signInWithPassword({ email, password })).error).not.toBeNull();
      const second = await client.auth.signUp({ email, password });
      expect(second.error).toBeNull();
      expect(second.data.session).not.toBeNull();
      expect(second.data.user?.id).not.toBe(first.data.user?.id);
      const marked = await client.auth.updateUser({ data: { account_status: "deleted" } });
      expect(marked.error).toBeNull();
      const purged = await client.rpc("purge_deleted_user_by_email", { target_email: email });
      expect(purged.error).toBeNull();
      expect(purged.data).toBe(true);
    } finally {
      await client.rpc("delete_current_user");
      await client.auth.signOut({ scope: "local" });
    }
  },
  30_000,
);