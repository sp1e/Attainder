/*! Attainder where a packaged build looks for its updates, tests. AGPL-3.0-or-later. */
// Run: node --test server/releaseFeeds.test.js
//
// Attainder is a fork of Open Historia, and every update feed it inherited named
// upstream's releases. Its package.json version is 0.0.0, so any upstream build
// counts as newer: a packaged Attainder found one at first launch and installed
// upstream's game over itself. Until Attainder publishes releases of its own, a
// packaged build must read no feed at all, and when it does publish, every feed
// must name Attainder's repository and nobody else's.

import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { RELEASE_REPO, feedsFor } = require("../electron/releaseFeeds.cjs");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8").replace(/\r\n/g, "\n");
const UPSTREAM_RELEASES = /github\.com\/Open-Historia\/open-historia\/releases/i;
const NO_FEEDS = { enabled: false, bannerManifest: "", payloadFeed: "", betaDownload: "" };

test("Attainder has no release track yet, so a packaged build reads no update feed", () => {
  assert.equal(RELEASE_REPO, "");
  assert.deepEqual(feedsFor(), NO_FEEDS);
  assert.deepEqual(feedsFor({ isBeta: true }), NO_FEEDS);
});

test("a release track, once there is one, is read from that repository at the tags the workflows publish to", () => {
  const releases = "https://github.com/sp1e/Attainder/releases";
  assert.deepEqual(feedsFor({ repo: "sp1e/Attainder", platform: "win32" }), {
    enabled: true,
    bannerManifest: `${releases}/download/desktop-stable/latest.json`,
    payloadFeed: `${releases}/download/desktop-stable-chunks/`,
    betaDownload: `${releases}/download/desktop-beta/Open-Historia-Beta-Setup.exe`,
  });
  const beta = feedsFor({ repo: "sp1e/Attainder", isBeta: true, platform: "linux" });
  assert.equal(beta.bannerManifest, `${releases}/download/desktop-beta/latest.json`);
  assert.equal(beta.payloadFeed, `${releases}/download/desktop-beta-chunks/`);
  // Off Windows the release page, which lists the builds for each system.
  assert.equal(beta.betaDownload, `${releases}/tag/desktop-beta`);
});

test("no update path in the desktop app names upstream's releases", () => {
  for (const name of fs.readdirSync(path.join(ROOT, "electron")).filter((file) => /\.(cjs|html)$/.test(file))) {
    assert.doesNotMatch(read(`electron/${name}`), UPSTREAM_RELEASES, `electron/${name}`);
  }
  // server.js serves the Android tracks as well; the desktop app's is the one
  // this build polls for its banner.
  const manifests = read("server/server.js").match(/const APP_UPDATE_MANIFESTS = \{([\s\S]*?)\n\};/)?.[1] ?? "";
  const desktop = manifests.slice(manifests.indexOf("desktop:"));
  assert.ok(desktop.startsWith("desktop:"), "server.js has no desktop track");
  assert.doesNotMatch(desktop, UPSTREAM_RELEASES, "the banner falls back to upstream's feed");
  // main.cjs hands its own feed to server.js, the stable build's included, so the
  // fallback above is never what a packaged build reads.
  assert.match(read("electron/main.cjs"), /\nprocess\.env\.OH_DESKTOP_UPDATE_URL = FEEDS\.bannerManifest;\n/);
});

test("the packed build carries no update feed while there is no release track", () => {
  // electron-builder writes app-update.yml, the feed electron-updater installs
  // from, out of `publish`. Left out, it is not left empty: with GH_TOKEN set, as
  // in the release workflows, electron-builder picks a GitHub feed by itself.
  // null is the one value that packs no feed.
  const stablePublish = JSON.parse(read("package.json")).build.publish;
  const betaYml = read("electron-builder.beta.yml");
  if (!RELEASE_REPO) {
    assert.equal(stablePublish, null, "package.json build.publish");
    assert.match(betaYml, /^publish: null$/m, "electron-builder.beta.yml publish");
    return;
  }
  const betaUrl = betaYml.match(/^publish:\n\s+- provider: generic\n\s+url: (\S+)/m)?.[1];
  assert.equal(stablePublish?.[0]?.url, `https://github.com/${RELEASE_REPO}/releases/download/desktop-stable`);
  assert.equal(betaUrl, `https://github.com/${RELEASE_REPO}/releases/download/desktop-beta`);
});
