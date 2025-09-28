# Gmail Email Downloader

This Python script downloads all emails from a specific Gmail account and saves them as individual `.eml` files.

## Setup

Before running the script, you need to enable the Gmail API for your Google Account and download your API credentials.

### 1. Enable the Gmail API

1.  Go to the [Google Cloud Console](https://console.cloud.google.com/).
2.  Create a new project or select an existing one.
3.  From the navigation menu, go to **APIs & Services > Library**.
4.  Search for "Gmail API" and enable it for your project.

### 2. Create OAuth 2.0 Credentials

1.  Go to the [Google Cloud Console](https://console.cloud.google.com/).
2.  From the navigation menu, go to **APIs & Services > Credentials**.
3.  Click **Create Credentials** and select **OAuth client ID**.
4.  If prompted, configure the consent screen:
    *   Choose **External** for the user type.
    *   Fill in the required fields (App name, User support email, Developer contact information). You can use dummy information for a personal project.
    *   On the Scopes page, you can skip adding scopes for now.
    *   On the Test users page, add the email address of the Google account you want to access.
5.  Configure the OAuth client ID:
    *   Select **Desktop app** as the Application type.
    *   Give it a name (e.g., "Gmail Downloader").
6.  Click **Create**. A window will appear with your client ID and client secret.
7.  Click **DOWNLOAD JSON** to download the credentials file.
8.  **Rename the downloaded file to `credentials.json` and place it in the same directory as the Python script.**

## Usage

1.  **Install dependencies:**

    ```bash
    pip install --upgrade google-api-python-client google-auth-httplib2 google-auth-oauthlib
    ```

2.  **Run the script:**

    ```bash
    python download_emails.py
    ```

    The first time you run the script, it will open a new tab in your web browser and ask you to authorize access to your Gmail account. After you approve, it will create a `token.json` file in the same directory. This file stores your authorization tokens, so you won't have to log in every time you run the script.

    The script will create an `emails` directory and save all your downloaded emails there.