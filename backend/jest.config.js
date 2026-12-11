module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  roots: ["<rootDir>/src"],
  testMatch: ["**/?(*.)+(spec|test).ts"],
  collectCoverageFrom: ["src/modules/**/service.ts"],
  coverageThreshold: {
    "src/modules/**/service.ts": {
      lines: 90,
      functions: 90
    }
  }
};
