<?php

// --- CONFIGURATION ---
header('Content-Type: application/json');
ini_set('display_errors', 0); // Do not display errors to the client
ini_set('log_errors', 1);     // Log errors

$db_file = __DIR__ . '/data/database.json';
$log_file = __DIR__ . '/data/error.log';
ini_set('error_log', $log_file); // Set the error log file

// --- HELPER FUNCTIONS ---

/**
 * Logs an error message to the specified log file.
 * @param string $message The error message to log.
 */
function log_error($message) {
    error_log($message);
}

/**
 * Reads and decodes the tasks from the database file.
 * @return array The array of tasks.
 */
function get_tasks() {
    global $db_file;
    if (!file_exists($db_file)) {
        throw new Exception("Database file not found.");
    }
    $json_data = file_get_contents($db_file);
    $tasks = json_decode($json_data, true);
    if (json_last_error() !== JSON_ERROR_NONE) {
        throw new Exception("Failed to decode database JSON: " . json_last_error_msg());
    }
    return $tasks;
}

/**
 * Encodes and saves tasks to the database file with file locking.
 * @param array $tasks The array of tasks to save.
 */
function save_tasks($tasks) {
    global $db_file;
    $json_data = json_encode($tasks, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
    $fp = fopen($db_file, 'w');
    if (!$fp) {
        throw new Exception("Failed to open database file for writing.");
    }
    if (flock($fp, LOCK_EX)) {
        fwrite($fp, $json_data);
        fflush($fp);
        flock($fp, LOCK_UN);
    } else {
        throw new Exception("Failed to acquire exclusive lock on database file.");
    }
    fclose($fp);
}

/**
 * Sends a JSON response and exits the script.
 * @param int $status_code The HTTP status code.
 * @param mixed $data The data to encode as JSON.
 */
function send_response($status_code, $data) {
    http_response_code($status_code);
    echo json_encode($data);
    exit;
}

/**
 * Gets the next available ID for a new item in an array.
 * @param array $items The array of items (tasks or notes).
 * @return int The next available ID.
 */
function get_next_id($items) {
    if (empty($items)) {
        return 1;
    }
    $max_id = 0;
    foreach ($items as $item) {
        if (isset($item['id']) && $item['id'] > $max_id) {
            $max_id = $item['id'];
        }
    }
    return $max_id + 1;
}

/**
 * Validates a task object.
 * @param array $task The task data to validate.
 */
function validate_task_data($task) {
    $allowed_statuses = ['Open', 'On Hold', 'Done', 'Canceled'];
    $allowed_priorities = ['Low', 'Medium', 'High'];

    if (isset($task['status']) && !in_array($task['status'], $allowed_statuses)) {
        throw new Exception("Invalid status value provided.");
    }
    if (isset($task['priority']) && !in_array($task['priority'], $allowed_priorities)) {
        throw new Exception("Invalid priority value provided.");
    }
    // Add more validation rules as needed
}


// --- MAIN ROUTER ---

try {
    $action = '';
    $request_method = $_SERVER['REQUEST_METHOD'];
    $post_data = [];

    if ($request_method === 'GET') {
        $action = isset($_GET['action']) ? $_GET['action'] : '';
    } elseif ($request_method === 'POST') {
        $json_input = file_get_contents('php://input');
        $post_data = json_decode($json_input, true);
        if (json_last_error() !== JSON_ERROR_NONE) {
            throw new Exception("Invalid JSON received in POST request: " . json_last_error_msg());
        }
        $action = isset($post_data['action']) ? $post_data['action'] : '';
    }

    $tasks = get_tasks();

    switch ($action) {
        case 'getAllTasks':
        case 'exportState':
            send_response(200, $tasks);
            break;

        case 'createTask':
            $new_task_data = $post_data['data'];
            validate_task_data($new_task_data);
            $new_task_data['id'] = get_next_id($tasks);
            $tasks[] = $new_task_data;
            save_tasks($tasks);
            send_response(201, $new_task_data);
            break;

        case 'updateTask':
            $task_id = $post_data['id'];
            $update_data = $post_data['data'];
            validate_task_data($update_data);
            $task_found = false;
            foreach ($tasks as &$task) {
                if ($task['id'] == $task_id) {
                    $task = array_merge($task, $update_data);
                    $task_found = true;
                    break;
                }
            }
            if (!$task_found) throw new Exception("Task with ID $task_id not found.");
            save_tasks($tasks);
            send_response(200, ['message' => 'Task updated successfully.']);
            break;

        case 'deleteTask':
            $task_id = $post_data['id'];
            $tasks = array_filter($tasks, function($task) use ($task_id) {
                return $task['id'] != $task_id;
            });
            save_tasks(array_values($tasks)); // Re-index array
            send_response(200, ['message' => 'Task deleted successfully.']);
            break;

        case 'createNote':
            $task_id = $post_data['id'];
            $note_data = $post_data['data'];
            $task_found = false;
            foreach ($tasks as &$task) {
                if ($task['id'] == $task_id) {
                    if (!isset($task['notes'])) $task['notes'] = [];
                    $note_data['id'] = get_next_id($task['notes']);
                    $task['notes'][] = $note_data;
                    $task_found = true;
                    break;
                }
            }
            if (!$task_found) throw new Exception("Task with ID $task_id not found for creating note.");
            save_tasks($tasks);
            send_response(201, $note_data);
            break;

        case 'updateNote':
            $task_id = $post_data['id'];
            $note_id = $post_data['noteId'];
            $update_data = $post_data['data'];
            $note_found = false;
            foreach ($tasks as &$task) {
                if ($task['id'] == $task_id) {
                    foreach ($task['notes'] as &$note) {
                        if ($note['id'] == $note_id) {
                            $note = array_merge($note, $update_data);
                            $note_found = true;
                            break 2;
                        }
                    }
                }
            }
            if (!$note_found) throw new Exception("Note with ID $note_id in Task $task_id not found.");
            save_tasks($tasks);
            send_response(200, ['message' => 'Note updated successfully.']);
            break;

        case 'deleteNote':
            $task_id = $post_data['id'];
            $note_id = $post_data['noteId'];
            $note_found = false;
            foreach ($tasks as &$task) {
                if ($task['id'] == $task_id) {
                    $original_note_count = count($task['notes']);
                    $task['notes'] = array_filter($task['notes'], function($note) use ($note_id) {
                        return $note['id'] != $note_id;
                    });
                    if (count($task['notes']) < $original_note_count) {
                        $note_found = true;
                        $task['notes'] = array_values($task['notes']); // Re-index
                    }
                    break;
                }
            }
            if (!$note_found) throw new Exception("Note with ID $note_id in Task $task_id not found for deletion.");
            save_tasks($tasks);
            send_response(200, ['message' => 'Note deleted successfully.']);
            break;

        case 'updateTaskTags':
            $task_id = $post_data['id'];
            $tags_data = $post_data['data'];
            $task_found = false;
            foreach ($tasks as &$task) {
                if ($task['id'] == $task_id) {
                    $task['tags'] = $tags_data;
                    $task_found = true;
                    break;
                }
            }
            if (!$task_found) throw new Exception("Task with ID $task_id not found for updating tags.");
            save_tasks($tasks);
            send_response(200, ['message' => 'Tags updated successfully.']);
            break;

        case 'importState':
            $new_tasks = $post_data['data'];
            if (!is_array($new_tasks)) {
                throw new Exception("Invalid data format for import; expected an array of tasks.");
            }
            // Basic validation of the new state's structure
            foreach ($new_tasks as $task) {
                if (!isset($task['id']) || !isset($task['name'])) {
                    throw new Exception("Invalid task object found in import data.");
                }
            }
            save_tasks($new_tasks);
            send_response(200, ['message' => 'State imported successfully.']);
            break;

        case 'updateTaskNotes':
            $task_id = $post_data['id'];
            $notes_data = $post_data['data'];
            if (!is_array($notes_data)) {
                throw new Exception("Invalid data format for notes; expected an array.");
            }
            $task_found = false;
            foreach ($tasks as &$task) {
                if ($task['id'] == $task_id) {
                    $task['notes'] = $notes_data;
                    $task_found = true;
                    break;
                }
            }
            if (!$task_found) throw new Exception("Task with ID $task_id not found for updating notes.");
            save_tasks($tasks);
            send_response(200, ['message' => 'Notes updated successfully.']);
            break;

        default:
            throw new Exception("Invalid action specified: '" . $action . "'");
    }

} catch (Exception $e) {
    log_error($e->getMessage() . " in " . $e->getFile() . " on line " . $e->getLine());
    send_response(500, ['error' => 'A server error occurred. Please check the logs.']);
}

?>
