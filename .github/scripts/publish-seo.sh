#!/usr/bin/env bash
set -euo pipefail

# Include newly created pages, not just changes to already tracked pages.
git add producto categoria sitemap.xml
if git diff --cached --quiet; then
  echo "El catálogo SEO ya está actualizado."
else
  git config user.name "paratuhogar-seo-bot"
  git config user.email "seo-bot@users.noreply.github.com"
  git commit -m "Actualizar páginas SEO de productos"
  git pull --rebase
  git push
fi

# GITHUB_TOKEN commits do not trigger a branch-based Pages deployment.
# Check even on a clean rerun, to recover a previously missed build request.
built_sha=$(gh api "repos/${GITHUB_REPOSITORY}/pages/builds/latest" --jq 'if .status == "built" then .commit else "" end' 2>/dev/null || true)
if [ "$built_sha" != "$(git rev-parse HEAD)" ]; then
  gh api --method POST "repos/${GITHUB_REPOSITORY}/pages/builds" --silent
fi
