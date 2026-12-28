cask "cadence" do
  version "1.0.0"
  sha256 "5e7ffc397638277bcfb34e7e5c61d9ccb2c556433af8580b64eefb9820fa2e21"

  url "https://github.com/tanish35/cadence-renewals/releases/download/v#{version}/Cadence_#{version}_aarch64.dmg"
  name "Cadence"
  desc "Tactile desk-calendar subscription & renewal tracker"
  homepage "https://cadence-renewals.tbhx.workers.dev"

  depends_on macos: ">= :monterey"

  app "Cadence.app"

  caveats <<~EOS
    Cadence is ad-hoc signed (not notarized with a paid Apple Developer ID).
    If macOS warns that the app cannot be opened, run:
      xattr -cr /Applications/Cadence.app
  EOS

  zap trash: [
    "~/Library/Application Support/com.cadence.renewals",
    "~/Library/Caches/com.cadence.renewals",
    "~/Library/Preferences/com.cadence.renewals.plist",
    "~/Library/WebKit/com.cadence.renewals",
  ]
end
