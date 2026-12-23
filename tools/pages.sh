#!/bin/zsh
# tools/pages.sh <folder>: puts an already built and tested folder on the branch gh-pages, from which GitHub serves the playable game.
set -e; cd "${0:h}/.."; D=${1:?which folder?}; grep -q '<title>Drone Lisbon' "$D/index.html" || { echo "$D is not Drone Lisbon"; exit 1; }
R=$(git remote get-url origin); [[ $R == */drone-lisbon.git ]] || { echo "origin is not drone-lisbon"; exit 1; }
N=$(git config user.name); M=$(git config user.email); T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
cp -R "$D"/. "$T"/; touch "$T/.nojekyll"; cd "$T"; git init -q -b gh-pages; git config user.name "$N"; git config user.email "$M"; git add -A; git commit -q -m "Playable build"
git push -q --force "$R" gh-pages; echo "pushed $(git ls-files | wc -l | tr -d ' ') files"
