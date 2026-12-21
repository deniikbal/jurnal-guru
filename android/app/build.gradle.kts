plugins {
    id("com.android.application")
}

android {
    namespace = "id.my.bethari.jurnal"
    compileSdk = 35

    defaultConfig {
        applicationId = "id.my.bethari.jurnal"
        minSdk = 26
        targetSdk = 34
        versionCode = 11
        versionName = "2.8.1"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
