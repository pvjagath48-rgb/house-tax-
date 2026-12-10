# NIVARA — 3D Architecture

## Scene

The homepage uses a lightweight CSS 3D architectural composition. It combines layered perspective planes, glass facades, illuminated floor lines, atmospheric bloom and a subtle pointer-responsive camera angle.

The architecture remains visually fixed; animation is applied to reflections and lighting rather than rotating or physically moving the building.

## Performance

- No WebGL runtime or model download is required for the hero.
- Pointer movement updates only a small perspective transform.
- Glass sweeps and lighting pulses use compositor-friendly CSS transforms and opacity.
- The scene is hidden/reduced in the mobile layout.
- `prefers-reduced-motion` renders a static CSS fallback.

## Remaining Enhancements

Before an external deployment, optional improvements may include:

- A compressed `.glb` civic building model
- Hover labels for architectural layers
- Orbit controls for an explicit property-explorer section
- Texture compression with KTX2
