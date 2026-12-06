# Asset & Third-Party Licensing

All original game logic, procedural 3D spacecraft/rover geometry, custom surface terrain heightfields, planetary canvas surface textures, bloom/VFX shaders, UI components, and Web Audio synthesis in **Orbital Frontier: Echoes of the First Light** are authored locally and MIT-licensed (`LICENSE`) with zero external network calls at runtime.

## Third-Party Runtime Libraries

1. **Three.js (r170)** (`game/vendor/three.module.min.js`)
   - Copyright: Three.js Authors (`https://threejs.org/`)
   - License: **MIT License** (`https://github.com/mrdoob/three.js/blob/dev/LICENSE`)
   - Vendored locally as a standalone ES module build (zero network requests).

## Local Typography Assets

The two font families bundled under `game/assets/fonts/` are open-source fonts licensed under the **SIL Open Font License, Version 1.1**:

1. **Inter** (`Inter-Regular.ttf`, `Inter-Medium.ttf`, `Inter-SemiBold.ttf`, `Inter-Bold.ttf`)
   - Copyright: The Inter Project Authors (`https://github.com/rsms/inter`)
   - License: SIL Open Font License 1.1 (`http://scripts.sil.org/OFL`)
2. **JetBrains Mono** (`JetBrainsMono-Regular.ttf`, `JetBrainsMono-Bold.ttf`)
   - Copyright: The JetBrains Mono Project Authors (`https://github.com/JetBrains/JetBrainsMono`)
   - License: SIL Open Font License 1.1 (`http://scripts.sil.org/OFL`)

## Competition SDK

- `vendor/makefun-game.ts`: Official make.fun competition library preserved byte-for-byte from the starter kit (`sha256: dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129`).
