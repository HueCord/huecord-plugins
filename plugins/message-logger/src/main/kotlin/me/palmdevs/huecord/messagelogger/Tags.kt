package me.palmdevs.huecord.messagelogger

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.TextUtils
import android.text.style.ReplacementSpan

private const val TAG_START = '\uE0A8'
private const val TAG_SEPARATOR = '\uE0A9'
private const val TAG_END = '\uE0AA'

internal fun SpannableStringBuilder.styleTags() {
    while (true) {
        val start = TextUtils.lastIndexOf(this, TAG_START)
        if (start < 0) return

        val separator = TextUtils.indexOf(this, TAG_SEPARATOR, start)
        val end = TextUtils.indexOf(this, TAG_END, start)
        if (separator !in 0..end) {
            delete(start, start + 1)
            continue
        }

        val color = substring(start + 1, separator).toIntOrNull()
        delete(end, end + 1)
        delete(start, separator + 1)

        val labelEnd = start + end - separator - 1
        if (color != null) setSpan(TagSpan(color), start, labelEnd, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
    }
}

internal class TagSpan(val color: Int) : ReplacementSpan() {
    private val bounds = RectF()
    private val background = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = this@TagSpan.color }

    override fun getSize(paint: Paint, text: CharSequence, start: Int, end: Int, metrics: Paint.FontMetricsInt?): Int {
        if (metrics != null) paint.getFontMetricsInt(metrics)
        val label = labelPaint(paint)
        return (label.measureText(text, start, end) + label.textSize * PADDING * 2).toInt()
    }

    override fun draw(
        canvas: Canvas,
        text: CharSequence,
        start: Int,
        end: Int,
        x: Float,
        top: Int,
        y: Int,
        bottom: Int,
        paint: Paint,
    ) {
        val label = labelPaint(paint)
        val center = y + (paint.ascent() + paint.descent()) / 2
        val halfHeight = label.textSize * HEIGHT / 2
        val padding = label.textSize * PADDING
        val width = label.measureText(text, start, end) + padding * 2

        bounds.set(x, center - halfHeight, x + width, center + halfHeight)
        canvas.drawRoundRect(bounds, label.textSize * RADIUS, label.textSize * RADIUS, background)
        canvas.drawText(text, start, end, x + padding, center - (label.ascent() + label.descent()) / 2, label)
    }

    private fun labelPaint(paint: Paint) = Paint(paint).apply {
        textSize = paint.textSize * SIZE
        color = Color.WHITE
        shader = null
        isUnderlineText = false
        typeface = Typeface.create(paint.typeface, Typeface.BOLD)
    }

    private companion object {
        const val SIZE = 0.72f
        const val PADDING = 0.5f
        const val HEIGHT = 1.6f
        const val RADIUS = 0.4f
    }
}
