import os
import base64
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import InstalledAppFlow
from google.auth.transport.requests import Request
from googleapiclient.discovery import build

# If modifying these scopes, delete the file token.json.
SCOPES = ['https://www.googleapis.com/auth/gmail.readonly']

def main():
    """Shows basic usage of the Gmail API.
    Lists the user's Gmail labels.
    """
    creds = None
    # The file token.json stores the user's access and refresh tokens, and is
    # created automatically when the authorization flow completes for the first
    # time.
    if os.path.exists('token.json'):
        creds = Credentials.from_authorized_user_file('token.json', SCOPES)
    # If there are no (valid) credentials available, let the user log in.
    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            creds.refresh(Request())
        else:
            flow = InstalledAppFlow.from_client_secrets_file(
                'credentials.json', SCOPES)
            creds = flow.run_local_server(port=0)
        # Save the credentials for the next run
        with open('token.json', 'w') as token:
            token.write(creds.to_json())

    service = build('gmail', 'v1', credentials=creds)

    # Create output directory if it doesn't exist
    if not os.path.exists('emails'):
        os.makedirs('emails')

    # Call the Gmail API to fetch messages
    messages = []
    page_token = None
    while True:
        results = service.users().messages().list(userId='me', pageToken=page_token).execute()
        messages.extend(results.get('messages', []))
        page_token = results.get('nextPageToken')
        if not page_token:
            break

    print(f"Found {len(messages)} emails. Starting download...")

    # Download each email
    for i, message_info in enumerate(messages):
        msg_id = message_info['id']
        print(f"Downloading email {i + 1}/{len(messages)} (ID: {msg_id})...")
        try:
            # Get the raw email content
            message = service.users().messages().get(userId='me', id=msg_id, format='raw').execute()

            # The 'raw' field contains the base64url-encoded email
            raw_email = message['raw']

            # Decode the base64url string
            email_data = base64.urlsafe_b64decode(raw_email.encode('ASCII'))

            # Save the email to an .eml file
            with open(os.path.join('emails', f'{msg_id}.eml'), 'wb') as f:
                f.write(email_data)
        except Exception as e:
            print(f"An error occurred while downloading email {msg_id}: {e}")

    print("All emails have been downloaded successfully.")

if __name__ == '__main__':
    main()