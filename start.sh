#!/usr/bin/env bash
# Abre o Anygoshi: instala dependências se faltarem, gera o build e abre o
# Electron como app próprio (via open), para o macOS pedir câmera e microfone
# ao Electron, e não ao Terminal que o iniciou.
set -euo pipefail
cd "$(dirname "$0")"
[ -d node_modules ] || npm install
npm run build
open -n -a "$PWD/node_modules/electron/dist/Electron.app" --args "$PWD"
