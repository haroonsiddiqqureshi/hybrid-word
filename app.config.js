import 'dotenv/config';

export default ({ config }) => ({
  ...config,
  expo: {
    ...(config.expo || {}),
    scheme: process.env.SCHEME || 'quiz',
    extra: {
      ...((config.expo && config.expo.extra) || {}),
      API_KEY: process.env.API_KEY,
    },
  },
});