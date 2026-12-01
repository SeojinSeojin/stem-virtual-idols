// Chrome GPU flags per platform. Override with STEM_GL=vulkan|egl|default.
export function glArgs() {
  const mode = process.env.STEM_GL || (process.platform === 'linux' ? 'vulkan' : 'default');
  const base = ['--enable-gpu', '--ignore-gpu-blocklist'];
  if (mode === 'vulkan') return [...base, '--use-angle=vulkan', '--enable-features=Vulkan', '--disable-vulkan-surface'];
  if (mode === 'egl') return [...base, '--use-gl=angle', '--use-angle=gl-egl'];
  return base; // macOS: Metal via ANGLE by default
}
