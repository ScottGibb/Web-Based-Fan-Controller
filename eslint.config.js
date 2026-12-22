// The frontend loads plain browser scripts, not ES modules.
module.exports = [
  {
    files: ["FrontEnd/src/**/*.js"],
    languageOptions: { sourceType: "script" },
    rules: {
      "no-dupe-keys": "error",
      "no-unreachable": "error",
      "valid-typeof": "error",
    },
  },
];
