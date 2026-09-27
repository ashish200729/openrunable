module.exports = {
  packagerConfig: {
    name: 'OpenRunable',
    asar: true
  },
  makers: [
    { name: '@electron-forge/maker-squirrel', config: { name: 'OpenRunable' } },
    { name: '@electron-forge/maker-zip', platforms: ['darwin'] }
  ],
  plugins: [
    {
      name: '@electron-forge/plugin-vite',
      config: {
        build: [
          { entry: 'src/main/index.ts', config: 'vite.main.config.mts' },
          { entry: 'src/preload/index.ts', config: 'vite.preload.config.mts' }
        ],
        renderer: [{ name: 'main_window', config: 'vite.renderer.config.mts' }]
      }
    }
  ]
};
