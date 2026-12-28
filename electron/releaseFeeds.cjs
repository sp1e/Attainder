/*! Attainder where a packaged build looks for its updates. AGPL-3.0-or-later. */
// Attainder has no release track of its own yet, and until it has one a packaged
// build updates from nowhere.
//
// Every feed here used to name upstream Open Historia's releases
// (github.com/Open-Historia/open-historia). Attainder's package.json version is
// 0.0.0, so any upstream build counted as newer, and a packaged Attainder found
// one at first launch and installed upstream's game over itself: the installer
// through electron-updater, the app's own files through the update chunks
// (payloadUpdate.cjs), and a player's click through the banner and the beta
// offer.
//
// To give Attainder updates of its own:
//   1. publish releases from this repository's desktop workflows, which publish
//      to github.repository at the tags below;
//   2. set RELEASE_REPO to that repository ("sp1e/Attainder");
//   3. give package.json `build.publish` and electron-builder.beta.yml `publish`
//      generic feeds at .../releases/download/desktop-stable and .../desktop-beta.
// server/releaseFeeds.test.js holds the three together.
//
// No electron in here, so it is tested under bare node.

const RELEASE_REPO = "";

const feedsFor = ({ repo = RELEASE_REPO, isBeta = false, platform = process.platform } = {}) => {
  if (!repo) return { enabled: false, bannerManifest: "", payloadFeed: "", betaDownload: "" };
  const releases = `https://github.com/${repo}/releases`;
  const tag = isBeta ? "desktop-beta" : "desktop-stable";
  return {
    enabled: true,
    // What makes the banner appear: server.js polls it and compares build ids.
    bannerManifest: `${releases}/download/${tag}/latest.json`,
    // The update made of chunks, on a release of its own beside the installers'.
    payloadFeed: `${releases}/download/${tag}-chunks/`,
    // Where the stable app sends a player who wants the beta: the Windows
    // installer itself, and elsewhere the release page, which lists the builds
    // for each system.
    betaDownload: platform === "win32"
      ? `${releases}/download/desktop-beta/Open-Historia-Beta-Setup.exe`
      : `${releases}/tag/desktop-beta`,
  };
};

module.exports = { RELEASE_REPO, feedsFor };
