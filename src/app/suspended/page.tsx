import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, isNull, desc, and } from "drizzle-orm";
import { SuspendedClientView } from "./suspended-client";
import { isPlatformFeatureOn } from "@/features/platform/config";
import { getOwnAppealState } from "@/features/safety/queries";
import { AppealForm } from "@/components/safety/appeal-form";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

/**
 * Support contact info for suspension appeals. Defaults to empty string.
 * When empty, the appeal contact line is hidden on the /suspended page.
 */
export const SUPPORT_CONTACT = process.env.NEXT_PUBLIC_SUPPORT_CONTACT || "";

export default async function SuspendedPage() {
  const session = await getCurrentUser();

  // If user is not authenticated, route to login
  if (!session?.user) {
    redirect("/login");
  }

  // If user is not suspended, route home
  if (!session.profile.isSuspended) {
    redirect("/");
  }

  // Fetch the active suspension reason and timestamp
  let activeReason: string | null = null;
  let suspendedAt: Date = new Date();

  try {
    const [activeSuspension] = await db
      .select({
        reason: schema.userSuspensions.reason,
        suspendedAt: schema.userSuspensions.suspendedAt,
      })
      .from(schema.userSuspensions)
      .where(
        and(
          eq(schema.userSuspensions.userId, session.user.id),
          isNull(schema.userSuspensions.liftedAt)
        )
      )
      .orderBy(desc(schema.userSuspensions.suspendedAt))
      .limit(1);

    if (activeSuspension) {
      activeReason = activeSuspension.reason;
      suspendedAt = activeSuspension.suspendedAt;
    }
  } catch (err) {
    logger.error("Failed to fetch active user suspension", err);
  }

  const appealsOn = await isPlatformFeatureOn("appeals");
  const appealState = appealsOn
    ? await getOwnAppealState(session.user.id)
    : null;

  return (
    <SuspendedClientView
      appeal={
        appealState ? (
          <AppealForm existingStatus={appealState.appealStatus} />
        ) : null
      }
      username={session.profile.username}
      reason={
        activeReason ||
        "Account suspended for violation of terms of service and community guidelines."
      }
      suspendedAt={suspendedAt}
      supportContact={SUPPORT_CONTACT}
    />
  );
}
