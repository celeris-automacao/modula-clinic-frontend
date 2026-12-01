module.exports = {
  preset: "jest-expo",
  testMatch: [
    "**/__tests__/**/*.test.tsx",
    "**/__tests__/**/*.test.ts",
  ],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/$1",
  },
  // pnpm stores packages under node_modules/.pnpm/…/node_modules/<pkg>.
  // Jest must transform those paths too, otherwise ESM-syntax source files
  // inside react-native / expo packages cause a SyntaxError.
  transformIgnorePatterns: [
    "node_modules/(?!(\\.pnpm|react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?(/.*)?|@expo-google-fonts(/.*)?|react-navigation|@react-navigation(/.*)?|@unimodules(/.*)?|unimodules|sentry-expo|native-base|react-native-svg|@testing-library))",
  ],
};
