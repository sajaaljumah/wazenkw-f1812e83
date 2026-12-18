/** Deletion must succeed in the database before the UI signs out or reports success. */
export async function deleteAccountAtomically(
  removeIdentity: () => PromiseLike<{ error: { message: string } | null }>,
): Promise<{ success: boolean; message?: string }> {
  try {
    const { error } = await removeIdentity();
    if (!error) return { success: true };
  } catch {
    // The account remains usable; callers may retry without a deleted marker.
  }
  return { success: false, message: "Account could not be fully deleted. Please try again." };
}