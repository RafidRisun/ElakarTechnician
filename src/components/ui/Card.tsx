/**
 * Shared illustrated service/choice card. It can navigate to a route, call a selection handler, or remain read-only when neither action is provided.
 */
import { AppText as Text, colors, HeadingText } from "@/components/app-ui";
import { Image } from "expo-image";
import { Href, useRouter } from "expo-router";
import { ComponentProps } from "react";
import { Pressable, View } from "react-native";
import tw from "twrnc";

type CardOption = {
  title: string;
  detail: string;
  image: ComponentProps<typeof Image>["source"];
  route?: Href;
};

export default function Card({
  option,
  onPress,
  selected,
}: {
  option: CardOption;
  onPress?: () => void;
  selected?: boolean;
}) {
  const router = useRouter();
  const base = [
    tw`w-full overflow-hidden bg-white`,
    { borderBottomWidth: 4, borderBottomColor: colors.urmi },
  ];
  const content = (
    <>
      <Image
        source={option.image}
        style={tw`w-36 h-full absolute right-0 top-0`}
        contentFit="contain"
        contentPosition="right center"
      />

      <View style={tw`w-full flex items-start p-5`}>
        <HeadingText style={tw`text-xl font-semibold`}>
          {option.title}
        </HeadingText>
        <Text style={tw`text-sm leading-5 text-gray-500 mt-1`}>
          {option.detail}
        </Text>
      </View>
    </>
  );
  // A profile's selected service uses the same art/layout without being editable.
  if (!onPress && !option.route) return <View style={base}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={option.title}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={
        onPress ??
        (() => {
          if (option.route) router.push(option.route);
        })
      }
      style={({ pressed }) => [
        base,
        selected && tw`bg-blue-50`,
        pressed && tw`bg-gray-50 opacity-80`,
      ]}
    >
      {content}
    </Pressable>
  );
}
