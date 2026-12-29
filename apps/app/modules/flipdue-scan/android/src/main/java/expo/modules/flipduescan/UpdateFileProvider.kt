package expo.modules.flipduescan

import androidx.core.content.FileProvider

/** A subclass of its own, so it never clashes with another library's FileProvider. */
class UpdateFileProvider : FileProvider()
