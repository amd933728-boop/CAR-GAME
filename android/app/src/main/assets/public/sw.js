/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "92ccb5f568c01f8e4c27cc8730633ba9"
  }, {
    "url": "pwa-512x512.png",
    "revision": "9a1f1919e104759bb4fdf7070eec7ab6"
  }, {
    "url": "pwa-192x192.png",
    "revision": "c6aec5aac9d504acedcbedc52fe84a59"
  }, {
    "url": "privacy-policy.html",
    "revision": "da75de377534b042d4ce4624880bd787"
  }, {
    "url": "index.html",
    "revision": "c908e3eda381d2d6f0b08376bc8fdc4f"
  }, {
    "url": "icon.svg",
    "revision": "5f4b02894425b8b0335c9800565d1bd3"
  }, {
    "url": "favicon.ico",
    "revision": "57e33dcab9fcd24b0f6bc34de1c55ea0"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "3f5c6f2402b777fd149f34ac3e2d7b87"
  }, {
    "url": "src/assets/images/splash_hero_racing_1797269987576.jpg",
    "revision": "f78f63942de55f42b101fa53d9cee1dd"
  }, {
    "url": "src/assets/images/mascot_sad_1797177289634.jpg",
    "revision": "3c49cf109d1a7dacb554b2df4b560b32"
  }, {
    "url": "src/assets/images/mascot_grumpy_1797177288395.jpg",
    "revision": "919706235e9c47aa72d71f08dfbddf4f"
  }, {
    "url": "src/assets/images/mascot_cheerful_1797177286676.jpg",
    "revision": "a7fc468f9f4ab8a53a2aac41c5571df0"
  }, {
    "url": "src/assets/images/mascot_alert_1797177287785.jpg",
    "revision": "c84b13de37e60f7c506dfbcc98b32a6e"
  }, {
    "url": "src/assets/images/app_icon_racing_1797269986829.jpg",
    "revision": "31069a547e4d1d4b98274c6ab4f121c5"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/index-DOplh114.js",
    "revision": null
  }, {
    "url": "assets/index-CP1FagNy.css",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_2026-12-13-11-29-53-74_b5a5c5cb02ca09c784c5d88160e2ec24_eca500e3.jpg",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "3f5c6f2402b777fd149f34ac3e2d7b87"
  }, {
    "url": "favicon.ico",
    "revision": "57e33dcab9fcd24b0f6bc34de1c55ea0"
  }, {
    "url": "icon.svg",
    "revision": "5f4b02894425b8b0335c9800565d1bd3"
  }, {
    "url": "pwa-192x192.png",
    "revision": "c6aec5aac9d504acedcbedc52fe84a59"
  }, {
    "url": "pwa-512x512.png",
    "revision": "9a1f1919e104759bb4fdf7070eec7ab6"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "92ccb5f568c01f8e4c27cc8730633ba9"
  }, {
    "url": "manifest.webmanifest",
    "revision": "6d6061ec009a27a77ef3814828fe4334"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
