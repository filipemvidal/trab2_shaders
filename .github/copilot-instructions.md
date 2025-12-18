# Copilot Instructions

## Project Scope
- Single-page Three.js scene defined by [index.html](index.html); modules load directly from threejs.org via import maps, so keep client-side only.
- Core runtime lives in [script.js](script.js): bootstraps renderer, loads custom GLSL via `fetch`, wires orbit controls, and owns all uniforms.

## Rendering Pipeline
- Water mesh is a 10x10 plane (`THREE.PlaneGeometry`) rotated flat; `water.material` is a `THREE.ShaderMaterial` populated with merged uniforms (common + custom).
- A depth pre-pass runs each frame: hide water, assign `scene.overrideMaterial = depthMaterial`, render into `renderTarget`, then feed `renderTarget.texture` into the fragment shader as `tDepth`.
- Fragment shader [frag.glsl](frag.glsl) compares per-fragment depth against the off-screen depth to derive foam coverage and uses a dudv map (`assets/foam.png`) for distortion.
- Vertex shader [vert.glsl](vert.glsl) relies entirely on Three include chunks; keep attributes/uniform names consistent with built-in chunks when extending.

## Particle Workflow
- Particle system resides in [ParticleSystem.js](ParticleSystem.js) and exposes `ParticleSystem` (instanced mesh) plus lightweight `Particle` objects.
- `ParticleSystem.init()` must be called once with a non-indexed geometry and material; it builds an `InstancedMesh` and stores a dynamic `t` attribute used for dissolve timing.
- `updateParticles()` in [script.js](script.js) continuously emits particles around the unit circle, randomizes `lifetime`/`size`, and calls `particleSystem.update(delta)`; preserve this flow when adding forces or spawn logic.
- Shader-based dissolve for particles is injected via `onBeforeCompile`, so when changing particle materials retain the `attribute float t` + `varying float vT` additions.

## Assets & Uniforms
- All textures live under [assets/](assets); `foam.png` doubles as dudv, `noise.jpg` feeds the particle alpha map. Keep tiling/filters aligned with the current `RepeatWrapping` + `NearestFilter` setup.
- Custom uniform blocks (`biasMultiplier`, `material.diffuseColor`, etc.) are defined inline in [script.js](script.js); update that source of truth if you add shader params.
- `water.material.uniforms.resolution` must be updated on resize alongside the render target dimensions; follow the pattern in `onWindowResize()`.

## Dev Workflow & Tips
- Serve the folder via any static server (`python3 -m http.server`, `npx http-server`, etc.) so `fetch("vert.glsl")`/`fetch("frag.glsl")` succeeds; direct `file://` loads will fail.
- For quick shader iteration, edit [frag.glsl](frag.glsl) or [vert.glsl](vert.glsl) and reload; no build step exists, so keep files small and avoid bundler-specific syntax.
- Orbit camera defaults are tuned to showcase the water plane plus scene sphere; when adding props, stay near the origin so foam/depth effects remain visible.
- Respect the Portuguese checklist in [to-do.txt](to-do.txt) when expanding the scene (islands, underwater life, caustics) to stay aligned with assignment goals.

## To-do Checklist
- Objetos 3D
    - Uma extensão de água considerável (que alcance visualmente o horizonte);
    - Um fundo visível abaixo da superfície da água com ao menos uma ilha 
    acima da superfície;
    - Um ou mais elementos acima da superfície da água (i.e. um navio);
    - Um ou mais elementos abaixo da superfície da água (i.e. peixes).

- Shader
    - Ondas;
    - Refração;
    - Espuma (na interseção entre a superfície da água e outros objetos);
    - Cáustica (fisicamente correta, não o truque da textura).