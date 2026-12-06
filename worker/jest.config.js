export default {
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.js'],
  transform: {},
  testTimeout: 20000,
  globalSetup: '<rootDir>/tests/support/globalSetup.js'
};
