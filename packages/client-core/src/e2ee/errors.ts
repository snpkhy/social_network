const CHAT_REKEY_REQUIRED = "chat_rekey_required";

export class EncryptionSetupError extends Error {
  constructor(
    public readonly code:
      | "unsupported"
      | "missing_local_key"
      | "key_mismatch"
      | "member_missing_key"
      | "missing_chat_key",
    message: string,
  ) {
    super(message);
    this.name = "EncryptionSetupError";
  }
}

/** True for the API's `409 chat_rekey_required` (REST). */
export function isChatRekeyRequiredError(error: unknown) {
  const response = (
    error as {
      response?: { status?: number; data?: { code?: unknown } };
    } | null
  )?.response;
  return (
    response?.status === 409 && response.data?.code === CHAT_REKEY_REQUIRED
  );
}

/**
 * Runs an encrypted write and, if the API refuses it with
 * `409 chat_rekey_required`, runs it once more with `forceRekey`.
 */
export async function withRekeyRetry<T>(
  write: (forceRekey: boolean) => Promise<T>,
): Promise<T> {
  try {
    return await write(false);
  } catch (error) {
    if (!isChatRekeyRequiredError(error)) {
      throw error;
    }
    return write(true);
  }
}
