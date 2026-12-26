#!/bin/bash
# Перевірки креслярки в Chromium: bash tests/run.sh [назви…] — без назв усі. Частина k з n: SHARD=k/n bash tests/run.sh
# Потрібні node, playwright і повна історія git (старі версії сторінки беруться з неї). Усі дані в тестах вигадані.
set -u; cd "$(dirname "$0")/.."; O=$PWD/tests/.out; rm -rf "$O"; mkdir -p "$O/up" "$O/upnew" "$O/site" "$O/out"
ALL="sv n l al map ns pz nx p1 net adr w x h bk kp ar fs ark cd nt nt2 tm th fb zm ap ac vq vf vn w3 d3 ub br tr gv g ga ak lt up2 bri win vo2 gd bw gp tk lk sd pf r4:a r4:b r4:c r4:d r4:e cal:a cal:b cal:c"
L=("$@"); [ $# = 0 ] && read -ra L <<<"$ALL"
if [ -n "${SHARD:-}" ]; then k=${SHARD%/*}; n=${SHARD#*/}; M=(); for i in "${!L[@]}"; do [ $((i % n + 1)) = "$k" ] && M+=("${L[$i]}"); done; L=("${M[@]}"); fi
git show a4ab564:index.html >"$O/old103.html" && git show 8476770:index.html >"$O/idx118.html" || { echo "немає повної історії git"; exit 1; }
git archive a4ab564 | tar -x -C "$O/up"                                   # стара v 1.03 — з неї перевіряється оновлення
F=$(git ls-files | grep -vE '^(tests|android|ios|desktop|supabase|\.github)/'); tar -c $F | tar -x -C "$O/upnew"; tar -c $F | tar -x -C "$O/site"
python3 tools/test-site.py "$O/site" >/dev/null || exit 1
P=(); s(){ (cd "$1" && exec python3 -m http.server "$2" >/dev/null 2>&1) & P+=($!); }
s "$PWD" 8765; s "$O/up" 8795; s "$O/site" 8790; trap 'kill "${P[@]}" 2>/dev/null' EXIT; sleep 1
one(){ t=$1; n=${t%%:*}; a=${t#"$n"}; f=$2/o_${t/:/_}; for try in 1 2; do timeout 100 node "tests/$n.js" "$2" ${a#:} >"$f" 2>&1; c=$?
 if [ $c = 0 ] && ! grep -qE '^FAIL|(^|\] )BAD' "$f"; then echo "ok   $t$([ $try = 2 ] && echo ' (з другого разу)')"; return 0; fi; done
 echo "FAIL $t (код $c)"; grep -E 'FAIL|Error' "$f" | cut -c1-400 | head -5; return 1; }; export -f one
printf '%s\n' "${L[@]}" | xargs -P "${J:-4}" -I{} bash -c 'one {} '"'$O'"; c=$?
[ $c = 0 ] && echo "УСЕ ДОБРЕ: ${#L[@]}" || echo "Є ПОМИЛКИ"; exit $c
