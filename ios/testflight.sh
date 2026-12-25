#!/bin/bash
# Збірка й відправка в TestFlight (GitHub Actions і Codemagic): bash ios/testflight.sh
# Можна запускати в обох місцях одразу: номери збірок різні, у TestFlight ставте будь-яку.
# Потрібні змінні: TEAM_ID, KEY_ID, ISSUER, P8 (вміст файлу .p8). Ключ лежить у тимчасовому файлі лише на час збірки.
set -eo pipefail
cd "$(dirname "$0")/.."
for v in TEAM_ID KEY_ID ISSUER P8; do [ -n "${!v}" ] || { echo "::error::Не додано $v"; exit 1; }; done
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; umask 077
printf '%s\n' "$P8" > "$T/AuthKey.p8"
grep -q 'BEGIN PRIVATE KEY' "$T/AuthKey.p8" || { echo "::error::P8 вставлено не повністю: немає рядка BEGIN PRIVATE KEY"; exit 1; }
run() { "$@" > "$T/x.log" 2>&1 && { tail -5 "$T/x.log"; return 0; }; tail -80 "$T/x.log"; grep -iE "error[: ]" "$T/x.log" | sort -u | head -8 | while read -r l; do echo "::error::$l"; done; return 1; }
command -v xcodegen >/dev/null || brew install xcodegen
xcodebuild -version
python3 tools/ios-web.py
(cd ios && xcodegen generate)
N=$(date -u +%Y%m%d.%-H%M)
# архів без підпису: інакше Apple вимагає хоч один зареєстрований айфон. Підпис для App Store ставиться під час експорту
run xcodebuild archive -project ios/Kreslyarka.xcodeproj -scheme Kreslyarka -destination 'generic/platform=iOS' -archivePath "$T/app.xcarchive" CODE_SIGNING_ALLOWED=NO DEVELOPMENT_TEAM="$TEAM_ID" CURRENT_PROJECT_VERSION="$N"
cp ios/ExportOptions.plist "$T/o.plist"; plutil -insert teamID -string "$TEAM_ID" "$T/o.plist"
run xcodebuild -exportArchive -archivePath "$T/app.xcarchive" -exportOptionsPlist "$T/o.plist" -exportPath "$T/out" -allowProvisioningUpdates -authenticationKeyPath "$T/AuthKey.p8" -authenticationKeyID "$KEY_ID" -authenticationKeyIssuerID "$ISSUER"
echo "::notice::Надіслано в TestFlight: збірка $N"
