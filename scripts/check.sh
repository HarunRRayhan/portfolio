#!/usr/bin/env bash
# Run the PR checks locally, in the same order as .github/workflows/ci.yml.
#
#   scripts/check.sh           everything CI runs except the browser suite
#   scripts/check.sh --quick   typecheck and PHPUnit only (no build)
#   scripts/check.sh --browser everything, then the Playwright browser suite
#
# Keep the step list in step with the `application` job in ci.yml.
set -euo pipefail

cd "$(dirname "$0")/.."

mode=full
case "${1:-}" in
  '') ;;
  --quick) mode=quick ;;
  --browser) mode=browser ;;
  *) echo "Usage: scripts/check.sh [--quick|--browser]" >&2; exit 2 ;;
esac

# The locked Laravel dependencies need PHP 8.4 or 8.5. Prefer Homebrew's 8.5
# when the default `php` is something else, and fail early when neither fits.
php_ok() { "$1" -r 'exit(PHP_VERSION_ID >= 80400 && PHP_VERSION_ID < 80600 ? 0 : 1);' 2>/dev/null; }
if ! php_ok php; then
  for dir in /opt/homebrew/opt/php@8.5/bin /usr/local/opt/php@8.5/bin; do
    if [ -x "$dir/php" ] && php_ok "$dir/php"; then PATH="$dir:$PATH"; break; fi
  done
fi
if ! php_ok php; then
  echo "PHP 8.4 or 8.5 is required; found: $(php -r 'echo PHP_VERSION;' 2>/dev/null || echo none)." >&2
  echo "Install it (brew install php@8.5) or put it first on PATH." >&2
  exit 1
fi
export PATH

[ -d vendor ] || { echo "vendor/ is missing. Run: composer install" >&2; exit 1; }
[ -d node_modules ] || { echo "node_modules/ is missing. Run: npm ci" >&2; exit 1; }

started=$SECONDS
step() {
  printf '\n\033[1m==> %s\033[0m\n' "$*"
  "$@"
}

step vendor/bin/pint --test
step npm run lint
step npm run format:check

if [ "$mode" = quick ]; then
  step npm run typecheck
  step php -d memory_limit=512M vendor/bin/phpunit
else
  step node --test tests/frontend/directory-badge-slider.test.mjs
  step node --test tests/frontend/post-to-markdown.test.mjs tests/frontend/copy-text.test.mjs tests/frontend/agent-targets.test.mjs
  step npm run test:images
  step node --test scripts/cloudflare-waf/cloudflare-waf.test.mjs
  step npm run build
  for test in seo-head blog services pages blog-startup; do
    step node "tests/ssr/$test.test.mjs"
  done
  step python3 -m unittest discover -s tests/operations -p 'test_*.py'
  step php -d memory_limit=512M vendor/bin/phpunit
  if [ "$mode" = browser ]; then
    BROWSER_TEST_SSR=1 step npm run test:browser
  fi
  step bash -n scripts/run-scheduler.sh scripts/monitor-recovery.sh scripts/monitor-production.sh scripts/check.sh
fi

printf '\n\033[1;32mAll checks passed\033[0m (%s, %ss)\n' "$mode" "$((SECONDS - started))"
