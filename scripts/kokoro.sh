#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ ! -x /opt/homebrew/bin/espeak-ng && ! -x /usr/local/bin/espeak-ng ]]; then
  echo "Instale o eSpeak NG com brew install espeak-ng." >&2
  exit 1
fi
mkdir -p vendor/kokoro
cd vendor/kokoro
fetch_model() {
  local file
  file="$(basename "$1")"
  if [[ -f "$file" ]] && echo "$2  $file" | shasum -a 256 --check --status; then return; fi
  curl -fLsS "https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/$1" -o "$file.part"
  echo "$2  $file.part" | shasum -a 256 --check
  mv "$file.part" "$file"
}
fetch_model onnx/model_quantized.onnx fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478
fetch_model tokenizer.json 77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34
fetch_model voices/pf_dora.bin 3da7b5b2d91847ebf5646f57631af6ececae3c29a89cd300f06edf9aa6cfe9ee
fetch_model voices/pm_alex.bin 0175c753f59c54e7fd5a995bedef0c5ff2fb67e0043dd3dcb2ae74ec2acbeb2a
fetch_model voices/pm_santa.bin 8b012db3185778afe2e45a62cbad69db73021774fe68dda634bcc748a982eede
