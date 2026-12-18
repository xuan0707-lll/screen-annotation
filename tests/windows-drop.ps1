# Windows OLE drop target in a separate process, on the hosted runner only.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') { throw 'Hosted runner required' }
Add-Type -ReferencedAssemblies System.Windows.Forms,System.Drawing -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using System.Drawing;
public class AttachmentTest : Form {
    [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] static extern void mouse_event(uint flags, uint dx, uint dy, uint value, UIntPtr extra);
    [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Point pt);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr hwnd, int cmd);
    readonly Timer step = new Timer();
    int tick = 0;
    Point start, target;
    string[] paths;
    string formats = "no DragEnter";
    string problem;
    bool pressed;
    public AttachmentTest(int x, int y) {
        Text = "PNG attachment test";
        StartPosition = FormStartPosition.Manual;
        Bounds = new Rectangle(48,48,280,180);
        TopMost = true;
        AllowDrop = true;
        start = new Point(x,y);
        DragEnter += (sender,e) => {
            formats = String.Join(",",e.Data.GetFormats());
            e.Effect = e.Data.GetDataPresent(DataFormats.FileDrop) ? DragDropEffects.Copy : DragDropEffects.None;
        };
        DragOver += (sender,e) => e.Effect=DragDropEffects.Copy;
        DragDrop += (sender,e) => paths=(string[])e.Data.GetData(DataFormats.FileDrop);
        Shown += (sender,e) => {
            ShowWindow(Handle,5);
            target = PointToScreen(new Point(100,80));
            step.Interval = 36;
            step.Start();
        };
        step.Tick += MoveMouse;
    }
    void ReleaseButton() {
        if (pressed) mouse_event(4,0,0,0,UIntPtr.Zero);
        pressed=false;
    }
    void MoveMouse(object sender,EventArgs e) {
        tick++;
        if (tick==8 || tick==42) {
            if (WindowFromPoint(target)!=Handle) {
                problem="Test receiver obscured at "+target+" tick "+tick;
                Close();
                return;
            }
        }
        if (tick==9) SetCursorPos(start.X,start.Y);
        if (tick==12) { pressed=true; mouse_event(2,0,0,0,UIntPtr.Zero); }
        if (tick>15 && tick<=39) {
            int i=tick-15;
            SetCursorPos(start.X+(target.X-start.X)*i/24,start.Y+(target.Y-start.Y)*i/24);
        }
        if (tick==46) ReleaseButton();
        if (tick>=58) Close();
    }
    public static string[] Run(int x, int y) {
        if (x<360 || y<240) throw new Exception("Unexpected tray position");
        using(var test = new AttachmentTest(x,y)) {
            try { Application.Run(test); }
            finally { test.step.Dispose(); test.ReleaseButton(); }
            if (test.problem!=null) throw new Exception(test.problem);
            if (test.paths==null || test.paths.Length==0) throw new Exception("No Windows files. Observed: "+test.formats);
            return test.paths;
        }
    }
}
'@
$files = [AttachmentTest]::Run([int]$env:TRAY_X,[int]$env:TRAY_Y)
[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject @($files) -Compress)))
