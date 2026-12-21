#!/bin/sh
# Copy only what the app needs into a new folder, ready to publish.
# usage: scripts/build-site.sh FOLDER
set -eu

if [ $# -ne 1 ]; then
  echo "usage: $0 FOLDER" >&2
  exit 2
fi
mkdir -p "$(dirname "$1")"
mkdir "$1" # fails if it exists, so old files are never published by accident

# package.json is here because the page reads its version from it.
cp -R index.html css js data package.json LICENSE "$1"
