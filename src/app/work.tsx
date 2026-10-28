/**
 * Expo Router entry for the first guest Work introduction, or returning-provider redirect.
 * The URL stays here; feature code owns the screen/workflow so routing files do not duplicate its behavior.
 */
import { WorkOnboarding } from "@/features/auth/work-onboarding";

export default function WorkOnboardingScreen() {
  return <WorkOnboarding step={0} />;
}
