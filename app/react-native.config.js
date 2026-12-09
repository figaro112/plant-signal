// npm installs these for expo-router, which needs them only for drawers and the JavaScript stack.
// The app uses neither, so they are left out of the native build, which makes it much shorter.
const unused = ['react-native-gesture-handler', 'react-native-reanimated', 'react-native-worklets'];

module.exports = {
  dependencies: Object.fromEntries(unused.map((name) => [name, { platforms: { android: null, ios: null } }])),
};
