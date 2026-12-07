param([long]$Window)
$ErrorActionPreference = 'Stop'
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class FullscreenWindowCheck {
    [StructLayout(LayoutKind.Sequential)] public struct Point { public int X, Y; }
    [StructLayout(LayoutKind.Sequential)] public struct Rect { public int Left, Top, Right, Bottom; }
    [DllImport("user32", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindow(string cls, string name);
    [DllImport("user32")] public static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32")] public static extern bool GetWindowRect(IntPtr hwnd, out Rect bounds);
    [DllImport("user32")] public static extern IntPtr WindowFromPoint(Point point);
    [DllImport("user32")] public static extern IntPtr GetAncestor(IntPtr hwnd, uint flags);
    public static string Verify(IntPtr game) {
        IntPtr taskbar = FindWindow("Shell_TrayWnd", null);
        Rect shell, bounds;
        if (taskbar == IntPtr.Zero || !IsWindowVisible(taskbar) || !GetWindowRect(taskbar, out shell))
            return "No visible Explorer taskbar on this runner.";
        if (!GetWindowRect(game, out bounds)) throw new InvalidOperationException("Game window bounds unavailable");
        int left = Math.Max(shell.Left, bounds.Left), top = Math.Max(shell.Top, bounds.Top);
        int right = Math.Min(shell.Right, bounds.Right), bottom = Math.Min(shell.Bottom, bounds.Bottom);
        if (right <= left || bottom <= top) return "The primary taskbar is outside the game display.";
        Point sample = new Point { X = left + (right-left)/2, Y = top + (bottom-top)/2 };
        if (GetAncestor(WindowFromPoint(sample), 2) != game)
            throw new InvalidOperationException("The fullscreen game does not cover the taskbar area on first show");
        return "The game covers the Explorer taskbar area on first show.";
    }
}
'@
[FullscreenWindowCheck]::Verify([IntPtr]$Window)
