#!/usr/bin/env bash
# Isolated VRoid Studio 2.5.0 session. See docs/REPRODUCIBILITY.md.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
cd "$root/.tools/vroid"
export DISPLAY=:${VROID_DISPLAY:-79}
export WINEPREFIX="$PWD/p25" WINEDEBUG=-all
app="$WINEPREFIX/drive_c/users/$USER/AppData/Local/Programs/VRoidStudio/2.5.0"
if [[ ! -f "$app/VRoidStudio.exe" ]]; then
  echo "Install the official 2.5.0 build into $WINEPREFIX first." >&2
  exit 1
fi
if [[ -e /tmp/.X11-unix/X${DISPLAY#:} ]]; then
  echo "$DISPLAY is occupied. Choose a free VROID_DISPLAY." >&2
  exit 1
fi
for dll in dxgi d3d11; do
  cmp "dxvk-2.5.3/x64/$dll.dll" "$app/$dll.dll"
done
export XAUTHORITY="$PWD/display-${DISPLAY#:}.auth"
umask 077
touch "$XAUTHORITY"
xauth -f "$XAUTHORITY" add "$DISPLAY" . "$(mcookie)"
/usr/lib/xorg/Xorg "$DISPLAY" -noreset -nolisten tcp -novtswitch -sharevts \
  -auth "$XAUTHORITY" -config "$root/scripts/vroid_dummy.conf" \
  -modulepath "$PWD/dummy/usr/lib/xorg/modules,/usr/lib/xorg/modules" \
  -logfile "$PWD/display-${DISPLAY#:}.log" >"$PWD/xorg.out" 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
for i in {1..40}; do
  kill -0 "$server"
  if xrandr 2>/dev/null | grep -q '1600x900_60 .*60.00[*]'; then break; fi
  sleep .25
done
xrandr | grep '1600x900_60 .*60.00[*]'
export WINEDLLOVERRIDES='dxgi,d3d11=n' DXVK_FRAME_RATE=30
mkdir -p "$WINEPREFIX/drive_c/looks" "$WINEPREFIX/drive_c/users/$USER/AppData/LocalLow/pixiv/VRoid Studio/custom_items"
echo "For xdotool in another shell: export DISPLAY=$DISPLAY XAUTHORITY='$XAUTHORITY'"
wine "$app/VRoidStudio.exe" -screen-fullscreen 0 -screen-width 1280 -screen-height 720 \
  -logFile 'C:\studio.log' >wine25.log 2>&1 &
studio=$!
timeout 60 xdotool search --sync --onlyvisible --name 'VRoid Studio 2.5.0' windowfocus
wait "$studio"
