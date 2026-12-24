import PostalMime from "postal-mime";
import { createInboundEmailHandler } from "./handler.mjs";

const emailHandler = createInboundEmailHandler({
  parseEmail: (raw) => PostalMime.parse(raw, {
    attachmentEncoding: "arraybuffer",
    maxHeadersSize: 64 * 1024,
    maxNestingDepth: 20,
    maxPartCount: 100,
    maxRfc822NestingDepth: 0
  })
});

export default {
  email(message, env, ctx) {
    return emailHandler(message, env, ctx);
  }
};
