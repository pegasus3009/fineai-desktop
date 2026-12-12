Add-Type @'
using System;
using System.Runtime.InteropServices;
public class FineForeground {
 [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L,T,R,B; }
 [StructLayout(LayoutKind.Sequential)] public struct MON { public int Size; public RECT Bounds, Work; public int Flags; }
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
 [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr h, int flags);
 [DllImport("user32.dll")] public static extern bool GetMonitorInfo(IntPtr h, ref MON m);
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
 [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
}
'@
[FineForeground]::SetProcessDPIAware() | Out-Null
while ($true) {
 try {
  $h=[FineForeground]::GetForegroundWindow(); $r=New-Object FineForeground+RECT; $m=New-Object FineForeground+MON; $m.Size=[Runtime.InteropServices.Marshal]::SizeOf($m); [uint32]$owner=0
  [FineForeground]::GetWindowThreadProcessId($h,[ref]$owner) | Out-Null
  $ok=[FineForeground]::GetWindowRect($h,[ref]$r) -and [FineForeground]::GetMonitorInfo([FineForeground]::MonitorFromWindow($h,2),[ref]$m)
  $full=$ok -and $r.L -le $m.Bounds.L -and $r.T -le $m.Bounds.T -and $r.R -ge $m.Bounds.R -and $r.B -ge $m.Bounds.B
  if($full){ Write-Output "$owner" }else{ Write-Output '0' }
 } catch { Write-Output '0' }
 Start-Sleep -Milliseconds 1500
}
