cask "flipdue" do
  version "1.0.0"
  sha256 "01c1a0d179c6a80488b29a56a6e8f19a79afca797ec8ca747cf4665e1040899f"

  url "https://github.com/tanish35/Flipdue/releases/download/v#{version}/Flipdue_#{version}_aarch64.dmg"
  name "Flipdue"
  desc "Tactile desk-calendar subscription & renewal tracker"
  homepage "https://cadence-renewals.tbhx.workers.dev"

  depends_on macos: ">= :monterey"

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
