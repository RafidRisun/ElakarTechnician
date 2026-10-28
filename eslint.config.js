/**
 * Project lint policy. In addition to Expo rules, import boundaries keep domain/transport/cache code independent of feature UI and keep shared components reusable.
 */
// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ["dist/*", "dist-native/**", "backend/**", ".local/**"],
  },
  {
    files: [
      "src/domain/**/*.ts",
      "src/lib/http/**/*.{ts,tsx}",
      "src/lib/query/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/components/**", "@/features/**", "@/data/**"],
              message:
                "Infrastructure and domain definitions must not depend on feature UI or presentation metadata.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/components/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/features/**"],
              message:
                "Keep feature workflows in src/features and shared UI independent of feature internals.",
            },
          ],
        },
      ],
    },
  },
]);
