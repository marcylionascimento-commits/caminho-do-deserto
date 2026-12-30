#!/usr/bin/env bash
set -euo pipefail

export PATH="$HOME/.local/blood:$PATH"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENGINE_DIR="$ROOT_DIR/engine"
OUT_WASM="$ROOT_DIR/web/game.wasm"

mkdir -p "$ROOT_DIR/web"

echo "==> Running Blood unit & property tests..."
(cd "$ENGINE_DIR" && blood test)

echo "==> Running Blood check..."
(cd "$ENGINE_DIR" && blood check)

echo "==> Running Blood lint..."
(cd "$ENGINE_DIR" && blood lint)

echo "==> Building WebAssembly module (wasm32-unknown-unknown)..."
(cd "$ENGINE_DIR" && blood build deserto --target wasm32-unknown-unknown --emit cdylib -o "$OUT_WASM")

WASM_B64="$(base64 -w 0 "$OUT_WASM")"
cat > "$ROOT_DIR/web/game-wasm.js" <<EOF
window.CaminhoDeserto = window.CaminhoDeserto || {};
window.CaminhoDeserto.WASM_B64 = '${WASM_B64}';
EOF

ls -lh "$OUT_WASM" "$ROOT_DIR/web/game-wasm.js"
echo "Gzip bytes: $(gzip -c "$OUT_WASM" | wc -c)"
