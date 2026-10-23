export const fontFamilies = {
  bengaliHeading: "LiSubhaLetterpress",
  englishHeading: "AveriaSerifLibre-Regular",
  englishHeadingBold: "AveriaSerifLibre-Bold",
};

// Runtime loading also works in Expo Go; no native rebuild or remote font request.
export const fontAssets = {
  [fontFamilies.bengaliHeading]: require("../../assets/fonts/Unicode/Li Subha Letterpress Unicode.ttf"),
  [fontFamilies.englishHeading]: require("../../assets/fonts/AveriaSerifLibre/AveriaSerifLibre-Regular.ttf"),
  [fontFamilies.englishHeadingBold]: require("../../assets/fonts/AveriaSerifLibre/AveriaSerifLibre-Bold.ttf"),
};
