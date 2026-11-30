#!/bin/zsh
cd "$HOME/Desktop/IonicRide-Automation/tools/noon-helper" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
node hub.mjs
