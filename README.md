# Gmail to PDF Exporter - Google Apps Script

This Google Apps Script allows you to automatically find emails in your Gmail account based on a search query, convert them to PDF, and save them to a specified folder in your Google Drive.

This script is designed to handle a large number of emails by processing them in batches, avoiding Google Apps Script's execution time limits.

## How it Works

The script is configured using a `config.json` file where you can define multiple "export jobs". Each job consists of a Gmail search query and a destination Google Drive folder.

When you start the process, the script creates a time-based trigger that runs every 10 minutes. On each run, it processes a batch of emails for one of the jobs, then moves to the next job on the subsequent run (round-robin style).

To keep track of which emails have already been converted, it applies a Gmail label called **"PDF-Exported"** to each processed email thread. This prevents the same email from being exported multiple times, even if it matches queries from different jobs. The script automatically stops itself after it has cycled through all jobs and found no new emails to process in any of them.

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
3.  Open `config.json` and add your configurations as a JSON array. Each object in the array is a separate export job.

    **Example `config.json` with multiple jobs:**
    ```json
    [
      {
        "gmailQuery": "label:invoices has:attachment",
        "driveFolderName": "Company Invoices"
      },
      {
        "gmailQuery": "from:important-client@example.com",
        "driveFolderName": "Important Client Emails"
      },
      {
        "gmailQuery": "subject:\"Weekly Report\"",
        "driveFolderName": "Project Weekly Reports"
      }
    ]
    ```
    -   **`gmailQuery`**: The search query to find the emails for a specific job.
    -   **`driveFolderName`**: The name of the Google Drive folder where PDFs for that job will be saved. You can specify nested folders using a `/` separator (e.g., `"Exports/Invoices"`). The script will create the entire path if it doesn't exist.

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
