# Keep JavaScript interface methods callable from KuroDrive web bundle
-keepclassmembers class com.kurodrive.cockpit.MainActivity$KuroDriveNativeInterface {
    public *;
}
-keepattributes JavascriptInterface
