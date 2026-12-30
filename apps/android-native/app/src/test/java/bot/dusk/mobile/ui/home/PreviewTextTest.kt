package bot.dusk.mobile.ui.home

import org.junit.Assert.assertEquals
import org.junit.Test

class PreviewTextTest {
    @Test fun jsonReadsAsItsWordsNotABrace() {
        val json = "{\n  \"from\": \"customer@example.com\",\n  \"subject\": \"Gift wrap?\"\n}"
        assertEquals("{ \"from\": \"customer@example.com\", \"subject\": \"Gift wrap?\" }", previewText(json))
    }

    @Test fun fencesDropAndMarkdownFlattens() {
        assertEquals("Run this: pnpm test", previewText("Run this:\n\n```bash\npnpm test\n```"))
        assertEquals("Plan Ship the fix", previewText("## Plan\n\n- **Ship** the fix"))
    }

    @Test fun oneLineStaysAsItIs() {
        assertEquals("on it", previewText("on it"))
        assertEquals("", previewText("\n\n"))
    }
}
