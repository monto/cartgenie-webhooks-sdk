/**
 * Next.js App Router adapter. The App Router's route handlers use Web-standard
 * `Request`/`Response`, so this is the generic web handler under a
 * framework-familiar name:
 *
 * ```ts
 * // app/api/cartgenie-webhook/route.ts
 * export const POST = createNextRouteHandler(cg);
 * ```
 */
export {
  createWebhookHandler as createNextRouteHandler,
  type CreateWebhookHandlerOptions as CreateNextRouteHandlerOptions,
} from './web';
