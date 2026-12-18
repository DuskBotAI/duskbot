// swift-tools-version: 6.2
import PackageDescription

let package = Package(
  name: "DuskKit",
  platforms: [.iOS(.v26), .watchOS(.v26), .macOS(.v26)],
  products: [
    .library(name: "DuskKit", targets: ["DuskKit"])
  ],
  targets: [
    .target(
      name: "DuskKit",
      swiftSettings: [
        .swiftLanguageMode(.v6),
        .enableUpcomingFeature("NonisolatedNonsendingByDefault"),
        .enableUpcomingFeature("InferIsolatedConformances"),
      ]
    ),
    .testTarget(
      name: "DuskKitTests",
      dependencies: ["DuskKit"],
      resources: [.copy("Resources")],
      swiftSettings: [.swiftLanguageMode(.v6)]
    ),
  ]
)
