# Bike NYC

[bikearoundnyc.com](https://bikearoundnyc.com) running on [ThreeRT](https://threert.dev)'s native WebGPU renderer.

Open it in the ThreeRT app: `threert://github.com/doodlewind/bike-nyc-rt` · [page](https://threert.dev/bike-nyc/)

W/S pedal and brake, A/D steer, M opens the map.

This repository holds only the adaptation. The game's own code and assets are its authors' work and are not in it.

## How it works

The published game runs as it is, with its own three.js. `src/` supplies what ThreeRT's page does not have:

- `prelude.ts`, `hub.js`, `pack.js`: the game's many workers share six native threads, within the native limits on messages, buffers and bytes in flight.
- `worker-pictures.js`, `worker-gzip.js`, `page-gzip.js`: picture decoding and decompression.
- `edits.ts`: exact-text changes to the published script. The build stops if one no longer fits.

## Limits

- Raster only, no ray tracing.
- No reverb: the client has no convolution.
- Tested off screen on an Apple M5 (macOS). Not yet tested in the app's window or on other systems.

## Build

`mirror/` (not included) must hold a copy of the published site: `index.html`, `code/`, `files/`. The scripts expect a ThreeRT checkout with its dependencies at `../ThreeRT-bike`.

```sh
node tools/build.ts        # .threert/package
tools/deploy.sh            # threert.dev/bike-nyc/
node tools/check-live.ts   # re-hashes every published file
```

`tools/go.sh` and `tools/run.sh` play the package off screen with a test player that is not part of this repository.
