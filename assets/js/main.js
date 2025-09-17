document.addEventListener('DOMContentLoaded', () => {
    // --- STATE ---
    let tasks = [];
    const taskListEl = document.getElementById('task-list');
    const taskDetailsContainerEl = document.getElementById('task-details-container');
    const taskDetailsEl = document.getElementById('task-details');
    const placeholderEl = document.getElementById('placeholder');

    let selectedTaskId = null;
    let isEditingTags = false;
    let editingNoteId = null;
    let isEditingNotes = false;
    let isEditingDueDate = false;
    let isEditingDueTime = false;
    const expandedGroups = new Set(['Development', 'Design']);

    // --- API HELPERS ---
    const apiCall = async (body) => {
        try {
            const response = await fetch('api.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            if (!response.ok) {
                const errorResult = await response.json();
                throw new Error(errorResult.error || 'API request failed');
            }
            return await response.json();
        } catch (error) {
            console.error("API Error:", error);
            alert(`An error occurred: ${error.message}. Check the console for details.`);
            return null;
        }
    };

    const fetchAllTasks = async () => {
        try {
            const response = await fetch('api.php?action=getAllTasks');
            if (!response.ok) {
                throw new Error('Failed to fetch tasks');
            }
            tasks = await response.json();
            renderTaskList();
        } catch (error) {
            console.error("Fetch Error:", error);
            alert("Could not load tasks from the server.");
        }
    };

    // --- GEMINI API HELPERS (Unchanged) ---
    const callGeminiAPI = async (prompt, buttonEl) => {
        const originalText = buttonEl.innerHTML;
        buttonEl.disabled = true;
        buttonEl.innerHTML = `<div class="spinner"></div>`;
        const apiKey = ""; // Intentionally blank
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;
        const payload = { contents: [{ parts: [{ text: prompt }] }] };
        try {
            const response = await fetch(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error ? error.error.message : 'API request failed');
            }
            const result = await response.json();
            return result.candidates?.[0]?.content?.parts?.[0]?.text || '';
        } catch (error) {
            console.error("Gemini API Error:", error);
            alert(`An error occurred with the Gemini API: ${error.message}`);
            return null;
        } finally {
            buttonEl.disabled = false;
            buttonEl.innerHTML = originalText;
        }
    };

    // --- HELPERS (Unchanged) ---
    const tagColors = ['bg-sky-100 text-sky-800', 'bg-emerald-100 text-emerald-800', 'bg-rose-100 text-rose-800', 'bg-violet-100 text-violet-800', 'bg-amber-100 text-amber-800', 'bg-slate-200 text-slate-700', 'bg-indigo-100 text-indigo-800', 'bg-pink-100 text-pink-800'];
    const getTagColor = (tag) => {
        let hash = 0;
        for (let i = 0; i < tag.length; i++) {
            hash = tag.charCodeAt(i) + ((hash << 5) - hash);
        }
        return tagColors[Math.abs(hash % tagColors.length)];
    };

    // --- RENDER FUNCTIONS (Largely Unchanged, read from global `tasks` array) ---
    const renderTaskList = () => {
        taskListEl.innerHTML = '';
        const parseDateAsLocal = (dateString) => {
            if (!dateString) return null;
            const [year, month, day] = dateString.split('-').map(Number);
            return new Date(year, month - 1, day);
        };
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const friday = new Date(today);
        friday.setDate(today.getDate() + (5 - today.getDay() + 7) % 7);

        const tasksDueToday = tasks.filter(task => {
            const taskDueDate = parseDateAsLocal(task.dueDate);
            return taskDueDate && taskDueDate.valueOf() === today.valueOf();
        });
        const tasksDueThisWeek = tasks.filter(task => {
            const taskDueDate = parseDateAsLocal(task.dueDate);
            return taskDueDate && taskDueDate > today && taskDueDate <= friday;
        });

        const renderTaskItem = (task) => {
            const isSelected = task.id === selectedTaskId;
            return `
                <div class="task-item flex items-center justify-between p-3 my-1 rounded-lg cursor-pointer border-l-4 ${isSelected ? 'bg-sky-50 border-sky-500 shadow-sm' : 'border-transparent hover:bg-slate-100'}" data-id="${task.id}">
                    <div class="flex items-start" data-role="task-content">
                        <div class="flex-shrink-0 mr-3 mt-1">${task.icon}</div>
                        <div class="flex-grow min-w-0">
                            <h3 class="font-semibold truncate ${task.completed ? 'line-through text-slate-500' : 'text-slate-800'}">${task.name}</h3>
                            <p class="text-sm text-slate-600 truncate">${task.summary}</p>
                        </div>
                    </div>
                    <input type="checkbox" data-id="${task.id}" ${task.completed ? 'checked' : ''} class="form-checkbox h-5 w-5 rounded text-sky-600 focus:ring-sky-500 ml-4 flex-shrink-0 cursor-pointer">
                </div>`;
        };

        let html = '';
        if (tasksDueToday.length > 0) html += `<div class="py-1 px-2"><h3 class="font-bold text-rose-600 text-md mb-1">By end of day</h3>${tasksDueToday.map(renderTaskItem).join('')}<hr class="my-3"></div>`;
        if (tasksDueThisWeek.length > 0) html += `<div class="py-1 px-2"><h3 class="font-bold text-amber-600 text-md mb-1">By end of week</h3>${tasksDueThisWeek.map(renderTaskItem).join('')}<hr class="my-3"></div>`;

        const groupedTasks = tasks.reduce((acc, task) => {
            if (!acc[task.type]) acc[task.type] = [];
            acc[task.type].push(task);
            return acc;
        }, {});

        for (const type in groupedTasks) {
            const isExpanded = expandedGroups.has(type);
            html += `
                <div class="py-1">
                    <div data-group-type="${type}" class="flex items-center justify-between p-2 rounded-lg cursor-pointer hover:bg-slate-100">
                        <div class="flex items-center">
                            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 text-slate-500 transform transition-transform ${isExpanded ? 'rotate-90' : ''}" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" /></svg>
                            <h3 class="font-bold text-slate-800 text-md">${type}</h3>
                        </div>
                        <span class="text-sm font-medium bg-slate-200 text-slate-600 rounded-full px-2 py-0.5">${groupedTasks[type].length}</span>
                    </div>
                    <div class="pl-4 ${isExpanded ? '' : 'hidden'}">${groupedTasks[type].map(renderTaskItem).join('')}</div>
                </div>`;
        }
        taskListEl.innerHTML = html;
    };

    const renderTaskDetails = (taskId) => {
        const task = tasks.find(t => t.id === taskId);
        if (!task) {
            placeholderEl.style.display = 'flex';
            taskDetailsEl.style.display = 'none';
            return;
        }
        placeholderEl.style.display = 'none';
        taskDetailsEl.style.display = 'block';

        const priorityColors = { 'High': 'bg-rose-100 text-rose-800', 'Medium': 'bg-amber-100 text-amber-800', 'Low': 'bg-sky-100 text-sky-800' };
        const statusColors = { 'Open': 'bg-blue-100 text-blue-800', 'On Hold': 'bg-gray-100 text-gray-800', 'Done': 'bg-emerald-100 text-emerald-800', 'Canceled': 'bg-red-100 text-red-800' };

        taskDetailsEl.innerHTML = `
            <div class="space-y-6">
                <div>
                    <div class="flex items-start justify-between">
                        <div class="flex items-start">
                            <div class="flex-shrink-0 mr-4 mt-1">${task.icon}</div>
                            <div>
                                <h2 class="text-2xl font-bold text-slate-800">${task.name}</h2>
                                <p class="text-md text-slate-600">${task.summary}</p>
                            </div>
                        </div>
                        <button id="suggest-subtasks-btn" class="flex items-center gap-2 ml-4 px-3 py-2 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-700 rounded-lg transition-colors flex-shrink-0">✨ Suggest Sub-tasks</button>
                    </div>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-5 gap-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <div><h4 class="text-sm font-medium text-slate-500">Type</h4><p class="text-md font-semibold mt-0.5">${task.type}</p></div>
                    <div><h4 class="text-sm font-medium text-slate-500">Status</h4><span id="status-badge" class="text-sm font-medium px-2.5 py-0.5 rounded-full cursor-pointer ${statusColors[task.status] || ''}">${task.status}</span></div>
                    <div><h4 class="text-sm font-medium text-slate-500">Priority</h4><span id="priority-badge" class="text-sm font-medium px-2.5 py-0.5 rounded-full cursor-pointer ${priorityColors[task.priority] || ''}">${task.priority}</span></div>
                    <div><h4 class="text-sm font-medium text-slate-500">Due Date</h4><div id="due-date-wrapper" class="mt-0.5"></div></div>
                    <div><h4 class="text-sm font-medium text-slate-500">Due Time</h4><div id="due-time-wrapper" class="mt-0.5"></div></div>
                </div>
                <div id="tags-section-wrapper"></div>
                <div id="notes-section-wrapper"></div>
            </div>`;
        renderDueDate(task);
        renderDueTime(task);
        renderTagsSection(task);
        renderNotesSection(task);
    };

    const renderDueDate = (task) => {
        const wrapper = document.getElementById('due-date-wrapper');
        if (!wrapper) return;
        if (isEditingDueDate) {
            wrapper.innerHTML = `<div><input type="date" id="due-date-input" class="w-full p-1 border border-slate-300 rounded-md shadow-sm text-sm" value="${task.dueDate}"><div class="flex items-center gap-2 mt-2 justify-end"><button id="cancel-due-date-btn" class="px-2 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md">Cancel</button><button id="save-due-date-btn" class="px-2 py-1 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-md">Save</button></div></div>`;
        } else {
            wrapper.innerHTML = `<p id="due-date-text" class="text-md font-semibold cursor-pointer">${task.dueDate || 'Not set'}</p>`;
        }
    };

    const renderDueTime = (task) => {
        const wrapper = document.getElementById('due-time-wrapper');
        if (!wrapper) return;
        if (isEditingDueTime) {
            wrapper.innerHTML = `<div><input type="time" id="due-time-input" class="w-full p-1 border border-slate-300 rounded-md shadow-sm text-sm" value="${task.dueTime}"><div class="flex items-center gap-2 mt-2 justify-end"><button id="cancel-due-time-btn" class="px-2 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md">Cancel</button><button id="save-due-time-btn" class="px-2 py-1 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-md">Save</button></div></div>`;
        } else {
            wrapper.innerHTML = `<p id="due-time-text" class="text-md font-semibold cursor-pointer">${task.dueTime || 'Not set'}</p>`;
        }
    };

    const renderTagsSection = (task) => {
        const wrapper = document.getElementById('tags-section-wrapper');
        if (!wrapper) return;
        if (isEditingTags) {
            const tagsAsString = task.tags.map(t => `#${t}`).join(' ');
            wrapper.innerHTML = `<div><h4 class="text-md font-medium text-slate-700 mb-2">Edit Tags</h4><input type="text" id="tags-input" class="w-full p-2 bg-white border border-slate-300 rounded-lg shadow-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition" value="${tagsAsString}" placeholder="e.g. #API #Frontend"><div class="flex items-center justify-end gap-2 mt-2"><button id="cancel-tags-btn" class="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors">Cancel</button><button id="save-tags-btn" class="px-4 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors">Save Tags</button></div></div>`;
            document.getElementById('tags-input')?.focus();
        } else {
            wrapper.innerHTML = `<div><h4 id="tags-heading" class="text-md font-medium text-slate-700 mb-2 cursor-pointer hover:text-sky-600">Tags</h4><div class="flex flex-wrap gap-2">${task.tags && task.tags.length > 0 ? task.tags.map(tag => `<span class="bg-slate-200 text-slate-700 text-xs font-medium px-2.5 py-1 rounded-full ${getTagColor(tag)}">${tag}</span>`).join('') : '<p class="text-sm text-slate-500">No tags. Click heading to add.</p>'}</div></div>`;
        }
    };

    const renderNotesSection = (task) => {
        const wrapper = document.getElementById('notes-section-wrapper');
        if (!wrapper) return;
        if (isEditingNotes) {
            const notesSeparator = '\n\n----------------------------------------\n\n';
            const notesAsString = task.notes.map(note => `Date: ${note.date}\n${note.text}`).join(notesSeparator);
            wrapper.innerHTML = `<div><h4 class="text-md font-medium text-slate-700 mb-2">Edit All Notes</h4><textarea id="notes-input-bulk" rows="10" class="w-full p-3 bg-white border border-slate-300 rounded-lg shadow-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition" placeholder="Enter notes here...">${notesAsString}</textarea><div class="flex items-center justify-end gap-2 mt-2"><button id="cancel-notes-btn-bulk" class="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors">Cancel</button><button id="draft-summary-btn" class="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-violet-600 hover:bg-violet-700 rounded-lg transition-colors">✨ Draft Summary</button><button id="save-notes-btn-bulk" class="px-4 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors">Save All Notes</button></div></div>`;
            document.getElementById('notes-input-bulk')?.focus();
        } else {
            const renderNote = (note) => {
                if (note.id === editingNoteId) {
                    return `<div class="bg-white p-3 rounded-lg border-2 border-sky-500 shadow-md"><textarea id="note-input-${note.id}" class="w-full p-2 text-sm text-slate-800 border border-slate-300 rounded-md focus:ring-1 focus:ring-sky-500" rows="4">${note.text}</textarea><div class="flex items-center justify-end gap-2 mt-2"><button data-cancel-note-id="${note.id}" class="px-3 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md">Cancel</button><button data-save-note-id="${note.id}" class="px-3 py-1 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-md">Save</button></div></div>`;
                } else {
                    return `<div data-note-id="${note.id}" class="relative bg-white p-3 rounded-lg border border-slate-200 text-pretty cursor-pointer hover:border-sky-400"><button data-delete-note-id="${note.id}" class="absolute top-1.5 right-1.5 h-5 w-5 text-slate-400 hover:text-red-600 rounded-full flex items-center justify-center transition-colors z-10"><svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg></button><p class="text-sm text-slate-800 whitespace-pre-wrap pr-4">${note.text}</p><p class="text-xs text-slate-500 mt-2 text-right">${note.date}</p></div>`;
                }
            };
            wrapper.innerHTML = `<div><h4 id="notes-heading" class="text-md font-medium text-slate-700 mb-2 cursor-pointer hover:text-sky-600">Notes</h4><div id="notes-list" class="space-y-3 mb-4 max-h-96 overflow-y-auto pr-2">${task.notes && task.notes.length > 0 ? task.notes.map(renderNote).join('') : ''}</div>${(!task.notes || task.notes.length === 0) ? '<p class="text-sm text-slate-500 mb-4">No notes yet. Click heading to bulk edit or add one below.</p>' : ''}<div><textarea id="new-note-input" rows="3" class="w-full p-3 bg-white border border-slate-300 rounded-lg shadow-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition" placeholder="Add a new note..."></textarea><div class="flex justify-end mt-2"><button id="add-note-btn" class="px-4 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors">Add Note</button></div></div></div>`;
        }
    };

    // --- EVENT LISTENERS ---

    taskListEl.addEventListener('click', async (e) => {
        const groupHeader = e.target.closest('[data-group-type]');
        if (groupHeader) {
            const groupType = groupHeader.dataset.groupType;
            if (expandedGroups.has(groupType)) expandedGroups.delete(groupType);
            else expandedGroups.add(groupType);
            renderTaskList();
            return;
        }

        const taskItem = e.target.closest('.task-item');
        if (!taskItem) return;

        const taskId = parseInt(taskItem.dataset.id);
        const task = tasks.find(t => t.id === taskId);
        if (!task) return;

        if (e.target.matches('input[type="checkbox"]')) {
            const isChecked = e.target.checked;
            const updatedData = { completed: isChecked, status: isChecked ? 'Done' : 'Open' };
            const result = await apiCall({ action: 'updateTask', id: taskId, data: updatedData });
            if (result) {
                task.completed = isChecked;
                task.status = updatedData.status;
                if (selectedTaskId === taskId) renderTaskDetails(taskId);
                renderTaskList();
            }
        } else {
            if (selectedTaskId !== taskId) {
                selectedTaskId = taskId;
                isEditingTags = false; editingNoteId = null; isEditingNotes = false; isEditingDueDate = false; isEditingDueTime = false;
                renderTaskList();
                renderTaskDetails(taskId);
            }
        }
    });

    taskDetailsContainerEl.addEventListener('click', async (e) => {
        if (!selectedTaskId) return;
        const task = tasks.find(t => t.id === selectedTaskId);
        if (!task) return;

        const handleUpdate = async (data) => {
            const result = await apiCall({ action: 'updateTask', id: selectedTaskId, data });
            if (result) {
                Object.assign(task, data);
                renderTaskDetails(selectedTaskId);
                renderTaskList(); // In case name/status changes
            }
        };

        // --- GEMINI API BUTTONS ---
        const suggestBtn = e.target.closest('#suggest-subtasks-btn');
        if (suggestBtn) {
            const notesText = task.notes.map(n => n.text).join('\n');
            const prompt = `Based on the following task, suggest a list of actionable sub-tasks. Task Name: "${task.name}". Summary: "${task.summary}". Current Notes: "${notesText}". Format the response as a simple list, with each sub-task on a new line starting with a hyphen.`;
            const result = await callGeminiAPI(prompt, suggestBtn);
            if (result) {
                const subtasks = result.split('\n').filter(line => line.trim().startsWith('-'));
                const today = new Date().toISOString().split('T')[0];
                for (const subtaskText of subtasks) {
                    const newNote = { date: today, text: `Suggested Sub-task: ${subtaskText.substring(1).trim()}` };
                    const createdNote = await apiCall({ action: 'createNote', id: selectedTaskId, data: newNote });
                    if (createdNote) task.notes.push(createdNote);
                }
                renderNotesSection(task);
            }
            return;
        }

        const summaryBtn = e.target.closest('#draft-summary-btn');
        if (summaryBtn) {
            const notesInput = document.getElementById('notes-input-bulk');
            if (notesInput && notesInput.value.trim()) {
                const prompt = `Summarize the following project notes into a single, concise paragraph:\n\n---\n\n${notesInput.value}`;
                const result = await callGeminiAPI(prompt, summaryBtn);
                if (result) {
                    const newNote = { date: new Date().toISOString().split('T')[0], text: `AI Summary: ${result}` };
                    const createdNote = await apiCall({ action: 'createNote', id: selectedTaskId, data: newNote });
                    if (createdNote) {
                        task.notes.unshift(createdNote);
                        isEditingNotes = false;
                        renderNotesSection(task);
                    }
                }
            }
            return;
        }

        // --- INLINE EDITING ---
        if (e.target.closest('#status-badge')) {
            const statusOrder = ['Open', 'On Hold', 'Done', 'Canceled'];
            const currentStatusIndex = statusOrder.indexOf(task.status);
            const newStatus = statusOrder[(currentStatusIndex + 1) % statusOrder.length];
            handleUpdate({ status: newStatus, completed: newStatus === 'Done' });
        } else if (e.target.closest('#priority-badge')) {
            const priorityOrder = ['Low', 'Medium', 'High'];
            const currentPriorityIndex = priorityOrder.indexOf(task.priority);
            handleUpdate({ priority: priorityOrder[(currentPriorityIndex + 1) % priorityOrder.length] });
        } else if (e.target.closest('#due-date-text')) {
            isEditingDueDate = true; renderDueDate(task);
        } else if (e.target.closest('#save-due-date-btn')) {
            const input = document.getElementById('due-date-input');
            isEditingDueDate = false;
            handleUpdate({ dueDate: input.value });
        } else if (e.target.closest('#cancel-due-date-btn')) {
            isEditingDueDate = false; renderDueDate(task);
        } else if (e.target.closest('#due-time-text')) {
            isEditingDueTime = true; renderDueTime(task);
        } else if (e.target.closest('#save-due-time-btn')) {
            const input = document.getElementById('due-time-input');
            isEditingDueTime = false;
            handleUpdate({ dueTime: input.value });
        } else if (e.target.closest('#cancel-due-time-btn')) {
            isEditingDueTime = false; renderDueTime(task);
        } else if (e.target.closest('#tags-heading')) {
            isEditingTags = true; renderTagsSection(task);
        } else if (e.target.closest('#cancel-tags-btn')) {
            isEditingTags = false; renderTagsSection(task);
        } else if (e.target.closest('#save-tags-btn')) {
            const input = document.getElementById('tags-input');
            const newTags = input.value.split(' ').map(t => t.trim().replace(/^#/, '')).filter(t => t);
            const uniqueTags = [...new Set(newTags)].sort();
            const result = await apiCall({ action: 'updateTaskTags', id: selectedTaskId, data: uniqueTags });
            if (result) {
                task.tags = uniqueTags;
                isEditingTags = false;
                renderTagsSection(task);
            }
        } else if (e.target.closest('[data-delete-note-id]')) {
            e.stopPropagation();
            const noteIdToDelete = parseInt(e.target.closest('[data-delete-note-id]').dataset.deleteNoteId);
            if (confirm('Are you sure you want to delete this note?')) {
                const result = await apiCall({ action: 'deleteNote', id: selectedTaskId, noteId: noteIdToDelete });
                if (result) {
                    task.notes = task.notes.filter(n => n.id !== noteIdToDelete);
                    if (editingNoteId === noteIdToDelete) editingNoteId = null;
                    renderNotesSection(task);
                }
            }
        } else if (e.target.closest('#notes-heading')) {
            isEditingNotes = true; editingNoteId = null; renderNotesSection(task);
        } else if (e.target.closest('[data-note-id]')) {
            editingNoteId = parseInt(e.target.closest('[data-note-id]').dataset.noteId);
            isEditingNotes = false; renderNotesSection(task);
        } else if (e.target.closest('#add-note-btn')) {
            const newNoteInput = document.getElementById('new-note-input');
            if (newNoteInput.value.trim()) {
                const newNote = { date: new Date().toISOString().split('T')[0], text: newNoteInput.value.trim() };
                const createdNote = await apiCall({ action: 'createNote', id: selectedTaskId, data: newNote });
                if (createdNote) {
                    task.notes.push(createdNote);
                    renderNotesSection(task);
                    newNoteInput.value = '';
                }
            }
        } else if (e.target.closest('[data-save-note-id]')) {
            const noteIdToSave = parseInt(e.target.closest('[data-save-note-id]').dataset.saveNoteId);
            const input = document.getElementById(`note-input-${noteIdToSave}`);
            const updatedData = { text: input.value.trim() };
            const result = await apiCall({ action: 'updateNote', id: selectedTaskId, noteId: noteIdToSave, data: updatedData });
            if (result) {
                const noteToUpdate = task.notes.find(n => n.id === noteIdToSave);
                if (noteToUpdate) noteToUpdate.text = updatedData.text;
                editingNoteId = null;
                renderNotesSection(task);
            }
        } else if (e.target.closest('[data-cancel-note-id]')) {
            editingNoteId = null; renderNotesSection(task);
        } else if (e.target.closest('#save-notes-btn-bulk')) {
            const input = document.getElementById('notes-input-bulk');
            const notesSeparator = '----------------------------------------';
            const newNotes = input.value.split(notesSeparator).map((block, i) => {
                const trimmed = block.trim();
                if (!trimmed) return null;
                const lines = trimmed.split('\n');
                const dateLine = lines.find(l => l.toLowerCase().startsWith('date:'));
                const existingNote = task.notes.find(n => n.text === lines.filter(l => !l.toLowerCase().startsWith('date:')).join('\n').trim());

                return {
                    id: existingNote ? existingNote.id : Date.now() + Math.random(), // Keep old ID or use temp
                    date: dateLine ? dateLine.substring(5).trim() : (existingNote ? existingNote.date : new Date().toISOString().split('T')[0]),
                    text: lines.filter(l => !l.toLowerCase().startsWith('date:')).join('\n').trim()
                };
            }).filter(Boolean);

            const result = await apiCall({ action: 'updateTaskNotes', id: selectedTaskId, data: newNotes });
            if (result) {
                task.notes = newNotes; // Update local state directly
                isEditingNotes = false;
                renderNotesSection(task);
            }
        } else if (e.target.closest('#cancel-notes-btn-bulk')) {
            isEditingNotes = false; renderNotesSection(task);
        }
    });

    // --- INITIALIZATION ---
    fetchAllTasks();
});
