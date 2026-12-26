StreamClip for X 1.0 • Chrome desktop

Extract the archive to a permanent folder. Open chrome://extensions, turn on
Developer mode, click Load unpacked and select the folder containing manifest.json.
Pin StreamClip, open an individual X post, refresh and play the clip.
Click StreamClip, select a resolution, and click Download MP4 with audio.
Keep the save tab open until ready. Close it afterward to release memory.

The badge counts up to 10 recent X HLS playlists per tab. Autoplay and preloading
can change their order. If a playlist expires, reload the original post and play it
again. Downloads run in memory and are best for short, finished clips. Direct MP4,
live and protected streams are outside the scope. Use only with permission.

Permissions and design
worker.js observes video.twimg.com requests from X, stores recent playlist links
in Chrome session storage, and opens save.html. The extension asks for X host
access to observe the request initiator and video.twimg.com for media access.
save.js filters the master to your chosen resolution and matching audio group,
then assembles the MP4 locally. Media fetches omit credentials. No telemetry,
external scripts, account sign-in or separate FFmpeg installation is required.

Bundled unmodified Mediabunny 1.66.8, dist/bundles/mediabunny.min.mjs.
MPL 2.0 license included. Source code for the bundled library is available at
https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.8.tgz (package/src).
