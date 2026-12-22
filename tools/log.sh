#!/bin/zsh
# What the last run said, each kind once.
grep -E 'rror|WARN|fps' $(dirname $0)/../stage/run.log | grep -v '"level"' | sed -E 's/the prop [^ ]+/the prop X/' | sort | uniq -c | sort -rn | cut -c1-${1:-300} | head -25
