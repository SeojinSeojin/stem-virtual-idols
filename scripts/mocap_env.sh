# Sourced by scripts/mocap.sh: matching NVIDIA user libraries if needed (gpu_env.sh), plus the EGL vendor file MediaPipe uses.
source "$(dirname "${BASH_SOURCE[0]}")/gpu_env.sh"
if [ -n "${VK_ICD_FILENAMES:-}" ]; then
  _d="$(dirname "$VK_ICD_FILENAMES")"
  if [ -f "$_d/libEGL_nvidia.so.0" ]; then
    printf '{"file_format_version":"1.0.0","ICD":{"library_path":"%s/libEGL_nvidia.so.0"}}\n' "$_d" > "$_d/egl.json"
    export __EGL_VENDOR_LIBRARY_FILENAMES="$_d/egl.json"
  fi
fi
