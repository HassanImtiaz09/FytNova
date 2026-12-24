/**
 * What a server can do. The app can be newer than the server it talks to, so it
 * asks before it sends something an older server would lose.
 *
 * 2: keeps every set of a workout, knows it by its id, and deletes body
 *    check-ins together with the account.
 *
 * Older servers do not say.
 */
export const API_VERSION = 2;
