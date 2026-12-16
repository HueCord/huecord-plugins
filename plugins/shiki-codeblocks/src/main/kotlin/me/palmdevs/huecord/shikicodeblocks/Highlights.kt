package me.palmdevs.huecord.shikicodeblocks

import org.json.JSONArray
import org.json.JSONObject

internal class Highlight(
    val fg: Int,
    val bg: Int,
    val spans: IntArray,
    val text: String? = null,
    val backgrounds: IntArray = IntArray(0),
)

internal object FontStyle {
    const val ITALIC = 1
    const val BOLD = 2
    const val UNDERLINE = 4
    const val STRIKETHROUGH = 8
}

internal class HighlightCache(private val capacity: Int) {
    private val entries = object : LinkedHashMap<String, Highlight>(capacity, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, Highlight>) = size > capacity
    }

    fun putAll(json: String) {
        val blocks = JSONObject(json).getJSONArray("blocks")
        val parsed = (0 until blocks.length()).map { i ->
            val block = blocks.getJSONObject(i)
            keyOf(block.getString("lang"), block.getString("content")) to Highlight(
                fg = block.getInt("fg"),
                bg = block.getInt("bg"),
                spans = block.getJSONArray("spans").toIntArray(),
                text = if (block.has("text")) block.getString("text") else null,
                backgrounds = block.optJSONArray("backgrounds")?.toIntArray() ?: IntArray(0),
            )
        }
        synchronized(entries) { for ((key, highlight) in parsed) entries[key] = highlight }
    }

    operator fun get(lang: String, content: String): Highlight? =
        synchronized(entries) { entries[keyOf(lang, content)] }

    fun clear() = synchronized(entries) { entries.clear() }

    private fun keyOf(lang: String, content: String) = lang.trim() + '\u0000' + content
}

private fun JSONArray.toIntArray() = IntArray(length()) { getInt(it) }
