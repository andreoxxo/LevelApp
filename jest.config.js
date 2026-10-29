/** Solo web por ahora (docs/02 §9). Al exportar a nativo, cambiar a la preset `jest-expo/universal`. */
module.exports = {
  preset: 'jest-expo/web',
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  testPathIgnorePatterns: ['/node_modules/', '/dist/'],
};
