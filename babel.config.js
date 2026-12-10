module.exports = function (api) {
  api.cache(true);
  return {
    // babel-preset-expo 가 react-native-worklets 플러그인을 자동으로 추가한다 (Reanimated 4).
    presets: ["babel-preset-expo"],
  };
};
