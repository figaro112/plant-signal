const { withGradleProperties } = require('expo/config-plugins');

// Expo raises CMake's path limit to 1024 characters, which fails on Windows unless long paths are
// turned on. 0 keeps CMake's own limit (250 on Windows), so it shortens long paths instead.
const key = 'expo.android.cmakeObjectPathMax';

module.exports = (config) =>
  withGradleProperties(config, (gradle) => {
    gradle.modResults = gradle.modResults.filter((item) => item.key !== key);
    gradle.modResults.push({ type: 'property', key, value: '0' });
    return gradle;
  });
