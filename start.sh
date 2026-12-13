#!/usr/bin/env bash
# Abre o Anygoshi: instala dependências se faltarem, gera o build e inicia o Electron.
set -euo pipefail
cd "$(dirname "$0")"
[ -d node_modules ] || npm install
npm start
