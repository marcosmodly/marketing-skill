#!/usr/bin/env bash
# Smoke-tests both publish scripts with --dry-run and fake credentials: each
# must build its request and exit 0 without sending anything, and each must
# refuse to run with neither --dry-run nor --confirmed.
set -euo pipefail
cd "$(dirname "$0")/../.."

fake=fake-credential-0123456789abcdef
run() {
  local name=$1
  shift
  if ! out=$("$@" 2>&1); then
    echo "FAIL: $name"
    echo "$out"
    exit 1
  fi
  if ! grep -q "DRY RUN" <<<"$out"; then
    echo "FAIL: $name printed no dry-run preview"
    echo "$out"
    exit 1
  fi
  echo "ok: $name"
}

echo '{"hello": "world"}' >/tmp/smoke-payload.json
run webhook env MARKETING_WEBHOOK_URL=https://example.com/hook python3 scripts/publish_webhook.py --dry-run </tmp/smoke-payload.json

d=scripts/publish_direct.py
run linkedin env LINKEDIN_ACCESS_TOKEN=$fake LINKEDIN_AUTHOR_URN=urn:li:person:1 python3 $d --platform linkedin --text hi --dry-run
run x env X_ACCESS_TOKEN=$fake python3 $d --platform x --text hi --dry-run
run meta env META_PAGE_ACCESS_TOKEN=$fake META_PAGE_ID=1 python3 $d --platform meta --text hi --dry-run
run reddit env REDDIT_ACCESS_TOKEN=$fake REDDIT_USER_AGENT=smoke python3 $d --platform reddit --subreddit test --title hi --text hi --dry-run
run discord env DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/1/$fake python3 $d --platform discord --text hi --dry-run
run slack env SLACK_WEBHOOK_URL=https://hooks.slack.com/services/$fake python3 $d --platform slack --text hi --dry-run
run telegram env TELEGRAM_BOT_TOKEN=1:$fake python3 $d --platform telegram --chat-id 1 --text hi --dry-run
run devto env DEVTO_API_KEY=$fake python3 $d --platform devto --title hi --text hi --dry-run
printf 'fake' >/tmp/smoke-video.mp4
run youtube env YOUTUBE_ACCESS_TOKEN=$fake python3 $d --platform youtube --title hi --text hi --video-path /tmp/smoke-video.mp4 --made-for-kids false --dry-run
run instagram env META_PAGE_ACCESS_TOKEN=$fake IG_USER_ID=1 python3 $d --platform instagram --text hi --video-url https://example.com/v.mp4 --dry-run
run tiktok env TIKTOK_ACCESS_TOKEN=$fake python3 $d --platform tiktok --text hi --video-url https://example.com/v.mp4 --dry-run
run youtube-ai env YOUTUBE_ACCESS_TOKEN=$fake python3 $d --platform youtube --title hi --text hi --video-path /tmp/smoke-video.mp4 --made-for-kids false --ai-generated --dry-run
# a realistic AI video carries each platform's own label, and only when asked for
out=$(env TIKTOK_ACCESS_TOKEN=$fake python3 $d --platform tiktok --text hi --video-url https://example.com/v.mp4 --ai-generated --dry-run 2>&1)
grep -q '"is_aigc": true' <<<"$out" || { echo "FAIL: tiktok --ai-generated"; echo "$out"; exit 1; }
out=$(env TIKTOK_ACCESS_TOKEN=$fake python3 $d --platform tiktok --text hi --video-url https://example.com/v.mp4 --dry-run 2>&1)
! grep -q 'is_aigc' <<<"$out" || { echo "FAIL: tiktok labeled without --ai-generated"; exit 1; }
out=$(env META_PAGE_ACCESS_TOKEN=$fake IG_USER_ID=1 python3 $d --platform instagram --text hi --video-url https://example.com/v.mp4 --ai-generated --dry-run 2>&1)
grep -q 'is_ai_generated=true' <<<"$out" || { echo "FAIL: instagram --ai-generated"; echo "$out"; exit 1; }
# too long for the platform: said before anything is sent, counted as the platform counts it
refuses() {
  local name=$1 pattern=$2
  shift 2
  if out=$("$@" --dry-run 2>&1) || ! grep -qF -- "$pattern" <<<"$out"; then echo "FAIL: $name"; echo "$out"; exit 1; fi
  echo "ok: $name"
}
long() { python3 -c "import sys; print('x' * int(sys.argv[1]))" "$1"; }
export LINKEDIN_ACCESS_TOKEN=$fake LINKEDIN_AUTHOR_URN=urn:li:person:1 X_ACCESS_TOKEN=$fake REDDIT_ACCESS_TOKEN=$fake REDDIT_USER_AGENT=smoke
refuses "linkedin over 3000" "Post is 3001 characters" python3 $d --platform linkedin --text "$(long 3001)"
refuses "a reddit title over 300" "--title is 301 characters" python3 $d --platform reddit --subreddit test --title "$(long 301)" --text hi
refuses "an x thread as one post" "looks like a thread" python3 $d --platform x --text "$(printf '1/ one\n\n2/ two')"
out=$(python3 $d --platform x --text "$(long 281)" --dry-run 2>&1)
grep -q "X counts this as 281 characters" <<<"$out" || { echo "FAIL: x over 280 isn't flagged"; echo "$out"; exit 1; }
out=$(python3 $d --platform x --text "$(long 250) https://example.com/$(long 60)" --dry-run 2>&1)
! grep -q "X counts this" <<<"$out" || { echo "FAIL: x counts a link as 23"; echo "$out"; exit 1; }
echo "ok: x over 280, with a link as 23"
unset LINKEDIN_ACCESS_TOKEN LINKEDIN_AUTHOR_URN X_ACCESS_TOKEN REDDIT_ACCESS_TOKEN REDDIT_USER_AGENT

if env X_ACCESS_TOKEN=$fake python3 $d --platform x --text hi --ai-generated --dry-run >/dev/null 2>&1; then
  echo "FAIL: x --ai-generated should refuse"
  exit 1
fi
echo "ok: AI labels"

# covers: TikTok takes a frame time, Instagram a frame time or an image URL
out=$(env TIKTOK_ACCESS_TOKEN=$fake python3 $d --platform tiktok --text hi --video-url https://example.com/v.mp4 --cover-ms 1500 --dry-run 2>&1)
grep -q '"video_cover_timestamp_ms": 1500' <<<"$out" || { echo "FAIL: tiktok --cover-ms"; echo "$out"; exit 1; }
echo "ok: tiktok cover"
out=$(env META_PAGE_ACCESS_TOKEN=$fake IG_USER_ID=1 python3 $d --platform instagram --text hi --video-url https://example.com/v.mp4 --cover-ms 1500 --dry-run 2>&1)
grep -q 'thumb_offset=1500' <<<"$out" || { echo "FAIL: instagram --cover-ms"; echo "$out"; exit 1; }
echo "ok: instagram cover"
if env YOUTUBE_ACCESS_TOKEN=$fake python3 $d --platform youtube --title hi --text hi --video-path /tmp/smoke-video.mp4 --made-for-kids false --cover-ms 0 --dry-run >/dev/null 2>&1; then
  echo "FAIL: youtube accepted --cover-ms"
  exit 1
fi
echo "ok: youtube refuses a cover"

# metrics: read-only, so it runs without --confirmed; checked here as a dry run
metrics() {
  local platform=$1 id=$2
  shift 2
  out=$(env YOUTUBE_ACCESS_TOKEN=$fake META_PAGE_ACCESS_TOKEN=$fake TIKTOK_ACCESS_TOKEN=$fake \
    REDDIT_ACCESS_TOKEN=$fake REDDIT_USER_AGENT=smoke DEVTO_API_KEY=$fake \
    python3 $d --platform $platform --metrics --post-id "$id" --dry-run "$@" 2>&1)
  grep -q "DRY RUN" <<<"$out" && ! grep -q "$fake" <<<"$out" || { echo "FAIL: $platform --metrics"; echo "$out"; exit 1; }
}
for platform in youtube instagram tiktok devto; do
  metrics $platform 123
  echo "ok: $platform metrics"
done
# a Reddit post's link is reduced to its ID
metrics reddit https://www.reddit.com/r/test/comments/abc123/hi/
grep -q "by_id/t3_abc123" <<<"$out" || { echo "FAIL: reddit --metrics post ID"; echo "$out"; exit 1; }
echo "ok: reddit metrics"
# so are a YouTube and a TikTok video's
metrics youtube "https://youtube.com/shorts/dQw4w9WgXcQ?si=x"
grep -q "id=dQw4w9WgXcQ$" <<<"$out" || { echo "FAIL: youtube --metrics link"; echo "$out"; exit 1; }
metrics tiktok https://www.tiktok.com/@me/video/7123456789
grep -q '"7123456789"' <<<"$out" || { echo "FAIL: tiktok --metrics link"; echo "$out"; exit 1; }
echo "ok: video links"
# the old flag name still works
env YOUTUBE_ACCESS_TOKEN=$fake python3 $d --platform youtube --metrics --video-id 123 --dry-run >/dev/null 2>&1 || { echo "FAIL: --video-id alias"; exit 1; }
echo "ok: --video-id alias"
# --log finds the post's row by the ID inside its link
logs=scripts/ci/fixtures/logs
metrics reddit abc123 --log --log-file $logs/post-log.md
grep -q "would update row" <<<"$out" || { echo "FAIL: reddit --metrics --log"; echo "$out"; exit 1; }
metrics reddit zzz999 --log --log-file $logs/post-log.md
grep -q "no row" <<<"$out" || { echo "FAIL: --log should report a missing row"; echo "$out"; exit 1; }
echo "ok: metrics --log"

if env DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/1/$fake python3 $d --platform discord --text hi >/dev/null 2>&1; then
  echo "FAIL: publish_direct.py ran with neither --dry-run nor --confirmed"
  exit 1
fi
echo "ok: refuses without --dry-run or --confirmed"
