// The Homecoming download page (/#/homecoming) reads these.
//
// url: where the .dmg is. It's too big for this repository (GitHub blocks files over 100 MB), so it goes on a release
//   of benshi34/homecoming, named Homecoming.dmg. This link then always gives the newest release's:
//   https://github.com/benshi34/homecoming/releases/latest/download/Homecoming.dmg
//   While it's null, the page's button goes to the install steps on GitHub.
// notarized: true once the .dmg is signed with an Apple Developer ID and notarized. The Open Anyway step goes away.
const download = {
  url: null,
  notarized: false,
};

export default download;
