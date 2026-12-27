package me.palmdevs.huecord.messagelogger

import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.TextPaint
import android.text.TextUtils
import android.text.style.CharacterStyle
import android.text.style.UpdateAppearance

private const val HISTORY_START = '\uE0A0'
private const val HISTORY_END = '\uE0A1'

private const val HISTORY_ALPHA = 0.5f

internal fun SpannableStringBuilder.styleHistory() {
    while (true) {
        val start = TextUtils.lastIndexOf(this, HISTORY_START)
        if (start < 0) return

        val end = TextUtils.indexOf(this, HISTORY_END, start)
        if (end >= 0) delete(end, end + 1)
        delete(start, start + 1)

        val contentEnd = if (end >= 0) end - 1 else length
        setSpan(FadeSpan(HISTORY_ALPHA), start, contentEnd, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
    }
}

private class FadeSpan(private val alpha: Float) :
    CharacterStyle(),
    UpdateAppearance {
    override fun updateDrawState(paint: TextPaint) {
        paint.alpha = (paint.alpha * alpha).toInt()
    }
}
