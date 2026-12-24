// app.json holds the settings. This file only adds the Firebase file that
// Android push needs, when the build has one (docs/PUSH_SETUP.md). EAS puts
// the path in GOOGLE_SERVICES_JSON. Without it the app builds as before.
module.exports = ({ config }) => {
  const file = process.env.GOOGLE_SERVICES_JSON;
  return file ? { ...config, android: { ...config.android, googleServicesFile: file } } : config;
};
