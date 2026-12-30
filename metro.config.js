// Metro resolver fix for react-native-cashfree-pg-sdk@2.6.1.
//
// The published package's compiled entry (lib/commonjs|module/index.js)
// contains `require("../package.json")` which resolves to lib/package.json —
// a file that is NOT published — so any resolver that ignores the package's
// `react-native` field (e.g. the Expo server/web bundle) fails with
// "Unable to resolve ../package.json". The package's intended entry is
// `src/index` (its `react-native` field), which imports the package-root
// package.json correctly. We pin that entry for native platforms and stub
// the module on web, where native checkout is unsupported anyway — the
// app's cashfreeCheckout adapter already degrades to an honest
// "development build required" message when the module is absent.
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const config = getDefaultConfig(projectRoot);

const CASHFREE_ENTRY = path.resolve(
  projectRoot,
  'node_modules/react-native-cashfree-pg-sdk/src/index.js',
);
const CASHFREE_WEB_STUB = path.resolve(projectRoot, 'metro-stubs/cashfree-pg-web.js');
const CASHFREE_PACKAGES = new Set([
  'react-native-cashfree-pg-sdk',
  'cashfree-pg-api-contract',
]);

const upstreamResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (CASHFREE_PACKAGES.has(moduleName)) {
    if (platform === 'web') {
      return { type: 'sourceFile', filePath: CASHFREE_WEB_STUB };
    }
    if (moduleName === 'react-native-cashfree-pg-sdk') {
      return { type: 'sourceFile', filePath: CASHFREE_ENTRY };
    }
  }
  if (upstreamResolveRequest) {
    return upstreamResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
