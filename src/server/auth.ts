// Accounts. Better Auth handles passwords, sessions and the email links
import { APIError, betterAuth, type BetterAuthOptions } from "better-auth";
import { createAuthMiddleware } from "better-auth/api";
import { captcha } from "better-auth/plugins/captcha";
import { twoFactor } from "better-auth/plugins/two-factor";
import { oldEnough } from "../age.ts";
import { terms } from "../terms.ts";
import type { Email } from "./email.ts";
import { cleanInvite, type invites } from "./invites.ts";
import type { networks } from "./networks.ts";

export type Way = "google" | "github";

type Setup = {
  database: BetterAuthOptions["database"];
  site?: string;
  secret?: string;
  botSecret?: string; // Cloudflare's half of the bot check. Without it nobody can sign up
  ways?: Partial<Record<Way, { clientId?: string; clientSecret?: string }>>; // Google and GitHub. Each only shows up once both halves are set
  invites: ReturnType<typeof invites>; // for when sign-ups are closed
  networks: ReturnType<typeof networks>;
  send: (to: string, email: Email) => Promise<void>;
  later: (work: Promise<unknown>) => void;
  onReset?: (user: string) => Promise<unknown>;
};

// It only asks for the code after a password, so this makes it ask after Google and GitHub too
const twoStep = twoFactor({ allowPasswordless: true }), asks = twoStep.hooks.after[0]!, cameBack = (ctx: { path?: string }) => !!ctx.path?.startsWith("/callback/");
const twoSteps = { ...twoStep, hooks: { after: [asks, { matcher: cameBack, handler: asks.handler }, {
  matcher: cameBack,
  handler: createAuthMiddleware(async ctx => {
    if (!(ctx.context.returned as { twoFactorRedirect?: boolean } | undefined)?.twoFactorRedirect) return;
    const to = ctx.context.responseHeaders?.get("location") ?? "";
    throw ctx.redirect(to.startsWith("/account?") ? to + "&two-step" : "/account?two-step");
  }),
}] } };

export const makeAuth = ({ database, site, secret, botSecret = "", ways = {}, invites, networks, send, later, onReset }: Setup) => {
  if (!site || !secret) throw new Error("SITE and SECRET have to be set");
  // it's in a cookie, so it's still there after going to Google or GitHub and back
  const headersOf = (ctx?: { headers?: Headers; request?: Request } | null) => ctx?.headers ?? ctx?.request?.headers;
  const inviteFrom = (ctx: Parameters<typeof headersOf>[0]) => cleanInvite(/(?:^|; ?)invite=([^;]*)/.exec(headersOf(ctx)?.get("cookie") ?? "")?.[1]);
  const closed = (code: string) => new APIError("FORBIDDEN", { message: code ? "That invite code doesn't work." : "Sign-ups aren't open right now.", code: "closed" });
  const hasRoom = async (ctx: Parameters<typeof headersOf>[0], make: boolean) => {
    const problem = await networks.signUp(headersOf(ctx)?.get("cf-connecting-ip"), make), many = problem === "many";
    // FORBIDDEN would tell them to check their email
    if (problem) throw new APIError(many ? "TOO_MANY_REQUESTS" : "BAD_REQUEST", { message: many ? "Too many new accounts from your internet connection. Try again tomorrow." : "You can't make an account right now.", code: problem });
  };
  const no = (message: string) => new APIError("FORBIDDEN", { message });
  // only the email and the account's number. Not their name, picture or the keys to their account
  const just = { disableImplicitSignUp: true, mapProfileToUser: () => ({ name: "", image: undefined }) }, asks = { google: { disableDefaultScope: true, scope: ["openid", "email"] }, github: {} };
  const on = (way: Way) => ways[way]?.clientId && ways[way]?.clientSecret ? { [way]: { ...ways[way], ...just, ...asks[way] } } : {};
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
      onPasswordReset: async ({ user }) => { await onReset?.(user.id); },
      sendResetPassword: ({ user, url }) => mail(user.email, {
        subject: "Reset Your Password", before: "Pick a new password for RunThisThing.", button: "Pick a New Password", url,
        after: "If you didn't ask for this, ignore it and nothing changes.",
      }),
      onExistingUserSignUp: ({ user }) => mail(user.email, {
        subject: "You already have an account", before: "Someone tried to sign up for RunThisThing with this email, but it already has an account.", button: "Sign In", url: site,
        after: "Forgot your password? You can reset it from there. If this wasn't you, ignore it.",
      }),
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: ({ user, url }) => mail(user.email, {
        subject: "Confirm Your Email", before: "Confirm this is your email for RunThisThing.", button: "Confirm Email", url,
        after: "If this wasn't you, ignore it.",
      }),
    },
    // a new email has to be okayed from the old one first, then confirmed from the new one
    user: {
      additionalFields: { terms: { type: "string", required: false }, invite: { type: "string", required: false, input: false, returned: false } },
      changeEmail: {
        enabled: true,
        sendChangeEmailConfirmation: ({ user, newEmail, url }) => mail(user.email, {
          subject: "Change your email?", before: `Someone asked to change your RunThisThing email to ${newEmail}.`, button: "Change My Email", url,
          after: "If it wasn't you, ignore it and change your password.",
        }),
      },
      deleteUser: { enabled: true },
      validateUserInfo: ({ user, source }) => source.method === "oauth" && !user.emailVerified ? { error: "unconfirmed" } : undefined, // or anyone could sign in as an email they made up
    },
    plugins: [twoSteps, captcha({
      provider: "cloudflare-turnstile",
      secretKey: botSecret,
      endpoints: ["/sign-up/email", "/request-password-reset"],
      ...site.startsWith("http://localhost:") ? {} : { expectedAction: "account", allowedHostnames: [new URL(site).hostname] }, // the test keys don't send these back
    })],
    socialProviders: { ...on("google"), ...on("github") },
    // a matching email isn't proof it's the same person. Once you're signed in, any of yours can be added
    account: { accountLinking: { disableImplicitLinking: true, allowDifferentEmails: true } },
    databaseHooks: {
      user: {
        create: {
          // every way of signing up ends up here, so this is where closed sign-ups and the Terms get checked for Google and GitHub
          before: async (user, ctx) => {
            const open = await invites.open(), invite = open ? "" : inviteFrom(ctx);
            if (!open && !await invites.works(invite)) throw closed(invite);
            await hasRoom(ctx, true);
            if (!open && !await invites.use(invite)) throw closed(invite);
            return { data: { ...user, invite: invite || null, name: "", image: null, terms: ctx?.path?.startsWith("/callback/") ? terms : user.terms } };
          },
        },
        update: { before: async user => ({ data: { ...user, ...user.image !== undefined && { image: null }, ...user.name !== undefined && { name: "" } } }) },
      },
      account: {
        create: { before: async account => ({ data: { ...account, accessToken: null, refreshToken: null, idToken: null } }) },
        update: { before: async account => ({ data: { ...account, accessToken: null, refreshToken: null, idToken: null } }) },
      },
    },
    session: { expiresIn: 30 * 86400, additionalFields: { acting: { type: "string", required: false, input: false } } }, // see switching.ts
    rateLimit: {
      enabled: true,
      storage: "database",
      // a whole classroom can share one address, so these aren't too strict
      customRules: { "/sign-in/email": { window: 60, max: 20 }, "/sign-in/social": { window: 60, max: 20 }, "/sign-up/email": { window: 60, max: 10 }, "/two-factor/*": { window: 60, max: 20 } },
    },
    advanced: {
      database: { joins: true, validateSchema: false },
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
      backgroundTasks: { handler: later },
    },
    hooks: {
      before: createAuthMiddleware(async ctx => {
        if (ctx.path === "/sign-in/social" && ctx.body?.idToken) throw no("Use the button."); // it skips everything below
        const up = ctx.path === "/sign-up/email" || ctx.path === "/sign-in/social" && ctx.body?.requestSignUp;
        if (ctx.path === "/sign-up/email" && !await invites.open() && !await invites.works(inviteFrom(ctx))) throw closed(inviteFrom(ctx));
        if (up && !oldEnough(ctx.body?.born)) throw no("You can't make an account right now.");
        if (up && ctx.body?.terms !== terms) throw new APIError("BAD_REQUEST", { message: "Agree to the Terms to make an account." });
        if (up) await hasRoom(ctx, false); // here too, so it's the same for emails that already have an account
      }),
    },
  });
};
