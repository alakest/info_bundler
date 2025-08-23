/**
 * @OnlyCurrentDoc
 */

// --- CONFIGURATION ---
const CONFIG_FOLDER_NAME = "Email Exporter Config";
const CONFIG_FILE_NAME = "config.json";
const PROCESSED_LABEL_NAME = "PDF-Exported";
const TRIGGER_FUNCTION_NAME = "exportEmailsAsPDFs";

// =================================================================
// ============ USER-FACING CONTROL FUNCTIONS ======================
// =================================================================

/**
 * STARTS the batch export process.
 * Deletes any old triggers and properties, then creates a new trigger.
 * The user should run this function once to start exporting.
 */
function startExport() {
  stopExport(); // Clear any previous state or triggers

  // Create the label if it doesn't exist
  if (!GmailApp.getUserLabelByName(PROCESSED_LABEL_NAME)) {
    GmailApp.createLabel(PROCESSED_LABEL_NAME);
  }

  // Create a trigger to run the main function every 10 minutes.
  ScriptApp.newTrigger(TRIGGER_FUNCTION_NAME)
      .timeBased()
      .everyMinutes(10)
      .create();

  Logger.log(`Trigger created. The export process will start shortly and run every 10 minutes.`);
  Logger.log(`To stop the process, run the "stopExport" function.`);

  // Run the function immediately for the first time to give instant feedback
  exportEmailsAsPDFs();
}

/**
 * STOPS the batch export process.
 * Deletes all triggers and script properties.
 * The user should run this function to stop the continuous export.
 */
function stopExport() {
  const triggers = ScriptApp.getProjectTriggers();
  for (const trigger of triggers) {
    if (trigger.getHandlerFunction() === TRIGGER_FUNCTION_NAME) {
      ScriptApp.deleteTrigger(trigger);
    }
  }
  Logger.log("Export process stopped. All triggers have been deleted.");
}


// =================================================================
// ============ CORE LOGIC (RUNS ON TRIGGER) =======================
// =================================================================

/**
 * Main function to export emails as PDFs. Processes emails in batches.
 * This function is automatically run by a time-based trigger.
 * DO NOT RUN THIS FUNCTION DIRECTLY. Use startExport() instead.
 */
function exportEmailsAsPDFs() {
  try {
    Logger.log("Starting a new batch of email to PDF export...");

    const config = getConfig();
    const { gmailQuery, driveFolderName } = config;

    if (!gmailQuery || !driveFolderName) {
      throw new Error("Invalid configuration. The 'config.json' file must contain 'gmailQuery' and 'driveFolderName' properties.");
    }

    const processedLabel = GmailApp.getUserLabelByName(PROCESSED_LABEL_NAME);
    if (!processedLabel) {
        throw new Error(`The label "${PROCESSED_LABEL_NAME}" was not found. Please run startExport() again to create it.`);
    }

    const effectiveQuery = `${gmailQuery} -label:"${PROCESSED_LABEL_NAME}"`;
    Logger.log(`Using effective Gmail query: "${effectiveQuery}"`);

    const destinationFolder = getOrCreateFolder(driveFolderName);

    // Process up to 50 threads per run to stay within time limits
    const threads = GmailApp.search(effectiveQuery, 0, 50);

    if (threads.length === 0) {
      Logger.log("No new emails found to process. Stopping the export process.");
      stopExport(); // All work is done, so we clean up.
      return;
    }

    Logger.log(`Found ${threads.length} new email thread(s) to process in this batch.`);

    const startTime = Date.now();
    const timeLimit = 4 * 60 * 1000; // 4 minutes in milliseconds to be safe

    for (const thread of threads) {
      // Check if we are running out of time before processing a new thread.
      if (Date.now() - startTime > timeLimit) {
        Logger.log("Approaching execution time limit. Pausing and scheduling next run.");
        return; // Exit. The trigger will fire again to continue the work.
      }

      processThread(thread, destinationFolder);
      thread.addLabel(processedLabel); // Mark as processed
    }

    Logger.log("Batch completed successfully. Will check for more emails in the next run.");

  } catch (e) {
    Logger.log(`A fatal error occurred: ${e.message}. The process will be stopped.`);
    stopExport(); // Stop the process on fatal error to prevent infinite loops.
  }
}

/**
 * Processes a single email thread, converting all its messages to PDF.
 * @param {GoogleAppsScript.Gmail.GmailThread} thread The thread to process.
 * @param {GoogleAppsScript.Drive.Folder} destinationFolder The folder to save PDFs in.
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
            if (!htmlContent) {
                htmlContent = `<pre>${message.getPlainBody()}</pre>`;
            }

            const htmlBlob = Utilities.newBlob(htmlContent, 'text/html', `${sanitizedSubject}.html`);
            const pdfBlob = htmlBlob.getAs('application/pdf');
            pdfBlob.setName(fileName);

            destinationFolder.createFile(pdfBlob);
            Logger.log(`Successfully created PDF: "${fileName}"`);

        } catch (e) {
            Logger.log(`Could not process message with subject "${message.getSubject()}". Error: ${e.message}`);
        }
    });
}


// =================================================================
// ============ HELPER FUNCTIONS ===================================
// =================================================================

/**
 * Retrieves configuration settings from a JSON file located in a specific Google Drive folder.
 */
function getConfig() {
  const configFolders = DriveApp.getFoldersByName(CONFIG_FOLDER_NAME);
  if (!configFolders.hasNext()) throw new Error(`Config folder "${CONFIG_FOLDER_NAME}" not found.`);

  const configFiles = configFolders.next().getFilesByName(CONFIG_FILE_NAME);
  if (!configFiles.hasNext()) throw new Error(`Config file "${CONFIG_FILE_NAME}" not found.`);

  try {
    return JSON.parse(configFiles.next().getBlob().getDataAsString());
  } catch (e) {
    throw new Error(`Failed to parse "${CONFIG_FILE_NAME}". Error: ${e.message}`);
  }
}

/**
 * Retrieves an existing Google Drive folder by name, or creates it if it doesn't exist.
 */
function getOrCreateFolder(folderName) {
  const folders = DriveApp.getFoldersByName(folderName);
  if (folders.hasNext()) return folders.next();
  Logger.log(`Creating new folder: "${folderName}".`);
  return DriveApp.createFolder(folderName);
}
