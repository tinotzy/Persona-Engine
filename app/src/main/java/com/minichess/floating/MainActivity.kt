package com.minichess.floating

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.widget.Button
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import com.google.android.material.switchmaterial.SwitchMaterial

class MainActivity : AppCompatActivity() {

    private lateinit var switchOverlay: SwitchMaterial
    private lateinit var tvStatus: TextView
    private lateinit var btnPermission: Button

    private val overlaySettingsLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) {
        updateUiState()
        if (Settings.canDrawOverlays(this)) {
            Toast.makeText(this, "Izin overlay aktif. Geser saklar ke ON untuk memulai.", Toast.LENGTH_SHORT).show()
        }
    }

    private val notifPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { /* Lanjutkan walau ditolak; service tetap berjalan di sebagian perangkat */ }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        switchOverlay = findViewById(R.id.switchOverlay)
        tvStatus = findViewById(R.id.tvStatus)
        btnPermission = findViewById(R.id.btnPermission)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED
            ) {
                notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }

        btnPermission.setOnClickListener {
            openOverlaySettings()
        }

        switchOverlay.setOnCheckedChangeListener { _, isChecked ->
            if (isChecked) {
                if (!Settings.canDrawOverlays(this)) {
                    switchOverlay.isChecked = false
                    Toast.makeText(this, "Aktifkan izin 'Tampilkan di atas aplikasi lain' dulu.", Toast.LENGTH_SHORT).show()
                    openOverlaySettings()
                    return@setOnCheckedChangeListener
                }
                startFloatingService()
            } else {
                stopFloatingService()
            }
            updateUiState()
        }
    }

    override fun onResume() {
        super.onResume()
        updateUiState()
    }

    private fun startFloatingService() {
        val intent = Intent(this, FloatingChessService::class.java)
        ContextCompat.startForegroundService(this, intent)
    }

    private fun stopFloatingService() {
        stopService(Intent(this, FloatingChessService::class.java))
    }

    private fun openOverlaySettings() {
        val intent = Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:$packageName")
        )
        overlaySettingsLauncher.launch(intent)
    }

    private fun updateUiState() {
        val hasOverlay = Settings.canDrawOverlays(this)
        val running = FloatingChessService.isRunning

        btnPermission.text = if (hasOverlay) "Izin Overlay: AKTIF" else "Berikan Izin Overlay"
        btnPermission.isEnabled = !hasOverlay

        switchOverlay.setOnCheckedChangeListener(null)
        switchOverlay.isChecked = running
        switchOverlay.setOnCheckedChangeListener { _, isChecked ->
            if (isChecked) {
                if (!Settings.canDrawOverlays(this)) {
                    switchOverlay.isChecked = false
                    openOverlaySettings()
                    return@setOnCheckedChangeListener
                }
                startFloatingService()
            } else {
                stopFloatingService()
            }
            updateUiState()
        }

        tvStatus.text = when {
            !hasOverlay -> "Status: Butuh izin overlay"
            running -> "Status: AKTIF (Floating Bubble menyala)"
            else -> "Status: NONAKTIF (Hemat baterai)"
        }
    }
}
