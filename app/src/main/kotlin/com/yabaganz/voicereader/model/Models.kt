package com.yabaganz.voicereader.model

import java.util.UUID

/**
 * Data model for a reading history item.
 * Represents a piece of text that has been read by the app.
 */
data class HistoryItem(
    val id: String = UUID.randomUUID().toString(),
    val preview: String,
    val text: String,
    val at: Long = System.currentTimeMillis(),
    val chars: Int = text.length,
    val lang: String? = null
)

/**
 * Data model for a preset.
 * Stores user's voice, speed, pitch, volume, and accessibility settings.
 */
data class Preset(
    val id: String = UUID.randomUUID().toString(),
    val name: String,
    val rate: Float = 1f,
    val pitch: Float = 1f,
    val volume: Float = 1f,
    val voiceIndex: Int = 0,
    val dyslexia: Boolean = false,
    val highlight: Boolean = true,
    val autoLang: Boolean = true
)

/**
 * UI State for the main screen.
 * Manages all reading settings and preferences.
 */
data class VoiceReaderState(
    val text: String = "",
    val isSpeaking: Boolean = false,
    val isPaused: Boolean = false,
    val rate: Float = 1f,
    val pitch: Float = 1f,
    val volume: Float = 1f,
    val highlight: Boolean = true,
    val dyslexia: Boolean = false,
    val autoLang: Boolean = true,
    val detectedLang: String? = null,
    val fontSize: Int = 16,
    val contrast: ContrastMode = ContrastMode.NORMAL,
    val highlightRange: IntRange? = null,
    val presets: List<Preset> = emptyList(),
    val history: List<HistoryItem> = emptyList(),
    val isExtracting: Boolean = false
)

/**
 * Enum for contrast modes.
 */
enum class ContrastMode {
    NORMAL, HIGH, INVERTED
}
