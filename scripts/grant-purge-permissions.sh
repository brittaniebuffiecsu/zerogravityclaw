#!/bin/bash
# scripts/grant-purge-permissions.sh
# Grants ZeroGravityClaw passwordless permission to run 'purge' in the background

echo "=================================================="
echo "    ZeroGravityClaw Memory Optimization Setup     "
echo "=================================================="
echo ""
echo "This script will pop up a macOS password prompt."
echo "It asks for your password once to authorize ZGC to"
echo "run the 'purge' command in the background."
echo ""
echo "Applying settings via AppleScript..."

# We use osascript to securely prompt the user for their password once.
osascript -e 'do shell script "mkdir -p /private/etc/sudoers.d && echo \"%admin ALL=(ALL) NOPASSWD: /usr/sbin/purge\" > /private/etc/sudoers.d/zgc_purge && chmod 440 /private/etc/sudoers.d/zgc_purge" with administrator privileges'

if [ $? -eq 0 ]; then
  echo ""
  echo "✅ Success! ZeroGravityClaw can now automatically purge memory."
else
  echo ""
  echo "❌ Failed to grant permissions. You may have cancelled the prompt."
fi
