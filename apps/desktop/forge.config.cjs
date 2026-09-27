module.exports = {
  packagerConfig: {
    name: 'OpenRunable',
    appBundleId: 'com.openrunable.desktop',
    asar: true,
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
    { name: '@electron-forge/maker-squirrel', config: { name: 'OpenRunable' } },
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
  ],
};
