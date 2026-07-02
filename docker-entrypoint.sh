#!/bin/sh
set -e

# Hostinger VPS Dashboard — container entrypoint
# Fixes ownership of mounted volumes when the container starts as root,
# then drops privileges to the dedicated hvd user.

DATA_DIR=/app/dashboard/data
SECURITY_DIR=/app/.cybersecurityContext

if [ "$(id -u)" = "0" ]; then
  # Ensure the non-root user can write to persisted directories.
  # Errors are ignored because the config mount may be read-only.
  chown -R hvd:hvd "$DATA_DIR" "$SECURITY_DIR" 2>/dev/null || true

  # Re-run the original command as the unprivileged hvd user.
  exec gosu hvd "$@"
fi

exec "$@"
