/**
 * Expo Router entry for the final guest Work introduction.
 * The URL stays here; feature code owns the screen/workflow so routing files do not duplicate its behavior.
 */
import { WorkOnboarding } from "@/features/auth/work-onboarding";

export default function BadgesOnboardingScreen() {
  return <WorkOnboarding step={2} />;
}
