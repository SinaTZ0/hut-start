#!/usr/bin/env bash
# Has Codex write a chapter's Persian text from its brief and screenshots:
#   bash admin-manual-guideline/tools/write-chapter.sh <nn-name>
# Codex writes only inside admin-manual-guideline/; its closing notes (anything unclear in the brief) go to
# chapters/<nn-name>/writer-notes.txt.
set -euo pipefail
cd "$(dirname "$0")/.."
chapter="$1"

images=()
for shot in manual/images/"$chapter"/*.png; do images+=(-i "$shot"); done
names=$(cd manual/images/"$chapter" && ls *.png | sed 's/\.png$//' | paste -sd, -)

cat <<PROMPT | codex exec -C . -s workspace-write -o "chapters/$chapter/writer-notes.txt" "${images[@]}" -
You are writing the Persian text of an admin manual for a university website.
Read writing-guide.md first, then chapters/$chapter/brief.md, and follow both exactly.
The attached images are the chapter's screenshots, named (in attachment order): $names.
The orange numbers are drawn on them later, at the places the brief describes.
Write chapters/$chapter/content.md, plus any other file the brief asks for. Change no other file.
Take your time over the Persian: natural, fluent and easy to read. Be short and direct, as the
guide says: one sentence per step where it can be, nothing the picture already shows, each fact once.
If chapters/$chapter/content.md already exists, rewrite it from scratch to the guide; don't edit it.
The other chapters' content.md files are approved: match their tone, length and wording of shared things,
and don't repeat what they already say.
When done, reply with a short list of anything in the brief you found unclear or contradictory.
PROMPT
