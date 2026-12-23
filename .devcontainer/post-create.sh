#!/usr/bin/env bash
# Bible-Research post-create. Idempotent. Writes only inside this workspace/venv.
set -euo pipefail
python3 -m venv .venv 2>/dev/null || true
. .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install numpy pandas matplotlib pytest pyyaml requests beautifulsoup4 lxml unicodedata2 regex
# Text tools are Python-first for portability; add system collation tools only per task.
mkdir -p checkpoints logs
python3 -c "import unicodedata,regex; print('bible stack',unicodedata.unidata_version)"
echo "Bible-Research post-create OK $(date -u +%FT%TZ)" | tee -a logs/post-create.log
