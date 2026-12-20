// Accounts. Better Auth handles passwords, sessions and the email links
import { APIError, betterAuth, type BetterAuthOptions } from "better-auth";
import { createAuthMiddleware } from "better-auth/api";
import { captcha } from "better-auth/plugins/captcha";
import { oldEnough } from "../age.ts";
import { terms } from "../terms.ts";
import type { Email } from "./email.ts";

type Setup = {
  database: BetterAuthOptions["database"];
  site?: string;
  secret?: string;
  botSecret?: string; // Cloudflare's half of the bot check. Without it nobody can sign up
  signUps: string; // "open", or the only emails that can sign up
  send: (to: string, email: Email) => Promise<void>;
  later: (work: Promise<unknown>) => void;
};

export const makeAuth = ({ database, site, secret, botSecret = "", signUps, send, later }: Setup) => {
  if (!site || !secret) throw new Error("SITE and SECRET have to be set");
  const invited = signUps.toLowerCase().split(/[\s,]+/);
  const mail = async (to: string, email: Email) => later(send(to, email));

  return betterAuth({
    database,
    secret,
    baseURL: site,
    telemetry: { enabled: false },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ user, url }) => mail(user.email, {
        subject: "Reset your password", before: "Pick a new password for RunThisThing.", button: "Pick a new password", url,
        after: "If you didn't ask for this, ignore it and nothing changes.",
      }),
      onExistingUserSignUp: ({ user }) => mail(user.email, {
        subject: "You already have an account", before: "Someone tried to sign up for RunThisThing with this email, but it already has an account.", button: "Sign in", url: site,
        after: "Forgot your password? You can reset it from there. If this wasn't you, ignore it.",
      }),
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: ({ user, url }) => mail(user.email, {
        subject: "Confirm your email", before: "Confirm this is your email for RunThisThing.", button: "Confirm email", url,
        after: "If this wasn't you, ignore it.",
      }),
    },
    // a new email has to be okayed from the old one first, then confirmed from the new one
    user: {
      additionalFields: { terms: { type: "string", required: false } },
      changeEmail: {
        enabled: true,
        sendChangeEmailConfirmation: ({ user, newEmail, url }) => mail(user.email, {
          subject: "Change your email?", before: `Someone asked to change your RunThisThing email to ${newEmail}.`, button: "Change my email", url,
          after: "If it wasn't you, ignore it and change your password.",
        }),
      },
      deleteUser: { enabled: true },
    },
    plugins: [captcha({
      provider: "cloudflare-turnstile",
      secretKey: botSecret,
      endpoints: ["/sign-up/email", "/request-password-reset"],
      ...site.startsWith("http://localhost:") ? {} : { expectedAction: "account", allowedHostnames: [new URL(site).hostname] }, // the test keys don't send these back
    })],
    account: { accountLinking: { disableImplicitLinking: true } }, // a matching email isn't proof it's the same person
    session: { expiresIn: 30 * 86400 },
    rateLimit: {
      enabled: true,
      storage: "database",
      // a whole classroom can share one address, so these aren't too strict
      customRules: { "/sign-in/email": { window: 60, max: 20 }, "/sign-up/email": { window: 60, max: 10 } },
    },
    advanced: {
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
      backgroundTasks: { handler: later },
    },
    hooks: {
      before: createAuthMiddleware(async ctx => {
        if (ctx.path === "/sign-up/email" && signUps !== "open" && !(ctx.body?.email && invited.includes(String(ctx.body.email).toLowerCase()))) throw new APIError("FORBIDDEN", { message: "Sign-ups aren't open yet." });
        if (ctx.path === "/sign-up/email" && !oldEnough(ctx.body?.born)) throw new APIError("FORBIDDEN", { message: "You can't make an account right now." });
        if (ctx.path === "/sign-up/email" && ctx.body?.terms !== terms) throw new APIError("BAD_REQUEST", { message: "Agree to the Terms to make an account." });
      }),
    },
  });
};
