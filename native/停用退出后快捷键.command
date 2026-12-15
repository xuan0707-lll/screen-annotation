#!/bin/bash
# 仅供用户手动运行。只管理当前用户的屏幕批注快捷键助手。
set -eu
export PATH=/usr/bin:/bin:/usr/sbin:/sbin
umask 077
fail() { printf '%s\n' "$*" >&2; exit 1; }
uid=$(id -u)
[[ "$uid" != 0 && "$HOME" == /* ]] || fail "请以当前登录用户双击运行，无需管理员权限。"
bundle=local.inspiration.annotation.preview
label="$bundle.shortcut"
domain="gui/$uid"
service="$domain/$label"
agents="$HOME/Library/LaunchAgents"
plist="$agents/$label.plist"
data="$HOME/Library/Application Support/screen-annotation-preview"
dir="$data/shortcut"
helper="$dir/屏幕批注快捷键"
personal="$HOME/Applications/屏幕批注.app"
system="/Applications/屏幕批注.app"
value() { plutil -extract "$1" raw -o - "$2" 2>/dev/null; }

for file in "$data" "$dir" "$agents" "$plist" "$helper" "$dir/state.json" "$dir/launch-check.json"; do
    [[ ! -L "$file" ]] || fail "目标包含符号链接，未更改任何文件。请核对 $file"
done
for file in "$plist" "$helper" "$dir/state.json" "$dir/launch-check.json"; do
    [[ ! -e "$file" || ( -f "$file" && -O "$file" ) ]] || fail "文件不属于当前用户或类型不符，已停止。请核对 $file"
done
if [[ -f "$plist" ]]; then
    [[ "$(value Label "$plist")" == "$label" && "$(value ProgramArguments.0 "$plist")" == "$helper" ]] ||
        fail "同名登录项指向其他程序，未做改动。请核对 $plist"
elif [[ -f "$helper" ]]; then
    fail "发现没有配套登录项的同名文件，已停止。请核对 $helper"
fi
loaded=0
if info=$(launchctl print "$service" 2>/dev/null); then
    [[ -f "$plist" && "$info" == *"program = $helper"$'\n'* && "$info" == *"path = $plist"$'\n'* ]] ||
        fail "正在运行的同名登录项与本工具不匹配，未做改动。"
    loaded=1
fi
processes=$(ps -axo comm=) || fail "无法检查主程序状态。"
if grep -Fxq -e "$personal/Contents/MacOS/屏幕批注" -e "$system/Contents/MacOS/屏幕批注" <<< "$processes"; then
    fail "请先保存素材，在菜单栏选择「退出屏幕批注」，再双击本脚本。"
fi
if [[ ! -e "$plist" ]]; then
    printf '当前没有已安装的屏幕批注快捷键助手。\n'
    exit 0
fi
if [[ "$loaded" == 1 ]]; then
    launchctl bootout "$service" || fail "未能停用快捷键助手，保留原有配置。"
fi
rm -f "$helper" "$dir/state.json" "$dir/launch-check.json" "$plist"
rmdir "$dir" 2>/dev/null || true
printf '退出后快捷键已停用。主程序运行时仍可使用设置中的快捷键。你的应用、设置和素材均已保留。\n'
