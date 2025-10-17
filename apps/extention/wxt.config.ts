import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'wxt';

const dirname = path.dirname(fileURLToPath(import.meta.url));
// Use the CommonJS build because the published ESM bundle ships invalid syntax.
const easSdkCjsEntry = path.resolve(
  dirname,
  '../../node_modules/@ethereum-attestation-service/eas-sdk/dist/lib.commonjs/index.js'
);

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  webExt: {
    startUrls: ['https://google.com/'],
    openDevtools: true,
    openConsole: true
  },
  alias: {
    '@': path.resolve(__dirname, './'),
  },
  manifest: {
    name: 'yo!',
    description: 'Your onchain buddy',
    version: '0.0.1',
    permissions: ['sidePanel', 'tabs', 'storage'],
    // host_permissions: ["<all_urls>"],
    side_panel: {
      default_path: 'sidepanel.html'
    },
    action: {
      default_title: 'Open Sidepanel'
    }
  },
  vite: () => ({
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        '@ethereum-attestation-service/eas-sdk': easSdkCjsEntry,
      },
    },
    // server: {
    //   hmr: {
    //     overlay: false,
    //   },
    // },
    define: {global: 'window'},
    optimizeDeps: {
      include: ['@coinbase/onchainkit']
    },
  }),
});
