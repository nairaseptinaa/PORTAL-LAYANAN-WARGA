// jsdom (Jest 29) belum menyediakan TextEncoder; auth-core.js memakainya di hashPw().
const { TextEncoder } = require("node:util");
global.TextEncoder = TextEncoder;
