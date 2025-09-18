# Windows Desktop Organizer

This Python script helps you organize your Windows desktop by sorting files into categorized folders and grouping shortcuts based on your input.

## Features

-   **File Organization**: Automatically moves files (e.g., images, documents, videos) into designated folders (`Images`, `Documents`, etc.).
-   **Shortcut Organization**: Prompts you to categorize your desktop shortcuts (`.lnk` files) into folders that you define (e.g., `Games`, `Work`, `Utilities`).

## Requirements

-   Python 3.x

No external libraries are needed to run this script.

## How to Use

1.  **Download the Files**:
    -   Download `desktop_organizer.py`.
    -   It is recommended to place this script directly on your desktop.

2.  **Run the Script**:
    -   Open a terminal or command prompt.
    -   Navigate to the directory where you saved the script (e.g., your desktop).
    -   Run the script using the following command:
        ```bash
        python desktop_organizer.py
        ```

3.  **Use the Application**:
    -   A small GUI window will appear with two main options.

    ### Organize Files
    -   Click the **"Organize Files"** button to sort all files on your desktop (except for shortcuts and the script itself) into folders like `Images`, `Documents`, and `Archives`.
    -   New folders will be created on your desktop if they don't already exist.

    ### Organize Shortcuts
    -   Click the **"Organize Shortcuts"** button to manage your `.lnk` files.
    -   For each shortcut found on your desktop, a dialog box will appear asking you to enter a category name (e.g., "Games", "Work").
    -   The script will create folders for these categories and move the shortcuts into them.
    -   If you leave the category blank for a shortcut, it will be skipped.

## Customization

You can customize the file organization by editing the `FILE_TYPE_MAPPINGS` dictionary at the top of the `desktop_organizer.py` script. You can add new categories or change the file extensions associated with existing ones.
