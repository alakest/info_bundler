/**
 * @OnlyCurrentDoc
 */

// Configuration constants
const CONFIG_FOLDER_NAME = "Email Exporter Config";
const CONFIG_FILE_NAME = "config.json";

/**
 * Retrieves configuration settings from a JSON file located in a specific Google Drive folder.
 *
 * @returns {object} The configuration object with 'gmailQuery' and 'driveFolderName'.
 * @throws {Error} If the configuration folder or file is not found, or if the file content is not valid JSON.
 */
function getConfig() {
  const configFolders = DriveApp.getFoldersByName(CONFIG_FOLDER_NAME);
  if (!configFolders.hasNext()) {
    throw new Error(`Configuration folder not found. Please create a folder named "${CONFIG_FOLDER_NAME}" in your Google Drive.`);
  }
  const configFolder = configFolders.next();

  const configFiles = configFolder.getFilesByName(CONFIG_FILE_NAME);
  if (!configFiles.hasNext()) {
    throw new Error(`Configuration file not found. Please create a file named "${CONFIG_FILE_NAME}" inside the "${CONFIG_FOLDER_NAME}" folder.`);
  }
  const configFile = configFiles.next();

  try {
    const configContent = configFile.getBlob().getDataAsString();
    return JSON.parse(configContent);
  } catch (e) {
    throw new Error(`Failed to parse "${CONFIG_FILE_NAME}". Please ensure it is a valid JSON file. Error: ${e.message}`);
  }
}

/**
 * Retrieves an existing Google Drive folder by name, or creates it if it doesn't exist.
 *
 * @param {string} folderName The name of the folder to find or create.
 * @returns {GoogleAppsScript.Drive.Folder} The Folder object.
 */
function getOrCreateFolder(folderName) {
  const folders = DriveApp.getFoldersByName(folderName);
  if (folders.hasNext()) {
    Logger.log(`Found existing folder: "${folderName}".`);
    return folders.next();
  }
  Logger.log(`Creating new folder: "${folderName}".`);
  return DriveApp.createFolder(folderName);
}

/**
 * The main function to run the email export process.
 * It reads a configuration, searches for emails, converts them to PDF, and saves them to Google Drive.
 */
function exportEmailsAsPDFs() {
  try {
    Logger.log("Starting email to PDF export process...");

    const config = getConfig();
    const { gmailQuery, driveFolderName } = config;

    if (!gmailQuery || !driveFolderName) {
      throw new Error("Invalid configuration. The 'config.json' file must contain 'gmailQuery' and 'driveFolderName' properties.");
    }

    Logger.log(`Using Gmail query: "${gmailQuery}"`);
    Logger.log(`Using destination folder: "${driveFolderName}"`);

    const destinationFolder = getOrCreateFolder(driveFolderName);
    const threads = GmailApp.search(gmailQuery);

    if (threads.length === 0) {
      Logger.log("No email threads found matching the query.");
      return;
    }

    Logger.log(`Found ${threads.length} email thread(s). Processing messages...`);

    threads.forEach((thread) => {
      const messages = thread.getMessages();
      messages.forEach((message) => {
        try {
          const subject = message.getSubject();
          const date = message.getDate();

          // Sanitize the subject to create a valid file name
          const sanitizedSubject = subject.replace(/[\\/:"*?<>|]/g, '_');
          const timestamp = Utilities.formatDate(date, Session.getScriptTimeZone(), "yyyy-MM-dd_HH-mm-ss");
          const fileName = `${timestamp}_${sanitizedSubject}.pdf`;

          let htmlContent = message.getBody();
          // If the message has no HTML body, use the plain text body wrapped in <pre> tags
          if (!htmlContent) {
            const plainBody = message.getPlainBody();
            htmlContent = `<pre>${plainBody}</pre>`;
          }

          // Create a blob from the HTML content and convert it to a PDF
          const htmlBlob = Utilities.newBlob(htmlContent, 'text/html', `${sanitizedSubject}.html`);
          const pdfBlob = htmlBlob.getAs('application/pdf');
          pdfBlob.setName(fileName);

          // Save the PDF file to the destination folder
          destinationFolder.createFile(pdfBlob);
          Logger.log(`Successfully created and saved PDF: "${fileName}"`);

        } catch (e) {
          // Log errors for individual messages but continue the script
          Logger.log(`Could not process message with subject "${message.getSubject()}". Error: ${e.message}`);
        }
      });
    });

    Logger.log("Email to PDF export process completed successfully.");

  } catch (e) {
    // Log fatal errors that stop the script
    Logger.log(`A fatal error occurred: ${e.message}`);
  }
}
