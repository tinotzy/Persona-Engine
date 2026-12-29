plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.minichess.floating"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.minichess.floating"
        minSdk = 26
        targetSdk = 34
        versionCode = 1
        versionName = "0.2.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        // Universal by default; opt-in ARM64-only diagnostic APK keeps the same app and NNUE.
        val requestedAbi = providers.gradleProperty("personaAbi").orNull
        require(requestedAbi == null || requestedAbi == "arm64-v8a") { "Unsupported personaAbi: $requestedAbi" }
        ndk { abiFilters += if (requestedAbi == null) listOf("arm64-v8a", "armeabi-v7a", "x86_64") else listOf(requestedAbi) }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    androidTestImplementation("androidx.test:runner:1.6.2")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
}

// Stockfish is packaged as an executable ELF in jniLibs so Android extracts it
// into nativeLibraryDir with executable permissions.
android {
    packaging {
        jniLibs.useLegacyPackaging = true
    }
}
