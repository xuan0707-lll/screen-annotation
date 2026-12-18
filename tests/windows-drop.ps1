# A real, local FileDrop receiver in the isolated Actions desktop only.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') { throw 'Hosted runner required' }
Add-Type -AssemblyName System.Windows.Forms
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public class TestMouse {
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint value, UIntPtr extra);
}
'@
$x=[int]$env:TRAY_X
$y=[int]$env:TRAY_Y
if ($x -lt 360 -or $y -lt 240) { throw 'Unexpected tray position' }
$form=New-Object Windows.Forms.Form
$form.Text='PNG attachment test'
$form.StartPosition='Manual'
$form.SetBounds(48,48,280,180)
$form.TopMost=$true
$form.AllowDrop=$true
$script:files=@()
$script:entered=$false
$accept = {
  param($sender,$e)
  $script:entered=$true
  if ($e.Data.GetDataPresent([Windows.Forms.DataFormats]::FileDrop)) { $e.Effect=[Windows.Forms.DragDropEffects]::Copy }
}
$form.add_DragEnter($accept)
$form.add_DragOver($accept)
$form.add_DragDrop({ param($sender,$e) $script:files=@($e.Data.GetData([Windows.Forms.DataFormats]::FileDrop)) })
function Pump-Receiver([int]$ms) {
  $watch=[Diagnostics.Stopwatch]::StartNew()
  do { [Windows.Forms.Application]::DoEvents(); Start-Sleep -Milliseconds 8 } while ($watch.ElapsedMilliseconds -lt $ms)
}
try {
  $form.Show()
  Pump-Receiver 300
  $end=$form.PointToScreen([Drawing.Point]::new(100,80))
  if (-not [TestMouse]::SetCursorPos($x,$y)) { throw 'Unavailable test desktop' }
  Pump-Receiver 120
  [TestMouse]::mouse_event(2,0,0,0,[UIntPtr]::Zero)
  try {
    Pump-Receiver 140
    for ($i=1;$i -le 24;$i++) {
      [void][TestMouse]::SetCursorPos($x+($end.X-$x)*$i/24,$y+($end.Y-$y)*$i/24)
      Pump-Receiver 28
    }
    Pump-Receiver 180
  } finally { [TestMouse]::mouse_event(4,0,0,0,[UIntPtr]::Zero) }
  Pump-Receiver 600
  if (-not $script:files.Count) { throw "No file drop received. Drag entered: $script:entered" }
  [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $script:files -Compress)))
} finally { $form.Dispose() }
