#!/usr/bin/env bash
# Explicit one-time publication of this project's source to a NEW public GitHub repository.
set -euo pipefail
cd "$(dirname "$0")/.."
for required in gh git; do
    command -v "$required" >/dev/null || { echo "Нужна команда $required" >&2; exit 1; }
done
NAME="${1:-kasumi-sudoku-android}"
[[ "$NAME" =~ ^[a-zA-Z0-9][a-zA-Z0-9_-]*$ ]] || { echo "Некорректное имя репозитория" >&2; exit 1; }
if [[ ! -d .git ]]; then
    git init -b main
    git add .gitignore .github/workflows/android.yml README.md app/src/main tools tests
    git -c user.name='Kasumi Sudoku' -c user.email='kasumi@example.invalid' commit -m 'Судоку Касуми для Android'
fi
if git remote get-url origin >/dev/null 2>&1; then
    echo 'У проекта уже есть origin. Повторное создание отменено.' >&2; exit 1
fi
if [[ -n "$(git status --porcelain --untracked-files=normal)" ]]; then
    echo 'Перед публикацией сохраните изменения в Git.' >&2; exit 1
fi
if ! gh auth status --hostname github.com >/dev/null 2>&1; then
    gh auth login --hostname github.com --web --git-protocol https --scopes workflow
fi
OWNER="$(gh api user --jq .login)"
REPO="$OWNER/$NAME"
gh repo create "$REPO" --public --description 'Судоку Касуми · 500 уровней, задачи дня и достижения · Android' --disable-wiki
git remote add origin "https://github.com/$REPO.git"
if [[ -n "${KASUMI_KEYSTORE:-}" && -n "${KASUMI_PASSWORD:-}" ]]; then
    base64 < "$KASUMI_KEYSTORE" | tr -d '\n' | gh secret set KASUMI_KEY_B64 --repo "$REPO"
    printf '%s' "$KASUMI_PASSWORD" | gh secret set KASUMI_PASSWORD --repo "$REPO"
fi
git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push -u origin HEAD:main
git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push origin HEAD:refs/tags/v1.0.0
printf 'https://github.com/%s/actions\nhttps://github.com/%s/releases\n' "$REPO" "$REPO"
