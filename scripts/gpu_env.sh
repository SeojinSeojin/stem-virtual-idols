# Sourced helper: make headless Chrome use the GPU when the loaded NVIDIA kernel module and the installed user
# libraries differ (an unattended driver upgrade without a reboot). Chrome otherwise drops to CPU rendering silently.
# Downloads the user libraries that match the RUNNING module into .tools/nvidia/<version> and points Vulkan at them.
# Nothing is installed system-wide. No-op when the versions agree. A reboot is the permanent fix.
gpu_env() {
  local root have ver dir f run tmp
  root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
  [ -r /proc/driver/nvidia/version ] || return 0
  ver="$(grep -oE 'Kernel Module +[0-9.]+' /proc/driver/nvidia/version | grep -oE '[0-9.]+$')"
  [ -n "$ver" ] || return 0
  have="$(ldconfig -p | grep -oE '/[^ ]*x86_64[^ ]*libGLX_nvidia\.so\.0' | head -1)"
  [ -n "$have" ] && [[ "$(readlink -f "$have")" == *".$ver" ]] && return 0
  dir="$root/.tools/nvidia/$ver"
  if [ ! -s "$dir/libGLX_nvidia.so.$ver" ]; then
    echo "[gpu_env] kernel module $ver does not match the installed libraries; fetching matching ones into $dir" >&2
    tmp="$(mktemp -d)"; run="NVIDIA-Linux-x86_64-$ver.run"
    curl -fsSL "https://us.download.nvidia.com/tesla/$ver/$run" -o "$tmp/$run" ||
      curl -fsSL "https://download.nvidia.com/XFree86/Linux-x86_64/$ver/$run" -o "$tmp/$run" || { rm -rf "$tmp"; return 1; }
    sh "$tmp/$run" --extract-only --target "$tmp/x" >/dev/null 2>&1 || { rm -rf "$tmp"; return 1; }
    mkdir -p "$dir"
    for f in GLX_nvidia EGL_nvidia nvidia-eglcore nvidia-glcore nvidia-gpucomp nvidia-ml nvidia-rtcore nvidia-tls nvidia-glsi nvidia-glvkspirv nvidia-allocator; do
      [ -f "$tmp/x/lib$f.so.$ver" ] && cp "$tmp/x/lib$f.so.$ver" "$dir/"
    done
    rm -rf "$tmp"
  fi
  for f in "$dir"/lib*.so."$ver"; do ln -sf "$(basename "$f")" "${f%."$ver"}.0"; ln -sf "$(basename "$f")" "${f%."$ver"}.1"; done
  printf '{"file_format_version":"1.0.1","ICD":{"library_path":"%s/libGLX_nvidia.so.0","api_version":"1.4.312"}}\n' "$dir" > "$dir/icd.json"
  export VK_ICD_FILENAMES="$dir/icd.json" VK_DRIVER_FILES="$dir/icd.json" LD_LIBRARY_PATH="$dir${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
}
gpu_env
