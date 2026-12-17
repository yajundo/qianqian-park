#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$repo_root"

if ! git remote get-url origin >/dev/null 2>&1; then
  echo "缺少 origin 远程仓库，请先关联 GitHub 仓库。" >&2
  exit 1
fi

remote_url="$(git remote get-url origin)"
repo_name="$(basename "$remote_url" .git)"

if [[ -n "${VITE_BASE:-}" ]]; then
  base="$VITE_BASE"
elif [[ "$repo_name" == *.github.io ]]; then
  base="/"
else
  base="/$repo_name/"
fi

echo "构建部署产物，站点路径：$base"
VITE_BASE="$base" pnpm build
touch dist/.nojekyll

deploy_dir="$(mktemp -d)"
cleanup() {
  rm -rf "$deploy_dir"
}
trap cleanup EXIT

cp -R dist/. "$deploy_dir/"
cd "$deploy_dir"
git init -q -b gh-pages
git add -A
git -c user.name="$(git -C "$repo_root" config user.name || echo deploy)" \
    -c user.email="$(git -C "$repo_root" config user.email || echo deploy@example.com)" \
    commit -q -m "Deploy static site"
git remote add origin "$remote_url"
git push -f origin gh-pages

slug="$(echo "$remote_url" | sed -E 's#(git@|https://)github.com[:/]##; s#\.git$##')"
owner="${slug%%/*}"
name="${slug##*/}"
if [[ "$name" == *.github.io ]]; then
  pages_url="https://$owner.github.io/"
else
  pages_url="https://$owner.github.io/$name/"
fi
echo "已推送 gh-pages 分支。GitHub Pages 发布完成后可访问：$pages_url"
