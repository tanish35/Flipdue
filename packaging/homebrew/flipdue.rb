cask "flipdue" do
  version "1.0.0"
  sha256 "5e7ffc397638277bcfb34e7e5c61d9ccb2c556433af8580b64eefb9820fa2e21"

  url "https://github.com/tanish35/Flipdue/releases/download/v#{version}/Cadence_#{version}_aarch64.dmg"
  name "Flipdue"
  desc "Tactile desk-calendar subscription & renewal tracker"
  homepage "https://cadence-renewals.tbhx.workers.dev"

  depends_on macos: ">= :monterey"

  app "Cadence.app"

  caveats <<~EOS
    Flipdue (v1.0.0 binary currently packaged as Cadence.app) is ad-hoc signed.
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
