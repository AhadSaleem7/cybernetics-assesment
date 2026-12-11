const path = require('path');

module.exports = {
  rootDir: path.resolve(__dirname, '..'),
  testEnvironment: 'node',
  modulePathIgnorePatterns: ['<rootDir>/infra/.aws-sam/'],
  modulePaths: [path.resolve(__dirname, '../backend/node_modules')],
  moduleNameMapper: {
    '^uuid$': path.resolve(__dirname, '../backend/node_modules/uuid/dist/cjs/index.js'),
  },
  testMatch: ['<rootDir>/tests/**/*.test.js'],
  collectCoverageFrom: [
    'backend/src/**/*.js',
    '!backend/src/server.js',
    '!backend/src/handler.js',
    '!backend/src/scripts/**',
  ],
  coverageDirectory: '<rootDir>/tests/coverage',
  coverageThreshold: {
    global: {
      branches: 55,
      functions: 80,
      lines: 80,
      statements: 80,
    },
  },
  verbose: true,
};
