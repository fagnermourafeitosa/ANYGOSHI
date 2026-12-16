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
cmake -S whisper.cpp-1.7.6 -B build -DGGML_METAL=ON -DGGML_METAL_EMBED_LIBRARY=ON -DBUILD_SHARED_LIBS=OFF -DWHISPER_BUILD_TESTS=OFF -DCMAKE_BUILD_TYPE=Release
cmake --build build --target whisper-cli -j 8
fetch_checked turbo.bin 394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2 https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo-q5_0.bin
