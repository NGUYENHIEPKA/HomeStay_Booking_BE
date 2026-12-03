import os, re
p = "android/app/build.gradle"
g = open(p, encoding="utf-8").read()
signing = '''
    signingConfigs {
        release {
            storeFile file(System.getenv("KS_PATH") ?: "upload.jks")
            storePassword System.getenv("KS_PASSWORD")
            keyAlias "upload"
            keyPassword System.getenv("KS_PASSWORD")
        }
    }
'''
g = re.sub(r"android\s*\{", "android {" + signing, g, count=1)
g = re.sub(r"(buildTypes\s*\{\s*release\s*\{)", r"\1\n            signingConfig signingConfigs.release", g, count=1)
g = re.sub(r"versionCode\s+\d+", 'versionCode (System.getenv("VERSION_CODE") ?: "1").toInteger()', g, count=1)
g = re.sub(r'versionName\s+"[^"]*"', 'versionName "1.0.${System.getenv("VERSION_CODE") ?: "1"}"', g, count=1)
open(p, "w", encoding="utf-8").write(g)
print("patched release signing")
