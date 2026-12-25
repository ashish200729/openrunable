const { FusesPlugin } = require('@electron-forge/plugin-fuses');
const { FuseV1Options, FuseVersion } = require('@electron/fuses');

module.exports = {
  packagerConfig: {
    name: 'OpenRunable',
    appBundleId: 'com.openrunable.desktop',
    appCopyright: 'Copyright © OpenRunable contributors',
    asar: true,
    // Resolves to icon.icns on macOS and icon.ico on Windows.
    icon: 'assets/icon',
    extraResource: [
      'src/renderer/assets/provider-logos/LOBE-ICONS-LICENSE.txt',
      'src/renderer/assets/provider-logos/README.md',
    ],
    extendInfo: {
      NSMicrophoneUsageDescription:
        'OpenRunable Flow needs microphone access to set up dictation when you choose to enable it.',
    },
  },
  makers: [
    { name: '@electron-forge/maker-squirrel', config: { name: 'OpenRunable', setupIcon: 'assets/icon.ico' } },
    { name: '@electron-forge/maker-zip', platforms: ['darwin'] },
  ],
  plugins: [
    {
      name: '@electron-forge/plugin-vite',
      config: {
        build: [
          { entry: 'src/main/index.ts', config: 'vite.main.config.mts' },
          { entry: 'src/preload/index.ts', config: 'vite.preload.config.mts' },
        ],
        renderer: [{ name: 'main_window', config: 'vite.renderer.config.mts' }],
      },
    },
    // Without these, another local program could run code as this app and unlock its saved keys.
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};
