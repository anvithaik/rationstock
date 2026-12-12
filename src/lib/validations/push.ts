import { z } from "zod";

/**
 * What the browser sends after the user allows notifications
 * (PushSubscription.toJSON()). Checked on the server before saving.
 *
 *  - endpoint: the push service URL for THIS browser on THIS device
 *    (Google / Mozilla / Apple). Always https.
 *  - keys.p256dh + keys.auth: the browser's encryption keys. web-push uses
 *    them so only this browser can read the message.
 */
export const pushSubscriptionSchema = z.object({
  endpoint: z
    .url({ protocol: /^https$/, error: "Invalid push endpoint" })
    .max(1000),
  keys: z.object({
    p256dh: z.string().min(1).max(200),
    auth: z.string().min(1).max(100),
  }),
});
export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;

export const pushUnsubscribeSchema = pushSubscriptionSchema.pick({
  endpoint: true,
});
