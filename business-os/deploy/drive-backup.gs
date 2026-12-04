/**
 * EasyFounder — full dashboard backup → Google Drive, every week, no clicks.
 *
 * What it does: pulls EVERY document of the dashboard (all collections) from the live API once a
 * week and stores it as one gzipped JSON file inside  <Drive folder>/backup/ .
 * The dashboard is never changed by this script (read-only key is enough).
 *
 * Setup (once, ~3 minutes):
 *  1. https://script.google.com → New project → name it  easyfounder-backup
 *  2. Project Settings (⚙) → Script properties → Add property:
 *       key  = EF_API_KEY      value = your bos_... key  (EasyFounder → Admin → API keys, READ key)
 *     (Already have the "Business OS" project with BOS_API_KEY? Then you can paste it there instead
 *      and skip this step — the script falls back to BOS_API_KEY.)
 *  3. Paste this whole file over Code.gs → Save.
 *  4. Pick  setupDriveBackup  at the top → Run → Allow the permissions.
 *     It makes the "backup" sub-folder, takes the first backup immediately, and then repeats weekly.
 *  Check: View → Executions, or run  driveBackupStatus  to print the last run.
 *
 * Restore: business-os/scripts/restore_backup.ts (reads the same .json.gz and writes docs back through
 * the API in batches of 500). Keep the file, do not delete it.
 */

// ---- settings -------------------------------------------------------------------------------
var PARENT_FOLDER_ID = '15nsaWfY-Ao8CnVa9MJVGZeYqCLAEDI_U'; // the Drive folder Imran shared
var SUBFOLDER_NAME = 'backup';                              // created inside it on the first run
var BASE_URL = 'https://os.easyfounder.si';
var KEEP_FILES = 12;                                        // weekly copies kept (12 = 3 months)
var EXCLUDE_COLLECTIONS = [];                               // e.g. ['inbox_messages'] to keep customer data out
// ---------------------------------------------------------------------------------------------

/** Run this once. Creates the weekly trigger (Monday 04:00, script timezone) and backs up now. */
function setupDriveBackup() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'driveBackup') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('driveBackup').timeBased().everyWeeks(1)
    .onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(4).create();
  driveBackup();
}

/** The weekly backup. Safe to run by hand any time. */
function driveBackup() {
  var started = new Date();
  var key = apiKey_();
  var folder = backupFolder_();

  var data = fetchAll_(key);
  var payload = {
    format: 'easyfounder-backup-v1',
    taken_at: started.toISOString(),
    base_url: BASE_URL,
    seq: data.seq,
    counts: { docs: data.upserts.length, deletes: data.deletes.length, pages: data.pages },
    upserts: data.upserts,
    deletes: data.deletes,
  };
  var name = 'easyfounder-' + Utilities.formatDate(started, Session.getScriptTimeZone(), 'yyyy-MM-dd') + '.json';
  var gz = Utilities.gzip(Utilities.newBlob(JSON.stringify(payload), 'application/json', name), name + '.gz');
  var file = saveBackup_(folder, name + '.gz', gz);

  var removed = prune_(folder);
  var props = PropertiesService.getScriptProperties();
  props.setProperties({
    LAST_RUN: started.toISOString(),
    LAST_FILE: file.getName(),
    LAST_BYTES: String(file.getSize()),
    LAST_DOCS: String(data.upserts.length),
    LAST_REMOVED: String(removed),
  });
  Logger.log('Backup ok: ' + file.getName() + ' (' + Math.round(file.getSize() / 1024) + ' KB, ' +
    data.upserts.length + ' docs, ' + removed + ' old file(s) removed)');
  return file.getName();
}

/** Prints the last run (script.google.com → Run). */
function driveBackupStatus() {
  var p = PropertiesService.getScriptProperties();
  var folder = backupFolder_();
  var files = listBackups_(folder);
  Logger.log('Last run: ' + (p.getProperty('LAST_RUN') || 'never') +
    '\nLast file: ' + (p.getProperty('LAST_FILE') || '-') +
    ' (' + Math.round(Number(p.getProperty('LAST_BYTES') || 0) / 1024) + ' KB, ' +
    (p.getProperty('LAST_DOCS') || '-') + ' docs)' +
    '\nFolder: ' + folder.getName() + '  https://drive.google.com/drive/folders/' + folder.getId() +
    '\nFiles kept: ' + files.length + '/' + KEEP_FILES);
}

// ---- internals ------------------------------------------------------------------------------

function apiKey_() {
  var p = PropertiesService.getScriptProperties().getProperty('EF_API_KEY');
  if (p) return p;
  if (typeof BOS_API_KEY !== 'undefined' && String(BOS_API_KEY).indexOf('bos_') === 0) return BOS_API_KEY;
  throw new Error('No API key. Script Settings → Script properties → EF_API_KEY = bos_... ' +
    '(EasyFounder → Admin → API keys, read key).');
}

/** Find <parent>/backup, create it the first time. */
function backupFolder_() {
  var parent;
  try {
    parent = DriveApp.getFolderById(PARENT_FOLDER_ID);
  } catch (e) {
    throw new Error('Cannot open the Drive folder ' + PARENT_FOLDER_ID + '. Open the link, make sure ' +
      'your account has EDIT access, then run setupDriveBackup again.');
  }
  var props = PropertiesService.getScriptProperties();
  var cachedId = props.getProperty('BACKUP_FOLDER_ID');
  if (cachedId) {
    try {
      var cached = DriveApp.getFolderById(cachedId);
      if (!cached.isTrashed()) return cached;
    } catch (e) { /* deleted or moved: fall through and recreate */ }
  }
  var it = parent.getFoldersByName(SUBFOLDER_NAME);
  var folder = it.hasNext() ? it.next() : parent.createFolder(SUBFOLDER_NAME);
  props.setProperty('BACKUP_FOLDER_ID', folder.getId());
  return folder;
}

/** Read the whole dashboard: page the change feed from seq 0 until it stops saying "more". */
function fetchAll_(key) {
  var since = 0, upserts = [], deletes = [], seq = 0, pages = 0;
  for (var i = 0; i < 40; i++) {
    pages++;
    var res = UrlFetchApp.fetch(BASE_URL + '/api/v1/sync?since=' + since, {
      method: 'get',
      headers: { Authorization: 'Bearer ' + key },
      muteHttpExceptions: true,
      followRedirects: true,
    });
    var code = res.getResponseCode();
    if (code === 401 || code === 403) throw new Error('API key rejected (' + code + '). Check EF_API_KEY.');
    if (code !== 200) throw new Error('sync failed: HTTP ' + code + ' ' + res.getContentText().slice(0, 300));
    var j = JSON.parse(res.getContentText());
    var keep = (j.upserts || []).filter(function (d) {
      return EXCLUDE_COLLECTIONS.indexOf(d.collection) === -1;
    });
    upserts = upserts.concat(keep);
    deletes = deletes.concat(j.deletes || []);
    seq = j.seq;
    if (!j.more) break;
    since = j.seq;
  }
  if (!upserts.length) throw new Error('Backup came back empty — refusing to write an empty file.');
  return { upserts: upserts, deletes: deletes, seq: seq, pages: pages };
}

/** Write today's file. A second run on the same day replaces the old copies instead of adding duplicates. */
function saveBackup_(folder, name, blob) {
  var old = [];
  var it = folder.getFilesByName(name);
  while (it.hasNext()) old.push(it.next()); // collected BEFORE create, so the new file is never in here
  var file = folder.createFile(blob);
  for (var i = 0; i < old.length; i++) old[i].setTrashed(true);
  return file;
}

function listBackups_(folder) {
  var out = [];
  var it = folder.getFiles();
  while (it.hasNext()) {
    var f = it.next();
    if (/^easyfounder-\d{4}-\d{2}-\d{2}\.json\.gz$/.test(f.getName())) out.push(f);
  }
  out.sort(function (a, b) { return a.getName() < b.getName() ? -1 : 1; });
  return out;
}

/** Keep the newest KEEP_FILES weeks. */
function prune_(folder) {
  var files = listBackups_(folder);
  var extra = files.length - KEEP_FILES;
  for (var i = 0; i < extra; i++) files[i].setTrashed(true);
  return extra > 0 ? extra : 0;
}
