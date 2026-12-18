import { describe, expect, it, vi } from "vitest";
import { deleteAccountAtomically } from "./account-deletion";

describe("permanent account deletion", () => {
  it("reports success only after identity removal completes", async () => {
    const remove = vi.fn().mockResolvedValue({ error: null });
    expect(await deleteAccountAtomically(remove)).toEqual({ success: true });
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("does not report success when the database refuses deletion", async () => {
    const result = await deleteAccountAtomically(async () => ({ error: { message: "DEMO_LOCKED" } }));
    expect(result.success).toBe(false);
  });

  it("does not report success when deletion cannot reach the server", async () => {
    const result = await deleteAccountAtomically(async () => { throw new Error("offline"); });
    expect(result.success).toBe(false);
  });
});