-- Two-step sign-in. The key and backup codes are encrypted
ALTER TABLE "user" ADD COLUMN "twoFactorEnabled" integer;
CREATE TABLE "twoFactor" ("id" text not null primary key, "secret" text not null, "backupCodes" text not null, "userId" text not null references "user" ("id") on delete cascade, "verified" integer, "failedVerificationCount" integer, "lockedUntil" date);
CREATE INDEX "twoFactor_secret_idx" ON "twoFactor" ("secret");
CREATE INDEX "twoFactor_userId_idx" ON "twoFactor" ("userId");

-- turning it on signs out everywhere, since those didn't need a code. The device you're on gets a new session right after
CREATE TRIGGER two_step_on AFTER UPDATE OF "twoFactorEnabled" ON "user" WHEN new."twoFactorEnabled" = 1 AND old."twoFactorEnabled" IS NOT 1 BEGIN
  DELETE FROM "session" WHERE "userId" = new.id;
END;
