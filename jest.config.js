module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  setupFiles: ['<rootDir>/tests/setup-env.js'],
  testMatch: ['**/*.test.js'],
  clearMocks: true,
  collectCoverageFrom: [
    'src/utils/**/*.js',
    'src/services/**/*.js',
    'src/middlewares/**/*.js'
  ],
  coverageDirectory: 'coverage',
  testTimeout: 20000,
  verbose: true
};
