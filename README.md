# Gmail to PDF Exporter - Google Apps Script

This Google Apps Script allows you to automatically find emails in your Gmail account based on a search query, convert them to PDF, and save them to a specified folder in your Google Drive.

This script is designed to handle a large number of emails by processing them in batches, avoiding Google Apps Script's execution time limits.

## How it Works

The script reads its configuration from a `config.json` file. When you start the process, it creates a time-based trigger that runs the main export function every 10 minutes.

Each time it runs, the script processes a batch of emails. To keep track of which emails have already been converted, it creates and applies a Gmail label called **"PDF-Exported"** to each processed email thread. The script then automatically stops itself once all matching emails have been processed.

## Setup Instructions

Follow these steps to set up and use the script:

### 1. Create the Script Project
1.  Go to the [Google Apps Script dashboard](https://script.google.com/home).
2.  Click on **New project**.
3.  Give your project a name (e.g., "Gmail to PDF Exporter").
4.  Copy the code from `Code.gs` in this repository and paste it into the `Code.gs` file in your new Apps Script project, replacing any existing content.
5.  Show the `appsscript.json` manifest file by going to **Project Settings** (the gear icon ⚙️) and checking the box for **Show "appsscript.json" manifest file in editor**.
6.  Copy the JSON from `appsscript.json` in this repository and paste it into the `appsscript.json` file in your project.

### 2. Create the Configuration File
1.  In your Google Drive, create a new folder named `Email Exporter Config`.
2.  Inside this folder, create a new file named `config.json`.
3.  Open `config.json` and add your configuration:
    ```json
    {
      "gmailQuery": "label:your-label-name",
      "driveFolderName": "My Exported Emails"
    }
    ```
    -   **`gmailQuery`**: The search query to find the emails you want to export. The script will automatically exclude emails already labeled "PDF-Exported".
    -   **`driveFolderName`**: The name of the Google Drive folder where the PDFs will be saved. The script will create it if it doesn't exist.

### 3. Run the Script

Instead of running the main function directly, you now use `startExport` and `stopExport` to control the process.

#### To Start the Export:
1.  In the Apps Script editor, select the **`startExport`** function from the dropdown menu in the toolbar.
2.  Click the **Run** button.
3.  The first time you do this, you will need to grant permissions.

The script will start processing immediately and then run automatically every 10 minutes. You can check the execution logs to see its progress.

#### To Stop the Export:
1.  In the Apps Script editor, select the **`stopExport`** function from the dropdown menu.
2.  Click the **Run** button.
3.  This will delete the trigger and stop the script from running automatically.

### 4. Grant Permissions

When you first run `startExport`, Google will ask for permission to access your Gmail and Google Drive.

1.  Click **Review permissions**.
2.  Choose your Google account.
3.  You may see a warning that the app isn't verified. Click **Advanced**, then **Go to [Your Project Name] (unsafe)**.
4.  **Important**: This script requires several permissions to function correctly:
    -   **View and manage your spreadsheets in Google Drive**: This is a default permission, but not strictly used.
    -   **View and manage your files in Google Drive**: Required to create the output folder and save the PDF files.
    -   **Read, compose, send, and permanently delete all your email from Gmail**: This is the `gmail.modify` scope. It's required so the script can add the "PDF-Exported" label to emails it has processed.
    -   **Manage your Google Apps Script projects, triggers, and script executions**: This is required so the script can create and delete the time-based trigger for the batching process to work.

    Review the requested permissions during the authorization flow and click **Allow** if you are comfortable with them.

### 5. Check the Results

-   The exported PDFs will appear in the Google Drive folder you specified.
-   A new label named **"PDF-Exported"** will be created in your Gmail. Emails that have been processed will have this label.
-   You can monitor the script's activity by viewing the **Executions** log in the Apps Script editor. The script will log when it starts, how many emails it processes, and when it pauses or finishes.
