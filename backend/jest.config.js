module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.js'],
  globalSetup: '<rootDir>/tests/support/globalSetup.js',
  setupFiles: ['<rootDir>/tests/support/useTestDatabase.js']
};
