import { COMMON_ERROR_STATUS_MAP, ORPCError, onError } from "@orpc/server";
import { RPCHandler } from "@orpc/server/fetch";
import { RequestLimitHandlerPlugin } from "@orpc/server/plugins";

import { createLogger } from "#/lib/logger.server";
import type { RateLimitPolicy } from "#/lib/rate-limit.server";
import { FILE_MAX_BYTES, FILE_UPLOAD_RATE_LIMIT } from "#/lib/stored-file";
import { PHOTO_RATE_LIMIT } from "#/orpc/article-draft/procedure";
import { ERROR_STATUS_MAP } from "#/orpc/errors";
import { API_RATE_LIMIT } from "#/orpc/implementer.server";
import { MEDIA_MAX_BYTES } from "#/orpc/media/constants";
import { UPLOAD_RATE_LIMIT } from "#/orpc/media/procedure";
import { assertWithinRateLimit } from "#/orpc/middleware/rate-limit/rate-limit.middleware";
import { ATTACHMENTS } from "#/orpc/studio/attachments";
import { LOOK_LIMITS } from "#/orpc/studio/contract";
import { router } from "#/orpc/router";

const log = createLogger("orpc");

/*===== Before The Body Is Read =====*/
// oRPC decodes the request body before any procedure middleware runs, so these checks sit in front of it: a request
// they refuse costs no parsing.

/**
 * A procedure's policy, on a counter of its own. The procedures also count the calls loaders make through the server
 * client; sharing their counter would count every browser call twice.
 */
function atHandler(policy: RateLimitPolicy): RateLimitPolicy {
  return { ...policy, name: `rpc-${policy.name}` };
}

/**
 * Refuses a request another site made. Browsers send `Origin` with every POST, and the session cookie is
 * `SameSite=Lax`, which still travels with requests from a sibling subdomain (any other site under `hut.ac.ir`).
 * Requests without the header don't come from a page.
 *
 * @throws `FORBIDDEN` when `Origin` names a host other than the one the request was sent to.
 */
function assertSameOrigin(headers: Headers): void {
  const origin = headers.get("origin");
  if (!origin) return;
  const host = URL.canParse(origin) ? new URL(origin).host : null;
  if (host !== headers.get("host")) {
    throw new ORPCError("FORBIDDEN", { message: "Cross-origin request.", data: { errors: [], fields: {} } });
  }
}

/*===== Limits =====*/
type Limits = { maxBodySize: number; rateLimit: RateLimitPolicy };

/** Room for the multipart encoding around a file. */
const MULTIPART_ROOM = 1024 * 1024;

/** Room for a procedure's JSON input. Caddy's own cap is far higher, to let files through (`deploy/Caddyfile`). */
const DEFAULT_LIMITS: Limits = { maxBodySize: 1024 * 1024, rateLimit: atHandler(API_RATE_LIMIT) };

/**
 * The procedures that take a file, by path (after `/rpc`), with their file's size and their own rate limit. A new
 * upload procedure is added here, or its body is refused at 1 MB.
 */
const UPLOAD_LIMITS: Record<string, Limits> = {
  "/media/upload": { maxBodySize: MEDIA_MAX_BYTES + MULTIPART_ROOM, rateLimit: atHandler(UPLOAD_RATE_LIMIT) },
  "/articleDraft/uploadPhoto": {
    maxBodySize: MEDIA_MAX_BYTES + MULTIPART_ROOM,
    rateLimit: atHandler(PHOTO_RATE_LIMIT),
  },
  "/articleDraft/uploadFile": {
    maxBodySize: FILE_MAX_BYTES + MULTIPART_ROOM,
    rateLimit: atHandler(FILE_UPLOAD_RATE_LIMIT),
  },
  "/page/file": { maxBodySize: FILE_MAX_BYTES + MULTIPART_ROOM, rateLimit: atHandler(FILE_UPLOAD_RATE_LIMIT) },
  // The studio's messages carry the admin's files; one admin, so the API's own limit is enough.
  "/studio/send": { maxBodySize: ATTACHMENTS.maxMessageBytes + MULTIPART_ROOM, rateLimit: atHandler(API_RATE_LIMIT) },
  "/studio/lookResult": { maxBodySize: LOOK_LIMITS.maxBytes + MULTIPART_ROOM, rateLimit: atHandler(API_RATE_LIMIT) },
};

/*===== RPC Handler =====*/
function createHandler({ maxBodySize, rateLimit }: Limits) {
  return new RPCHandler(router, {
    errorStatusMap: { ...COMMON_ERROR_STATUS_MAP, ...ERROR_STATUS_MAP },
    // Rejects a larger body with `PAYLOAD_TOO_LARGE`, also when it is sent without a `Content-Length`.
    plugins: [new RequestLimitHandlerPlugin({ maxBodySize })],
    interceptors: [
      // Failures before the procedure runs (e.g. an undecodable body) never reach middleware, so they are logged here.
      // The interceptor sees every error, though: client errors are expected (debug level), and server errors the
      // global middleware already logged carry an `errorId`.
      onError((err) => {
        if (!(err instanceof ORPCError) || err.code !== "INTERNAL_SERVER_ERROR") {
          if (err instanceof ORPCError) return log.debug({ err }, "client error");
          return log.error({ err }, "handler error");
        }
        const errorId: unknown = (err.data as { errorId?: unknown } | undefined)?.errorId;
        if (typeof errorId !== "string") log.error({ err }, "handler error");
      }),
      // After `onError`, so a refusal is logged like any other client error.
      ({ context, next }) => {
        assertSameOrigin(context.headers);
        assertWithinRateLimit({ headers: context.headers, policy: rateLimit });
        return next();
      },
    ],
  });
}

const handler = createHandler(DEFAULT_LIMITS);
const uploadHandlers = new Map(Object.entries(UPLOAD_LIMITS).map(([path, limits]) => [path, createHandler(limits)]));

/**
 * HTTP adapter for the API, mounted at `/rpc/*` (see `src/routes/rpc/`).
 *
 * Only POST is accepted (oRPC's default), so a cross-site navigation can't trigger a procedure with the user's
 * cookies. Before a body is read, the request must come from this site and be within the rate limit, and the body is
 * capped at 1 MB, or at the file size for the procedures in `UPLOAD_LIMITS`.
 *
 * @param pathname The request's path, `/rpc` included.
 */
export function rpcHandlerFor(pathname: string) {
  return uploadHandlers.get(pathname.replace(/^\/rpc/, "")) ?? handler;
}
