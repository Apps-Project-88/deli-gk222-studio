# DeliScan Studio — GK222 Hardware Light & UVC Bridge (http://127.0.0.1:47899)
# Zero dependencies: uses built-in Windows PowerShell + DirectShow IAMVideoProcAmp/IAMCameraControl/IKsControl.
$ErrorActionPreference = "SilentlyContinue"
$port = 47899

$csCode = @"
using System;
using System.Runtime.InteropServices;

public class Gk222HardwareBridge {
    [ComImport, Guid("62BE5D10-60EB-11d0-BD3B-00A0C911CE86")] class CreateDevEnum {}
    [ComImport, Guid("29840822-5B84-11D0-BD3B-00A0C911CE86"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface ICreateDevEnum { int CreateClassEnumerator(ref Guid pType, out System.Runtime.InteropServices.ComTypes.IEnumMoniker ppEnumMoniker, int dwFlags); }
    [ComImport, Guid("55272A00-42CB-11CE-8135-00AA004BB851"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IPropertyBag { int Read([MarshalAs(UnmanagedType.LPWStr)] string propName, out object ptrVar, IntPtr errorLog); }
    [ComImport, Guid("C6E13360-30AC-11D0-A18C-00A0C9118956"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAMVideoProcAmp {
        [PreserveSig] int GetRange(int Property, out int pMin, out int pMax, out int pSteppingDelta, out int pDefault, out int pCapsFlags);
        [PreserveSig] int Set(int Property, int lValue, int Flags);
        [PreserveSig] int Get(int Property, out int lValue, out int Flags);
    }
    [ComImport, Guid("C6E13370-30AC-11D0-A18C-00A0C9118956"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAMCameraControl {
        [PreserveSig] int GetRange(int Property, out int pMin, out int pMax, out int pSteppingDelta, out int pDefault, out int pCapsFlags);
        [PreserveSig] int Set(int Property, int lValue, int Flags);
        [PreserveSig] int Get(int Property, out int lValue, out int Flags);
    }
    [ComImport, Guid("28F54685-06FD-11D2-B27A-00A0C9223196"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IKsControl {
        [PreserveSig] int KsProperty(IntPtr Property, uint PropertyLength, IntPtr PropertyData, uint DataLength, out uint BytesReturned);
        [PreserveSig] int KsMethod(IntPtr Method, uint MethodLength, IntPtr MethodData, uint DataLength, out uint BytesReturned);
        [PreserveSig] int KsEvent(IntPtr Event, uint EventLength, IntPtr EventData, uint DataLength, out uint BytesReturned);
    }
    [StructLayout(LayoutKind.Sequential)]
    struct KSP_NODE { public Guid Set; public uint Id; public uint Flags; public uint NodeId; public uint Reserved; }

    private static readonly Guid SonixXuGuid = new Guid("28f03370-6311-4a2e-ba2c-6890eb334016");

    private static object FindGk222Filter(out string deviceName) {
        deviceName = "";
        try {
            var devEnum = (ICreateDevEnum)new CreateDevEnum();
            var cat = new Guid("860BB310-5D01-11D0-BD3B-00A0C911CE86");
            System.Runtime.InteropServices.ComTypes.IEnumMoniker enumMon;
            devEnum.CreateClassEnumerator(ref cat, out enumMon, 0);
            if (enumMon == null) return null;
            var monArr = new System.Runtime.InteropServices.ComTypes.IMoniker[1];
            while (enumMon.Next(1, monArr, IntPtr.Zero) == 0) {
                object bagObj; var bagGuid = typeof(IPropertyBag).GUID;
                monArr[0].BindToStorage(null, null, ref bagGuid, out bagObj);
                object nameObj; ((IPropertyBag)bagObj).Read("FriendlyName", out nameObj, IntPtr.Zero);
                string name = nameObj as string ?? "";
                if (name.IndexOf("GK222", StringComparison.OrdinalIgnoreCase) >= 0 ||
                    name.IndexOf("Deli", StringComparison.OrdinalIgnoreCase) >= 0) {
                    deviceName = name;
                    var filterGuid = new Guid("56a86895-0ad4-11ce-b03a-0020af0ba770");
                    object filterObj;
                    monArr[0].BindToObject(null, null, ref filterGuid, out filterObj);
                    return filterObj;
                }
            }
        } catch {}
        return null;
    }

    public static string GetStatusJson() {
        string devName;
        object filter = FindGk222Filter(out devName);
        if (filter == null) return "{\"ok\":true,\"connected\":false,\"device\":\"\"}";
        int br = 0, ct = 32, wb = 4600, wbF = 1, bl = 1, gn = 0, sh = 3, ex = -6, exF = 1, f = 0;
        var proc = filter as IAMVideoProcAmp;
        if (proc != null) {
            proc.Get(0, out br, out f);
            proc.Get(1, out ct, out f);
            proc.Get(4, out sh, out f);
            proc.Get(7, out wb, out wbF);
            proc.Get(8, out bl, out f);
            proc.Get(9, out gn, out f);
        }
        var cam = filter as IAMCameraControl;
        if (cam != null) {
            cam.Get(4, out ex, out exF);
        }
        int xuLed = 1;
        var ks = filter as IKsControl;
        if (ks != null) {
            var spGet = new KSP_NODE { Set = SonixXuGuid, Id = 1, Flags = 0x10000001u, NodeId = 1, Reserved = 0 };
            IntPtr pGet = Marshal.AllocHGlobal(Marshal.SizeOf(spGet));
            Marshal.StructureToPtr(spGet, pGet, false);
            IntPtr buf = Marshal.AllocHGlobal(4);
            uint ret = 0;
            if (ks.KsProperty(pGet, (uint)Marshal.SizeOf(spGet), buf, 4, out ret) == 0) {
                xuLed = Marshal.ReadInt32(buf) & 0xFF;
            }
            Marshal.FreeHGlobal(buf);
            Marshal.FreeHGlobal(pGet);
        }
        bool ledOn = (xuLed > 0) || (bl > 0);
        int ledLevel = xuLed > 3 ? (bl > 0 ? bl : 1) : xuLed;
        return string.Format(
            "{{\"ok\":true,\"connected\":true,\"device\":\"{0}\",\"ledOn\":{1},\"ledLevel\":{2},\"brightness\":{3},\"contrast\":{4},\"sharpness\":{5},\"whiteBalance\":{6},\"autoWhiteBalance\":{7},\"backlight\":{8},\"gain\":{9},\"exposure\":{10},\"autoExposure\":{11}}}",
            devName.Replace("\"", ""),
            ledOn ? "true" : "false",
            ledLevel,
            br, ct, sh, wb, (wbF == 1 ? "true" : "false"),
            bl, gn, ex, (exF == 1 ? "true" : "false")
        );
    }

    public static string SetLed(bool on, int level) {
        string devName;
        object filter = FindGk222Filter(out devName);
        if (filter == null) return "{\"ok\":false,\"connected\":false}";
        int clampedLevel = on ? Math.Max(1, Math.Min(3, level)) : 0;

        // 1. Write Sonix UVC Extension Unit Sel 1 (0=OFF, 1=Low, 2=Med, 3=High)
        var ks = filter as IKsControl;
        if (ks != null) {
            var spSet = new KSP_NODE { Set = SonixXuGuid, Id = 1, Flags = 0x10000002u, NodeId = 1, Reserved = 0 };
            IntPtr pSet = Marshal.AllocHGlobal(Marshal.SizeOf(spSet));
            Marshal.StructureToPtr(spSet, pSet, false);
            IntPtr buf = Marshal.AllocHGlobal(4);
            Marshal.WriteInt32(buf, clampedLevel);
            uint ret = 0;
            ks.KsProperty(pSet, (uint)Marshal.SizeOf(spSet), buf, 4, out ret);
            Marshal.FreeHGlobal(buf);
            Marshal.FreeHGlobal(pSet);
        }

        // 2. Also sync BacklightCompensation (0..2) so illumination matches
        var proc = filter as IAMVideoProcAmp;
        if (proc != null) {
            int blVal = clampedLevel == 0 ? 0 : (clampedLevel >= 3 ? 2 : 1);
            proc.Set(8, blVal, 2);
        }
        return GetStatusJson();
    }

    public static string ApplyLight(bool autoExp, int expPct, int brPct, int ctPct, bool autoWb, int wbK, int sharp, int gain) {
        string devName;
        object filter = FindGk222Filter(out devName);
        if (filter == null) return "{\"ok\":false,\"connected\":false}";

        var proc = filter as IAMVideoProcAmp;
        if (proc != null) {
            // Map UI brightness (50..160) -> GK222 (-64..64)
            int brHw = (int)Math.Round(((brPct - 50.0) / 110.0) * 128.0 - 64.0);
            proc.Set(0, Math.Max(-64, Math.Min(64, brHw)), 2);

            // Map UI contrast (60..160) -> GK222 (0..64)
            int ctHw = (int)Math.Round(((ctPct - 60.0) / 100.0) * 64.0);
            proc.Set(1, Math.Max(0, Math.Min(64, ctHw)), 2);

            // Sharpness (0..6)
            proc.Set(4, Math.Max(0, Math.Min(6, sharp)), 2);

            // WhiteBalance (2800..6500) flags: 1=Auto, 2=Manual
            int wbClamped = Math.Max(2800, Math.Min(6500, wbK));
            proc.Set(7, wbClamped, autoWb ? 1 : 2);

            // Gain (0..100)
            proc.Set(9, Math.Max(0, Math.Min(100, gain)), 2);
        }

        var cam = filter as IAMCameraControl;
        if (cam != null) {
            // Exposure (-13..-1) flags: 1=Auto, 2=Manual
            int exHw = (int)Math.Round(-13.0 + (expPct / 100.0) * 12.0);
            cam.Set(4, Math.Max(-13, Math.Min(-1, exHw)), autoExp ? 1 : 2);
        }
        return GetStatusJson();
    }
}
"@

Add-Type -TypeDefinition $csCode -ErrorAction Stop

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://127.0.0.1:$port/")
$listener.Prefixes.Add("http://localhost:$port/")
$listener.Start()
Write-Host "GK222 Hardware Light Bridge listening on http://127.0.0.1:$port/ (Ctrl+C to stop)"

while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $req = $ctx.Request
    $res = $ctx.Response
    $res.AddHeader("Access-Control-Allow-Origin", "*")
    $res.AddHeader("Access-Control-Allow-Private-Network", "true")
    $res.AddHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
    $res.AddHeader("Access-Control-Allow-Headers", "Content-Type")

    if ($req.HttpMethod -eq "OPTIONS") {
        $res.StatusCode = 204
        $res.Close()
        continue
    }

    $path = $req.Url.AbsolutePath.ToLower()
    $jsonOut = '{"ok":false}'
    try {
        if ($path -eq "/status") {
            $jsonOut = [Gk222HardwareBridge]::GetStatusJson()
        } elseif ($path -eq "/led" -and $req.HttpMethod -eq "POST") {
            $sr = New-Object System.IO.StreamReader($req.InputStream)
            $body = $sr.ReadToEnd() | ConvertFrom-Json
            $on = [bool]$body.on
            $lvl = if ($null -ne $body.level) { [int]$body.level } else { if ($on) { 2 } else { 0 } }
            $jsonOut = [Gk222HardwareBridge]::SetLed($on, $lvl)
        } elseif ($path -eq "/light" -and $req.HttpMethod -eq "POST") {
            $sr = New-Object System.IO.StreamReader($req.InputStream)
            $body = $sr.ReadToEnd() | ConvertFrom-Json
            $jsonOut = [Gk222HardwareBridge]::ApplyLight(
                [bool]$body.autoExposure,
                [int]$body.exposure,
                [int]$body.brightness,
                [int]$body.contrast,
                [bool]$body.autoWhiteBalance,
                [int]$body.colorTemperature,
                [int]$body.sharpness,
                [int]$body.gain
            )
        }
    } catch {
        $jsonOut = '{"ok":false,"error":"bridge_exception"}'
    }

    $bytes = [System.Text.Encoding]::UTF8.GetBytes($jsonOut)
    $res.ContentType = "application/json"
    $res.ContentLength64 = $bytes.Length
    $res.OutputStream.Write($bytes, 0, $bytes.Length)
    $res.OutputStream.Close()
}
