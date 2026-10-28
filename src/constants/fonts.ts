/**
 * Local font names and assets loaded by the root layout. Keep these keys aligned with the fontFamily values used by shared text components.
 */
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
