#!/bin/zsh -l
cd "$(dirname "$0")"
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! command -v node >/dev/null; then
  echo "Node.js が見つかりません。https://nodejs.org/ から入れて、もう一度開いてください。"
else
  node tools/lock-data.mjs
fi
echo; echo "このウィンドウは閉じてかまいません。"
