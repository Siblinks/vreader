package com.yabaganz.voicereader.ui.viewmodel

import android.content.Context
import android.os.Build
import android.speech.tts.TextToSpeech
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.yabaganz.voicereader.data.PreferenceRepository
import com.yabaganz.voicereader.model.ContrastMode
import com.yabaganz.voicereader.model.HistoryItem
import com.yabaganz.voicereader.model.Preset
import com.yabaganz.voicereader.model.VoiceReaderState
import com.yabaganz.voicereader.util.LanguageDetector
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch

/**
 * ViewModel for managing VoiceReader state and TTS operations.
 * Handles all voice reading logic and state management.
 */
class VoiceReaderViewModel(
    private val context: Context,
    private val preferenceRepository: PreferenceRepository
) : ViewModel() {

    private val _state = MutableStateFlow(VoiceReaderState())
    val state: StateFlow<VoiceReaderState> = _state

    private var textToSpeech: TextToSpeech? = null
    private var isTtsReady = false

    init {
        initializeTts()
        loadPreferences()
    }

    private fun initializeTts() {
        textToSpeech = TextToSpeech(context) { status ->
            if (status == TextToSpeech.SUCCESS) {
                isTtsReady = true
            }
        }
    }

    private fun loadPreferences() {
        viewModelScope.launch {
            val presets = preferenceRepository.getPresets()
            val history = preferenceRepository.getHistory()
            _state.value = _state.value.copy(
                presets = presets,
                history = history
            )
        }
    }

    fun setText(text: String) {
        val detectedLang = LanguageDetector.detectLanguage(text)
        _state.value = _state.value.copy(
            text = text,
            detectedLang = detectedLang
        )
    }

    fun play() {
        if (!isTtsReady || _state.value.text.isEmpty()) return

        textToSpeech?.apply {
            setSpeechRate(_state.value.rate)
            setPitch(_state.value.pitch)
            speak(_state.value.text, TextToSpeech.QUEUE_FLUSH, null)
            _state.value = _state.value.copy(isSpeaking = true, isPaused = false)
        }

        viewModelScope.launch {
            val item = HistoryItem(
                preview = _state.value.text.take(80),
                text = _state.value.text,
                lang = _state.value.detectedLang
            )
            preferenceRepository.addHistoryItem(item)
            _state.value = _state.value.copy(
                history = preferenceRepository.getHistory()
            )
        }
    }

    fun pause() {
        if (!isTtsReady) return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            textToSpeech?.playSilentUtterance(500, TextToSpeech.QUEUE_ADD, null)
        }
        _state.value = _state.value.copy(isPaused = true)
    }

    fun resume() {
        if (!isTtsReady) return
        textToSpeech?.apply {
            setSpeechRate(_state.value.rate)
            setPitch(_state.value.pitch)
        }
        _state.value = _state.value.copy(isPaused = false)
    }

    fun stop() {
        textToSpeech?.stop()
        _state.value = _state.value.copy(isSpeaking = false, isPaused = false)
    }

    fun setRate(rate: Float) {
        _state.value = _state.value.copy(rate = rate)
        if (_state.value.isSpeaking) {
            textToSpeech?.setSpeechRate(rate)
        }
    }

    fun setPitch(pitch: Float) {
        _state.value = _state.value.copy(pitch = pitch)
        if (_state.value.isSpeaking) {
            textToSpeech?.setPitch(pitch)
        }
    }

    fun setVolume(volume: Float) {
        _state.value = _state.value.copy(volume = volume)
    }

    fun setHighlight(highlight: Boolean) {
        _state.value = _state.value.copy(highlight = highlight)
    }

    fun setDyslexia(dyslexia: Boolean) {
        _state.value = _state.value.copy(dyslexia = dyslexia)
    }

    fun setAutoLang(autoLang: Boolean) {
        _state.value = _state.value.copy(autoLang = autoLang)
    }

    fun setFontSize(size: Int) {
        _state.value = _state.value.copy(fontSize = size)
    }

    fun cycleContrast() {
        val nextMode = when (_state.value.contrast) {
            ContrastMode.NORMAL -> ContrastMode.HIGH
            ContrastMode.HIGH -> ContrastMode.INVERTED
            ContrastMode.INVERTED -> ContrastMode.NORMAL
        }
        _state.value = _state.value.copy(contrast = nextMode)
    }

    fun savePreset(name: String) {
        val preset = Preset(
            name = name,
            rate = _state.value.rate,
            pitch = _state.value.pitch,
            volume = _state.value.volume,
            dyslexia = _state.value.dyslexia,
            highlight = _state.value.highlight,
            autoLang = _state.value.autoLang
        )
        viewModelScope.launch {
            preferenceRepository.savePreset(preset)
            _state.value = _state.value.copy(
                presets = preferenceRepository.getPresets()
            )
        }
    }

    fun applyPreset(presetId: String) {
        val preset = _state.value.presets.find { it.id == presetId } ?: return
        _state.value = _state.value.copy(
            rate = preset.rate,
            pitch = preset.pitch,
            volume = preset.volume,
            dyslexia = preset.dyslexia,
            highlight = preset.highlight,
            autoLang = preset.autoLang
        )
    }

    fun deletePreset(presetId: String) {
        viewModelScope.launch {
            preferenceRepository.deletePreset(presetId)
            _state.value = _state.value.copy(
                presets = preferenceRepository.getPresets()
            )
        }
    }

    fun deleteHistoryItem(itemId: String) {
        viewModelScope.launch {
            preferenceRepository.deleteHistoryItem(itemId)
            _state.value = _state.value.copy(
                history = preferenceRepository.getHistory()
            )
        }
    }

    fun clearHistory() {
        viewModelScope.launch {
            preferenceRepository.clearHistory()
            _state.value = _state.value.copy(history = emptyList())
        }
    }

    fun loadHistoryItem(itemId: String) {
        val item = _state.value.history.find { it.id == itemId } ?: return
        setText(item.text)
    }

    override fun onCleared() {
        super.onCleared()
        textToSpeech?.shutdown()
    }
}
