/** Balance reported for accounts with unlimited downloads (site admins).
 *  Shared by server and client so the UI can show "unlimited" instead. */
export const UNLIMITED_CREDITS = 999_999;

export const isUnlimited = (credits: number) => credits >= UNLIMITED_CREDITS;
