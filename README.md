# Gmail to PDF Exporter - Google Apps Script

This Google Apps Script allows you to automatically find emails in your Gmail account based on a search query, convert them to PDF, and save them to a specified folder in your Google Drive.

## How it Works

The script reads its configuration from a `config.json` file that you place in a specific Google Drive folder. It then uses the Gmail API to search for emails and the Drive API to save the generated PDFs.

## Setup Instructions

Follow these steps to set up and use the script:

### 1. Create the Script Project

1.  Go to the [Google Apps Script dashboard](https://script.google.com/home).
2.  Click on **New project**.
3.  Give your project a name (e.g., "Gmail to PDF Exporter").
4.  Copy the code from `Code.gs` in this repository and paste it into the `Code.gs` file in your new Apps Script project, replacing any existing content.
5.  Copy the JSON from `appsscript.json` in this repository and paste it into the `appsscript.json` manifest file in your project. To see the manifest, go to **Project Settings** and check the box for **Show "appsscript.json" manifest file in editor**.

### 2. Create the Configuration Folder and File

1.  In your Google Drive, create a new folder named `Email Exporter Config`.
2.  Inside this folder, create a new file named `config.json`.
3.  Open the `config.json` file and add the following content, customizing it to your needs:

    ```json
    {
      "gmailQuery": "label:your-label-name",
      "driveFolderName": "My Exported Emails"
    }
    ```

    -   **`gmailQuery`**: This is the search query that Gmail will use to find the emails. You can use any valid Gmail search operator. For example, `from:example@example.com`, `subject:(important)`, or `label:my-special-label`.
    -   **`driveFolderName`**: This is the name of the folder in your Google Drive where the PDFs will be saved. If the folder doesn't exist, the script will create it for you.

### 3. Run the Script

1.  Go back to your Apps Script project.
2.  From the dropdown menu in the toolbar, select the `exportEmailsAsPDFs` function.
3.  Click the **Run** button.

### 4. Grant Permissions

The first time you run the script, Google will ask you to grant permissions for it to access your Gmail and Google Drive.

1.  A dialog box will appear asking for authorization. Click **Review permissions**.
2.  Choose the Google account you want to use.
3.  You might see a warning that the app isn't verified. If so, click on **Advanced** and then **Go to [Your Project Name] (unsafe)**.
4.  Review the requested permissions and click **Allow**.

### 5. Check the Results

Once the script has finished running, you can check the execution log in the Apps Script editor to see the progress and any errors. The exported PDF files will be available in the Google Drive folder you specified in your `config.json`.

## Notes

-   The script is designed to be run manually. You can also set up a time-based trigger to run it automatically (e.g., daily).
-   Each PDF file is named with the email's date and subject to ensure uniqueness and easy sorting.
-   If an email has no HTML content, the script will use the plain text content and wrap it in `<pre>` tags to preserve formatting.
-   The script will process all messages within the threads that match your query. If a thread has multiple messages, each one will be saved as a separate PDF.
