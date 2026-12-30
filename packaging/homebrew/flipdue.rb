cask "flipdue" do
  version "3.0.0"
  sha256 "952e368ee00e488c61eeb863502ae23514532cb18ed114707ce7c2fe9993c800"

  url "https://github.com/tanish35/Flipdue/releases/download/v#{version}/Flipdue.dmg"
  name "Flipdue"
  desc "Tactile desk-calendar subscription & renewal tracker"
  homepage "https://flipdue.xyz"

  auto_updates true
  depends_on macos: :monterey

  app "Flipdue.app"

  caveats <<~EOS
    Flipdue is ad-hoc signed (not notarized with a paid Apple Developer ID).
    If macOS warns that the app cannot be opened, run:
      xattr -cr /Applications/Flipdue.app
  EOS

  zap trash: [
    "~/Library/Application Support/site.flipdue.desktop",
    "~/Library/Caches/site.flipdue.desktop",
    "~/Library/Preferences/site.flipdue.desktop.plist",
    "~/Library/WebKit/site.flipdue.desktop",
  ]
end
