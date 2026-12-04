#!/usr/bin/env bash
# 원본 영상을 웹용으로 압축해 assets/에 같은 파일명으로 저장한다. 오디오는 제거.
# 사용법: scripts/compress.sh 원본.mov [CRF(23~28, 기본 26)]
set -euo pipefail
IN="${1:?사용법: scripts/compress.sh 원본영상 [CRF]}"
CRF="${2:-26}"
OUT="$(cd "$(dirname "$0")/.." && pwd)/assets"
mkdir -p "$OUT/video"

# 1080p H.264 (데스크톱)
ffmpeg -y -i "$IN" -an -vf "scale='min(1920,iw)':-2" -c:v libx264 -crf "$CRF" -preset veryfast \
  -pix_fmt yuv420p -movflags +faststart "$OUT/video/intro.mp4"
# 720p H.264 (모바일, 화면 폭 768px 미만)
ffmpeg -y -i "$IN" -an -vf "scale='min(1280,iw)':-2" -c:v libx264 -crf "$((CRF + 2))" -preset veryfast \
  -pix_fmt yuv420p -movflags +faststart "$OUT/video/intro-720.mp4"
# WebM VP9 (지원 브라우저에서 우선 사용)
ffmpeg -y -i "$IN" -an -vf "scale='min(1920,iw)':-2" -c:v libvpx-vp9 -crf $((CRF + 10)) -b:v 0 \
  -deadline good -cpu-used 4 "$OUT/video/intro.webm"
# 포스터 (첫 프레임)
ffmpeg -y -i "$IN" -frames:v 1 -vf "scale='min(1280,iw)':-2" -c:v libwebp -quality 75 "$OUT/poster.webp"

ls -lh "$OUT/video" "$OUT/poster.webp"
