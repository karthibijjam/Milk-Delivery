import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.bijjamfarms.milkdelivery',
  appName: 'Bijjam Farms',
  webDir: 'dist',
  server: {
    url: 'https://milkdelivery.bijjamfarms.com',
    cleartext: false,
  },
  android: {
    backgroundColor: '#166534',
  },
};

export default config;
