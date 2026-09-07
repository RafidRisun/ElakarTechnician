import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { View } from "react-native";
import tw from "twrnc";

export default function WelcomeScreen() {
  const router = useRouter();

  useEffect(() => {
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
