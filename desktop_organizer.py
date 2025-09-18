import os
import shutil
import tkinter as tk
from tkinter import messagebox, simpledialog

# --- Configuration ---
# Mapping of file extensions to folder names.
# Users can customize this dictionary.
FILE_TYPE_MAPPINGS = {
    "Images": [".jpg", ".jpeg", ".png", ".gif", ".bmp", ".svg"],
    "Documents": [".pdf", ".docx", "doc", ".txt", ".xlsx", ".pptx", ".csv"],
    "Archives": [".zip", ".rar", ".7z", ".tar", ".gz"],
    "Executables": [".exe", ".msi"],
    "Scripts": [".py", ".js", ".html", ".css", ".sh", ".bat"],
    "Videos": [".mp4", ".mov", ".avi", ".mkv"],
    "Audio": [".mp3", ".wav", ".aac"],
}

# --- Core Logic ---

def get_desktop_path():
    """Gets the user's desktop path."""
    return os.path.join(os.path.expanduser("~"), "Desktop")

def organize_files(desktop_path):
    """
    Organizes files on the desktop into subfolders based on their extension.
    It skips directories, the script itself, and shortcut files (.lnk).
    """
    files_moved = 0
    for item_name in os.listdir(desktop_path):
        item_path = os.path.join(desktop_path, item_name)

        # Skip directories, this script, and shortcuts
        if os.path.isdir(item_path) or item_name == "desktop_organizer.py" or item_name.lower().endswith(".lnk"):
            continue

        # Find the correct folder for the file
        destination_folder_name = "Other"
        for folder, extensions in FILE_TYPE_MAPPINGS.items():
            if any(item_name.lower().endswith(ext) for ext in extensions):
                destination_folder_name = folder
                break

        # Create the destination folder if it doesn't exist
        destination_path = os.path.join(desktop_path, destination_folder_name)
        if not os.path.exists(destination_path):
            os.makedirs(destination_path)
            print(f"Created folder: {destination_path}")

        # Move the file
        try:
            shutil.move(item_path, os.path.join(destination_path, item_name))
            files_moved += 1
            print(f"Moved '{item_name}' to '{destination_folder_name}'")
        except Exception as e:
            print(f"Could not move '{item_name}'. Error: {e}")

    return files_moved

def organize_shortcuts(desktop_path, parent_app):
    """
    Organizes shortcuts (.lnk files) into user-defined categories.
    """
    shortcuts = [f for f in os.listdir(desktop_path) if f.lower().endswith(".lnk") and os.path.isfile(os.path.join(desktop_path, f))]
    if not shortcuts:
        messagebox.showinfo("No Shortcuts Found", "No new shortcuts (.lnk files) were found on the desktop to organize.")
        return 0

    moved_count = 0
    for shortcut in shortcuts:
        # Ask the user for the category
        category = simpledialog.askstring("Categorize Shortcut", f"Enter a category for '{shortcut}':\n(e.g., Games, Work, Utilities, General)\n\nLeave blank to skip.", parent=parent_app)

        if category and category.strip():
            category = category.strip()
            # Create category folder if it doesn't exist
            category_path = os.path.join(desktop_path, category)
            if not os.path.exists(category_path):
                os.makedirs(category_path)

            # Move the shortcut
            try:
                shutil.move(os.path.join(desktop_path, shortcut), os.path.join(category_path, shortcut))
                print(f"Moved '{shortcut}' to '{category}'")
                moved_count += 1
            except Exception as e:
                print(f"Could not move '{shortcut}'. Error: {e}")
    return moved_count

# --- GUI ---

class OrganizerApp(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title("Desktop Organizer")
        self.geometry("400x350")
        self.resizable(False, False)

        main_frame = tk.Frame(self, padx=10, pady=10)
        main_frame.pack(fill="both", expand=True)

        # --- File Organization Section ---
        file_frame = tk.LabelFrame(main_frame, text="Organize Files", padx=10, pady=10)
        file_frame.pack(pady=10, padx=10, fill="x")

        file_label = tk.Label(file_frame, text="Move all files (except shortcuts) into categorized folders.")
        file_label.pack()

        self.organize_files_button = tk.Button(file_frame, text="Organize Files", command=self.run_file_organization)
        self.organize_files_button.pack(pady=(10, 5))

        # --- Shortcut Organization Section ---
        shortcut_frame = tk.LabelFrame(main_frame, text="Organize Shortcuts", padx=10, pady=10)
        shortcut_frame.pack(pady=10, padx=10, fill="x")

        shortcut_label = tk.Label(shortcut_frame, text="Categorize desktop shortcuts (.lnk files) into folders.")
        shortcut_label.pack()

        self.organize_shortcuts_button = tk.Button(shortcut_frame, text="Organize Shortcuts", command=self.run_shortcut_organization)
        self.organize_shortcuts_button.pack(pady=(10, 5))

    def run_file_organization(self):
        desktop_path = get_desktop_path()
        if messagebox.askyesno("Confirm File Organization", f"This will organize all files (not shortcuts) on your desktop at:\n'{desktop_path}'\n\nAre you sure you want to continue?"):
            try:
                files_moved = organize_files(desktop_path)
                messagebox.showinfo("Success", f"File organization complete! Moved {files_moved} file(s).")
            except Exception as e:
                messagebox.showerror("Error", f"An error occurred during file organization: {e}")

    def run_shortcut_organization(self):
        desktop_path = get_desktop_path()
        if messagebox.askyesno("Confirm Shortcut Organization", "This will help you categorize all .lnk shortcuts on your desktop into folders.\n\nProceed?"):
            try:
                shortcuts_moved = organize_shortcuts(desktop_path, self)
                messagebox.showinfo("Success", f"Shortcut organization complete! Moved {shortcuts_moved} shortcut(s).")
            except Exception as e:
                messagebox.showerror("Error", f"An error occurred during shortcut organization: {e}")

# --- Main Execution ---

if __name__ == "__main__":
    app = OrganizerApp()
    app.mainloop()
