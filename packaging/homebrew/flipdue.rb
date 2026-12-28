cask "flipdue" do
  version "1.0.0"
  sha256 "35fea82e80f045170a192c5758c89aa69942668bd1aebd382904dc0233bd50eb"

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
    "~/Library/Application Support/site.flipdue.app",
    "~/Library/Caches/site.flipdue.app",
    "~/Library/Preferences/site.flipdue.app.plist",
    "~/Library/WebKit/site.flipdue.app",
  ]
end
