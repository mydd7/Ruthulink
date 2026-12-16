// Reanimated 4 ships a Jest resolver that swaps native worklets for the
// web implementation under test.
module.exports = {
  preset: 'jest-expo',
  testMatch: ['**/*.test.{ts,tsx}'],
  resolver: 'react-native-reanimated/jest/resolver',
};
