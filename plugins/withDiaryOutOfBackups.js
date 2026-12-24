/**
 * Keeps the diary out of iCloud backups. Android has a setting for that
 * (`allowBackup` in app.json); on iOS the folder has to be marked by the app.
 */
const { withAppDelegate } = require("expo/config-plugins");

const START = /(didFinishLaunchingWithOptions[^{]*\{\n)/;
const MARK = "// withDiaryOutOfBackups";
const CODE = `    ${MARK}
    if var diary = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first?
      .appendingPathComponent("SQLite", isDirectory: true) {
      try? FileManager.default.createDirectory(at: diary, withIntermediateDirectories: true)
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      try? diary.setResourceValues(values)
    }

`;

module.exports = (config) =>
  withAppDelegate(config, (result) => {
    const { contents, language } = result.modResults;
    if (contents.includes(MARK)) return result;
    // Better no build than one that quietly puts diaries into backups.
    if (language !== "swift" || !START.test(contents)) {
      throw new Error("withDiaryOutOfBackups does not know this AppDelegate");
    }
    result.modResults.contents = contents.replace(START, `$1${CODE}`);
    return result;
  });
