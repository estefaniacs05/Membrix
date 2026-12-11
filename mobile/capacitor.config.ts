import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.membrix.app',
  appName: 'Membrix',
  webDir: 'www',
  server: {
    // Permite llamar al API por http en desarrollo (Android)
    androidScheme: 'http',
    cleartext: true
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert']
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_icon_config_sample',
      iconColor: '#4F46E5'
    }
  }
};

export default config;
