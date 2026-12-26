plugins {
    alias(libs.plugins.android.test)
    alias(libs.plugins.baselineprofile)
}

android {
    namespace = "bot.dusk.baselineprofile"
    compileSdk {
        version = release(37) { minorApiLevel = 1 }
    }
    defaultConfig {
        minSdk = 29
        targetSdk = 36
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        // emulators are fine for relative numbers; real devices drop this
        testInstrumentationRunnerArguments["androidx.benchmark.suppressErrors"] = "EMULATOR,LOW-BATTERY,DEBUGGABLE"
    }
    targetProjectPath = ":app"
    // the flows (pairing, screens) are shared by the benchmark and baselineprofile modules
    sourceSets.getByName("main").kotlin.srcDir("../benchmark/src/shared/java")
}

kotlin { jvmToolchain(21) }

baselineProfile {
    // ANDROID_SERIAL picks the device; never a gradle-managed one
    useConnectedDevices = true
}

dependencies {
    implementation(libs.androidx.test.ext.junit)
    implementation(libs.androidx.test.runner)
    implementation(libs.androidx.uiautomator)
    implementation(libs.androidx.benchmark.macro.junit4)
}
