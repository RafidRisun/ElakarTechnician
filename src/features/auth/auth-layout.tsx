/**
 * Places one in-memory SignupProvider around the nested auth routes so moving
 * between registration steps keeps the same draft and submission coordinator.
 */
import { Stack } from "expo-router";
import { SignupProvider } from "@/features/auth/signup-flow";

export default function AuthLayout() {
  return (
    <SignupProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: "#ffffff" },
        }}
      />
    </SignupProvider>
  );
}
