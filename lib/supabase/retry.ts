/**
 * Supabase's API gateway mints short-lived JWTs for sb_secret_/sb_publishable_ keys.
 * Occasional clock skew between gateway and PostgREST surfaces as this error.
 */
export function isTransientJwtError(message: string): boolean {
  return /JWT issued at future/i.test(message);
}

export async function withSupabaseRetry<T extends { error: { message: string } | null }>(
  operation: () => PromiseLike<T>,
): Promise<T> {
  const first = await operation();
  if (!first.error || !isTransientJwtError(first.error.message)) {
    return first;
  }

  await new Promise((resolve) => setTimeout(resolve, 400));
  return operation();
}
