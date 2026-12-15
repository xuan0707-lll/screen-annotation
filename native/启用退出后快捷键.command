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
selected=""
for app in "$personal" "$system"; do
    [[ -d "$app" && "$(value CFBundleIdentifier "$app/Contents/Info.plist")" == "$bundle" ]] || continue
    [[ -z "$selected" ]] || fail "个人和系统的应用程序文件夹各有一份「屏幕批注」。请只保留准备使用的那份，再重试。"
    [[ ! -L "$app" ]] || fail "请把应用本体复制到应用程序文件夹，不要使用链接。"
    selected=$(cd "$app" && pwd -P)
done
[[ -n "$selected" ]] || fail "请先将屏幕批注.app 复制到 ~/Applications 或 /Applications，然后再双击本脚本。"
sourceFile="$selected/Contents/Resources/屏幕批注快捷键"
[[ -x "$selected/Contents/MacOS/屏幕批注" && -f "$sourceFile" && -x "$sourceFile" && ! -L "$sourceFile" ]] ||
    fail "选中的应用缺少快捷键助手，请检查是否已复制最新的完整版本。"
codesign --verify --strict --deep "$selected" || fail "应用签名检查未通过，请重新取得完整的应用。"

# Read the registration outcome from this process, not an older state file.
check_registration() {
    local pid key error
    for n in {1..50}; do
        pid=$(launchctl print "$service" 2>/dev/null | awk '$1=="pid" && $2=="=" {print $3;exit}')
        if [[ -n "$pid" && "$(value pid "$dir/state.json")" == "$pid" &&
              "$(value appPath "$dir/state.json")" == "$selected" ]]; then
            key=$(value key "$dir/state.json") || key=""
            error=$(value error "$dir/state.json") || error=""
            if [[ -n "$key" && "$error" == 0 && "$key" == "$(value requested "$dir/state.json")" ]]; then
                [[ "$key" != Control+KeyS ]] || key="Control + S"
                printf '已启用退出后快捷键。当前绑定的应用是 %s\n' "$selected"
                printf '主程序退出时，按 %s 验证。若出现批注工具条，可按 Esc 关闭。\n' "$key"
                printf '下次登录时助手会自动运行。如需取消，请退出主程序后双击「停用退出后快捷键.command」。\n'
                return
            fi
            fail "助手已启动，但快捷键注册失败。请检查按键冲突，或打开屏幕批注在设置里更换组合。"
        fi
        sleep 0.2
    done
    fail "未能确认快捷键已注册。请检查「系统设置 → 通用 → 登录项与扩展」是否允许屏幕批注在后台运行。"
}
if [[ "$loaded" == 1 && "$(value ProgramArguments.1 "$plist")" == --app-path &&
      "$(value ProgramArguments.2 "$plist")" == "$selected" ]] && cmp -s "$helper" "$sourceFile"; then
    check_registration
    exit 0
fi

mkdir -p "$agents" "$dir"
stage=$(mktemp -d "$dir/.enable.XXXXXX")
new="$stage/new.plist"
changing=0
cleanup() {
    local rc=$?
    trap - EXIT
    if [[ "$changing" == 1 ]]; then
        if [[ -f "$stage/old.plist" ]]; then mv -f "$stage/old.plist" "$plist"; else rm -f "$plist"; fi
        if [[ -f "$stage/old.helper" ]]; then mv -f "$stage/old.helper" "$helper"; else rm -f "$helper"; fi
        if [[ "$loaded" == 1 ]]; then launchctl bootstrap "$domain" "$plist" || printf '请在重新登录后检查原快捷键。\n' >&2; fi
    fi
    rm -f "$new" "$stage/new.helper" "$stage/old.helper" "$stage/old.plist"
    rmdir "$stage"
    exit "$rc"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
cp "$sourceFile" "$stage/new.helper"
chmod 700 "$stage/new.helper"
cmp -s "$stage/new.helper" "$sourceFile" || fail "复制助手失败。"
plutil -create xml1 "$new"
plutil -insert Label -string "$label" "$new"
plutil -insert ProgramArguments -array "$new"
plutil -insert ProgramArguments.0 -string "$helper" "$new"
plutil -insert ProgramArguments.1 -string --app-path "$new"
plutil -insert ProgramArguments.2 -string "$selected" "$new"
plutil -insert AssociatedBundleIdentifiers -array "$new"
plutil -insert AssociatedBundleIdentifiers.0 -string "$bundle" "$new"
plutil -insert RunAtLoad -bool true "$new"
plutil -insert KeepAlive -bool true "$new"
plutil -insert ThrottleInterval -integer 6 "$new"
plutil -insert ProcessType -string Interactive "$new"
plutil -insert LimitLoadToSessionType -string Aqua "$new"
plutil -lint -s "$new"
if [[ -f "$helper" ]]; then cp -p "$helper" "$stage/old.helper"; fi
if [[ -f "$plist" ]]; then cp -p "$plist" "$stage/old.plist"; fi
if [[ "$loaded" == 1 ]]; then launchctl bootout "$service" || fail "无法停止现有快捷键助手，已取消更新。"; fi
changing=1
mv -f "$stage/new.helper" "$helper"
mv -f "$new" "$plist"
launchctl bootstrap "$domain" "$plist" || fail "未能加载助手，已取消本次安装。请检查后台运行设置。"
changing=0
check_registration
