#!/usr/bin/env bash
set -Eeuo pipefail

fail() {
  printf '::error::%s\n' "$1" >&2
  exit 1
}

required_files=(
  "README.md"
  "docs/ROADMAP.md"
  "docs/ARCHITECTURE-PRINCIPLES.md"
  "docs/INFRASTRUCTURE-BASELINE.md"
  "docs/RELIABILITY-AND-RECOVERY.md"
  "docs/REPOSITORY-STRUCTURE.md"
  "infra/README.md"
  "ops/README.md"
  "security/README.md"
  "tests/README.md"
)

for file in "${required_files[@]}"; do
  [[ -s "$file" ]] || fail "Required foundation file is missing or empty: $file"
done

# Fail on common private-key headers. This is a basic guard, not a complete secret scanner.
if grep -R -n -E --exclude-dir=.git --exclude='*.md' \
  -- '-----BEGIN (RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----' .; then
  fail "A private-key header was found in a non-documentation file."
fi

# Ensure the repository has not accidentally committed common local secret files.
if find . -path './.git' -prune -o -type f \( \
  -name '.env' -o -name '.env.*' -o -name '*.pem' -o -name '*.key' \
  \) -print | grep -q .; then
  fail "A local environment or private-key file was found. Keep secrets outside Git."
fi

printf 'Foundation validation passed: %s required files checked.\n' "${#required_files[@]}"
printf 'Note: this check is not a substitute for a dedicated secret scanner or security review.\n'
