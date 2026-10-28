/**
 * Short welcome screen shown at the root URL. It replaces itself with /choose so browser/device Back does not reopen the timed welcome screen.
 */
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { View } from "react-native";
import tw from "twrnc";

export default function WelcomeScreen() {
  const router = useRouter();

  useEffect(() => {
    // Cancel the scheduled redirect if navigation removes this screen first.
    const timeout = setTimeout(() => router.replace("/choose"), 1500);
    return () => clearTimeout(timeout);
  }, [router]);

  return (
    <View style={tw`flex-1 items-center justify-center bg-white px-6`}>
      <Image
        source={require("../../assets/images/logo.png")}
        style={tw`w-52 h-52 mb-4`}
        contentFit="contain"
      />
    </View>
  );
}
