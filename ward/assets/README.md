# Ward 13 asset checklist

All files are included. See [credits and licenses](CREDITS.md) for the adapted character meshes, revolver and metal textures. Include the revolver credit when redistributing it. Replace individual files under `ward/assets/models/` without editing the simulation. Keep lowercase filenames. Serve over HTTP and reload after replacing a file.

| GLB | Animation clips | Rig or orientation |
|---|---|---|
| `zombie_patient.glb` | `Idle`, `Wake`, `Walk`, `Bite` (or `Attack`) | Humanoid below. Bite contact follows the combat clock. |
| `witch.glb` | `Idle` | Humanoid below. The game bends the legs to sit and turns the head. |
| `survivor.glb`, `porter.glb`, `matron.glb`, `dwarf.glb` | `Idle`, `Walk` | The Portrait material uses textures/cast.png, assigned at runtime by assets.js. Gear attaches to `HandR`. |
| `revolver.glb`, `medical_pipe.glb` | None | Barrel or long axis along +X. Origin at center. |
| `radar.glb`, `book.glb`, `crystal.glb`, `eye.glb` | None | Upright, facing −Z. |
| `wheelchair.glb`, `gurney.glb` | None | Chair faces −Z. Bed runs along X. |

**Bone names** are case sensitive. Use Y up, −Z forward, neutral standing bind pose, no root motion, and one skin. The starter rig uses metres. Size is normalized at load time. The live WebGL renderer uses the full set of joints below, with local X flexion and Y yaw. The embedded clips remain available for asset previews. In play, `ward/poses.js` drives the skeleton directly from distance, facing and simulation timestamps. Keep the bind-pose proportions when replacing meshes so knees and hands still reach the ground.

- `Hips` → `Spine` → `Head`
- `Spine` → `ArmL` → `ForearmL` → `HandL` and `ArmR` → `ForearmR` → `HandR`
- `Hips` → `LegL` → `KneeL` and `LegR` → `KneeR`

Export self-contained GLB 2.0 with embedded textures and baked clips, without Draco, Meshopt or KTX2 compression. Other included models are static.

- Inventory and hands — `ammunition.glb`, `bandage.glb`, `crowbar.glb`, `iv_stand.glb`, `key.glb`, `map.glb`, `hand.glb`, `flashlight.glb`
- Clothing — `coat.glb`, `gown.glb`, `mask.glb`, `glasses.glb`, `headlamp.glb`
- Fixtures — `breaker.glb`, `cover.glb`, `lever.glb`, `chest.glb`, `lid.glb`, `desk.glb`, `exit.glb`, `monitor.glb`, `rack.glb`, `shelf.glb`

**Textures** go in `ward/assets/textures/`. For each prefix `floor`, `wall`, `ceiling` and `detail`, supply `_color.jpg` (sRGB), `_normal.jpg` (linear, OpenGL convention) and `_roughness.jpg` (linear). Detail maps add wear to vertex-painted models. Authored material maps take precedence.

Use the source folder for replacements. The downloadable single-file preview embeds a snapshot of these assets.
