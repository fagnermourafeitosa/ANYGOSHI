#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p vendor/whisper
cd vendor/whisper
fetch_checked() {
  if ! echo "$2  $1" | shasum -a 256 --check --status; then
    curl -fLsS "$3" -o "$1.part"
    echo "$2  $1.part" | shasum -a 256 --check
    mv "$1.part" "$1"
  fi
}
fetch_checked source.tar.gz 166140e9a6d8a36f787a2bd77f8f44dd64874f12dd8359ff7c1f4f9acb86202e https://github.com/ggml-org/whisper.cpp/archive/refs/tags/v1.7.6.tar.gz
tar xzf source.tar.gz
cmake -S whisper.cpp-1.7.6 -B build -DGGML_METAL=OFF -DWHISPER_BUILD_TESTS=OFF -DCMAKE_BUILD_TYPE=Release
cmake --build build --target whisper-cli -j 4
fetch_checked base.bin 60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin
