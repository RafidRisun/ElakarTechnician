/**
 * Expo Router entry for the second guest Work introduction.
 * The URL stays here; feature code owns the screen/workflow so routing files do not duplicate its behavior.
 */
import { WorkOnboarding } from "@/features/auth/work-onboarding";

export default function NearbyOnboardingScreen() {
  return <WorkOnboarding step={1} />;
}
