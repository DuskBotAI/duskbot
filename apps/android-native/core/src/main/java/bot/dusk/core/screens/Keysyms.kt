package bot.dusk.core.screens

/** X11 keysyms, the key names RFB's KeyEvent carries (RFC 6143 7.5.4). */
object Keysyms {
    const val BACKSPACE = 0xff08
    const val TAB = 0xff09
    const val RETURN = 0xff0d
    const val ESCAPE = 0xff1b
    const val HOME = 0xff50
    const val LEFT = 0xff51
    const val UP = 0xff52
    const val RIGHT = 0xff53
    const val DOWN = 0xff54
    const val PAGE_UP = 0xff55
    const val PAGE_DOWN = 0xff56
    const val END = 0xff57
    const val INSERT = 0xff63
    const val F1 = 0xffbe
    const val SHIFT_L = 0xffe1
    const val SHIFT_R = 0xffe2
    const val CONTROL_L = 0xffe3
    const val CONTROL_R = 0xffe4
    const val ALT_L = 0xffe9
    const val ALT_R = 0xffea
    const val SUPER_L = 0xffeb
    const val SUPER_R = 0xffec
    const val DELETE = 0xffff

    /** A typed character: Latin-1 is its own keysym, anything else is 0x01000000 plus its code point. */
    fun forChar(codePoint: Int): Int = when {
        codePoint == '\n'.code || codePoint == '\r'.code -> RETURN
        codePoint == '\t'.code -> TAB
        codePoint == 0x08 -> BACKSPACE
        codePoint == 0x7f -> DELETE
        codePoint == 0x1b -> ESCAPE
        codePoint in 0x20..0x7e || codePoint in 0xa0..0xff -> codePoint
        else -> 0x01000000 or codePoint
    }

    /** An Android `KeyEvent.KEYCODE_*` that is not text; null for keys that arrive as characters or have no keysym. */
    fun forAndroidKey(keyCode: Int): Int? = when (keyCode) {
        67 -> BACKSPACE
        112 -> DELETE
        66, 160 -> RETURN
        61 -> TAB
        111 -> ESCAPE
        19 -> UP
        20 -> DOWN
        21 -> LEFT
        22 -> RIGHT
        122 -> HOME
        123 -> END
        92 -> PAGE_UP
        93 -> PAGE_DOWN
        124 -> INSERT
        in 131..142 -> F1 + (keyCode - 131)
        59 -> SHIFT_L
        60 -> SHIFT_R
        113 -> CONTROL_L
        114 -> CONTROL_R
        57 -> ALT_L
        58 -> ALT_R
        117 -> SUPER_L
        118 -> SUPER_R
        else -> null
    }
}
