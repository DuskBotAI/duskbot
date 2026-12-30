import Foundation
import Testing
@testable import DuskKit

@Suite struct InlineMarkdownTests {
  @Test func `a text is parsed once and kept by its exact source`() {
    let source = "keep **this** \(UUID().uuidString)"
    #expect(!InlineMarkdown.isKept(source))
    let first = InlineMarkdown.parsed(source)
    #expect(InlineMarkdown.isKept(source))
    #expect(String(first.characters).hasPrefix("keep this "))
    #expect(InlineMarkdown.parsed(source) == first)
    #expect(!InlineMarkdown.isKept(source + " "))
  }

  @Test func `a streaming text is parsed but not kept`() {
    let partial = "half a **reply \(UUID().uuidString)"
    _ = InlineMarkdown.parsed(partial, keep: false)
    #expect(!InlineMarkdown.isKept(partial))
  }

  @Test func `whitespace and inline marks are read as before`() {
    let text = InlineMarkdown.parsed("a  `code`\nnext \(UUID().uuidString)")
    #expect(String(text.characters).hasPrefix("a  code\nnext "))
    #expect(text.runs.contains { $0.inlinePresentationIntent?.contains(.code) == true })
  }

  @Test func `parses from many tasks at once`() async {
    let sources = (0..<200).map { "row \($0) *\(UUID().uuidString)*" }
    await withTaskGroup(of: Void.self) { group in
      for source in sources { group.addTask { _ = InlineMarkdown.parsed(source) } }
    }
    #expect(sources.allSatisfy(InlineMarkdown.isKept))
  }
}

@Suite struct RecentValuesTests {
  @Test func `holds no more than its limit`() {
    var values = RecentValues<Int>(limit: 10)
    for index in 0..<100 { values["k\(index)"] = index }
    #expect(values.count <= 10)
    #expect(values["k99"] == 99)
    #expect(values["k0"] == nil)
  }

  @Test func `a value read again survives the older generation going`() {
    var values = RecentValues<Int>(limit: 4)
    values["a"] = 1
    values["b"] = 2
    values["c"] = 3
    #expect(values["a"] == 1)
    values["d"] = 4
    values["e"] = 5
    #expect(values["a"] == 1)
    #expect(values["b"] == nil)
  }

  @Test func `setting nil forgets the key`() {
    var values = RecentValues<String>(limit: 8)
    values["x"] = "1"
    values["x"] = nil
    #expect(!values.contains("x"))
  }
}
