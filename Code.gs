/**
 * @OnlyCurrentDoc
 */

// --- CONFIGURATION ---
const CONFIG_FOLDER_NAME = "Email Exporter Config";
const CONFIG_FILE_NAME = "config.json";
const PROCESSED_LABEL_NAME = "PDF-Exported";
const TRIGGER_FUNCTION_NAME = "exportEmailsAsPDFs";
const SCRIPT_PROPERTIES = PropertiesService.getScriptProperties();

// =================================================================
// ============ USER-FACING CONTROL FUNCTIONS ======================
// =================================================================

/**
 * STARTS the batch export process for multiple jobs.
 * Clears any old state and creates a new trigger.
 */
function startExport() {
  stopExport();

  if (!GmailApp.getUserLabelByName(PROCESSED_LABEL_NAME)) {
    GmailApp.createLabel(PROCESSED_LABEL_NAME);
  }

  SCRIPT_PROPERTIES.setProperties({
    'currentConfigIndex': '0',
    'consecutiveEmptyJobs': '0'
  });

  ScriptApp.newTrigger(TRIGGER_FUNCTION_NAME)
      .timeBased()
      .everyMinutes(10)
      .create();

  Logger.log(`Trigger created for multi-job export. The process will run every 10 minutes.`);
  Logger.log(`To stop the process, run the "stopExport" function.`);

  exportEmailsAsPDFs();
}

/**
 * STOPS the batch export process completely.
 * Deletes triggers and all saved progress.
 */
function stopExport() {
  const triggers = ScriptApp.getProjectTriggers();
  for (const trigger of triggers) {
    if (trigger.getHandlerFunction() === TRIGGER_FUNCTION_NAME) {
      ScriptApp.deleteTrigger(trigger);
    }
  }
  SCRIPT_PROPERTIES.deleteAllProperties();
  Logger.log("Export process stopped. All triggers and saved progress have been deleted.");
}


// =================================================================
// ============ CORE LOGIC (RUNS ON TRIGGER) =======================
// =================================================================

/**
 * Processes a batch of emails for one of the configured jobs.
 * Cycles through jobs on each run.
 * DO NOT RUN THIS FUNCTION DIRECTLY. Use startExport().
 */
function exportEmailsAsPDFs() {
  try {
    const configs = getConfig();
    if (!Array.isArray(configs) || configs.length === 0) {
      throw new Error("Configuration file is not a valid JSON array or is empty.");
    }

    let configIndex = parseInt(SCRIPT_PROPERTIES.getProperty('currentConfigIndex')) || 0;
    let consecutiveEmptyJobs = parseInt(SCRIPT_PROPERTIES.getProperty('consecutiveEmptyJobs')) || 0;

    if (configIndex >= configs.length) configIndex = 0;

    Logger.log(`--- Starting batch for job ${configIndex + 1} of ${configs.length} ---`);

    const currentConfig = configs[configIndex];
    const { gmailQuery, driveFolderName } = currentConfig;

    if (!gmailQuery || !driveFolderName) {
      Logger.log(`Skipping job ${configIndex + 1} due to missing 'gmailQuery' or 'driveFolderName'.`);
      consecutiveEmptyJobs++;
    } else {
      const processedLabel = GmailApp.getUserLabelByName(PROCESSED_LABEL_NAME);
      const effectiveQuery = `${gmailQuery} -label:"${PROCESSED_LABEL_NAME}"`;
      const destinationFolder = getOrCreateFolder(driveFolderName);
      const threads = GmailApp.search(effectiveQuery, 0, 50);

      if (threads.length === 0) {
        Logger.log(`No new emails found for query: "${gmailQuery}"`);
        consecutiveEmptyJobs++;
      } else {
        consecutiveEmptyJobs = 0;
        Logger.log(`Found ${threads.length} new threads for query: "${gmailQuery}"`);

        const startTime = Date.now();
        const timeLimit = 4 * 60 * 1000;

        for (const thread of threads) {
            if (Date.now() - startTime > timeLimit) {
                Logger.log("Approaching execution time limit. Pausing job to continue in the next cycle.");
                // State is not updated, so the same job will run again next time.
                return;
            }
            processThread(thread, destinationFolder);
            thread.addLabel(processedLabel);
        }
      }
    }

    if (consecutiveEmptyJobs >= configs.length) {
      Logger.log("All jobs have found no new emails in a full cycle. Stopping the export process.");
      stopExport();
      return;
    }

    configIndex = (configIndex + 1) % configs.length;

    SCRIPT_PROPERTIES.setProperties({
      'currentConfigIndex': configIndex.toString(),
      'consecutiveEmptyJobs': consecutiveEmptyJobs.toString()
    });

    Logger.log(`Batch finished. Next run will process job index: ${configIndex}.`);

  } catch (e) {
    Logger.log(`A fatal error occurred: ${e.message}. The process will be stopped to prevent errors.`);
    stopExport();
  }
}

/**
 * Processes a single email thread, converting all its messages to PDF.
 */
function processThread(thread, destinationFolder) {
    const messages = thread.getMessages();
    messages.forEach((message) => {
        try {
            const subject = message.getSubject();
            const date = message.getDate();
            const sanitizedSubject = subject.replace(/[\\/:"*?<>|]/g, '_');
            const timestamp = Utilities.formatDate(date, Session.getScriptTimeZone(), "yyyy-MM-dd_HH-mm-ss");
            const fileName = `${timestamp}_${sanitizedSubject}.pdf`;

            let htmlContent = message.getBody();
            if (!htmlContent) htmlContent = `<pre>${message.getPlainBody()}</pre>`;

            const htmlBlob = Utilities.newBlob(htmlContent, 'text/html');
            const pdfBlob = htmlBlob.getAs('application/pdf');
            pdfBlob.setName(fileName);

            destinationFolder.createFile(pdfBlob);
        } catch (e) {
            Logger.log(`Could not process message with subject "${message.getSubject()}". Error: ${e.message}`);
        }
    });
}

// =================================================================
// ============ HELPER FUNCTIONS ===================================
// =================================================================

/**
 * Retrieves configuration settings from a JSON file.
 */
function getConfig() {
  const configFolders = DriveApp.getFoldersByName(CONFIG_FOLDER_NAME);
  if (!configFolders.hasNext()) throw new Error(`Config folder "${CONFIG_FOLDER_NAME}" not found.`);

  const configFiles = configFolders.next().getFilesByName(CONFIG_FILE_NAME);
  if (!configFiles.hasNext()) throw new Error(`Config file "${CONFIG_FILE_NAME}" not found.`);

  try {
    return JSON.parse(configFiles.next().getBlob().getDataAsString());
  } catch (e) {
    throw new Error(`Failed to parse "${CONFIG_FILE_NAME}". Please ensure it's a valid JSON array. Error: ${e.message}`);
  }
}

/**
 * Retrieves or creates a Google Drive folder, supporting nested paths.
 * @param {string} path The folder path, e.g., "Parent/Child/Grandchild".
 * @returns {GoogleAppsScript.Drive.Folder} The final folder in the path.
 */
function getOrCreateFolder(path) {
  let currentFolder = DriveApp.getRootFolder();
  const folderNames = path.split('/');

  for (const folderName of folderNames) {
    const trimmedName = folderName.trim();
    if (trimmedName === '') continue;

    const folders = currentFolder.getFoldersByName(trimmedName);
    if (folders.hasNext()) {
      currentFolder = folders.next();
    } else {
      Logger.log(`Creating subfolder: "${trimmedName}" in folder "${currentFolder.getName()}"`);
      currentFolder = currentFolder.createFolder(trimmedName);
    }
  }
  return currentFolder;
}
