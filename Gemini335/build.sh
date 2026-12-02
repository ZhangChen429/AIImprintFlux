#!/usr/bin/env bash
set -euo pipefail
project_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
sdk_root="${ORBBEC_SDK_ROOT:-/opt/OrbbecSDK_v2.10.6}"
cxx="${CXX:-g++}"
if [[ ! -f "$sdk_root/include/libobsensor/ObSensor.hpp" || ! -f "$sdk_root/lib/libOrbbecSDK.so" ]]; then
    echo "Orbbec SDK missing at $sdk_root; see README.md or set ORBBEC_SDK_ROOT." >&2
    exit 1
fi
pkg-config --exists opencv4
mkdir -p "$project_dir/build"
common=(-std=c++17 -O2 -I"$sdk_root/include" -L"$sdk_root/lib" "-Wl,-rpath,$sdk_root/lib")
for app in capture_pointcloud inspect_streams; do
    "$cxx" "${common[@]}" "$project_dir/$app.cpp" -lOrbbecSDK -o "$project_dir/build/$app"
done
# pkg-config supplies separate compiler/linker flags.
read -r -a opencv_flags <<< "$(pkg-config --cflags --libs opencv4)"
"$cxx" "${common[@]}" "$project_dir/live_preview.cpp" -lOrbbecSDK "${opencv_flags[@]}" -o "$project_dir/build/live_preview"
printf 'Built camera examples in %s/build using %s\n' "$project_dir" "$sdk_root"
