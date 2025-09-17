document.addEventListener('DOMContentLoaded', () => {
    // Check which page we are on and initialize accordingly
    if (document.getElementById('export-btn')) {
        initializeStatePage();
    }

    if (document.getElementById('compare-btn')) {
        initializeComparePage();
    }
});

function initializeStatePage() {
    const exportBtn = document.getElementById('export-btn');
    const exportArea = document.getElementById('export-area');
    const importBtn = document.getElementById('import-btn');
    const importArea = document.getElementById('import-area');

    exportBtn.addEventListener('click', async () => {
        exportBtn.disabled = true;
        exportBtn.textContent = 'Exporting...';
        try {
            const response = await fetch('api.php?action=exportState');
            if (!response.ok) throw new Error(`Server responded with status: ${response.status}`);
            const data = await response.json();
            exportArea.value = JSON.stringify(data, null, 2);
            alert('State exported successfully!');
        } catch (error) {
            console.error('Export Error:', error);
            alert(`An error occurred during export: ${error.message}`);
        } finally {
            exportBtn.disabled = false;
            exportBtn.textContent = 'Export Current State';
        }
    });

    importBtn.addEventListener('click', async () => {
        const jsonString = importArea.value.trim();
        if (!jsonString) {
            alert('Import text area is empty.');
            return;
        }
        let dataToImport;
        try {
            dataToImport = JSON.parse(jsonString);
        } catch (error) {
            alert('Invalid JSON provided. Please check the format and try again.');
            return;
        }
        if (!confirm('Are you absolutely sure? This will overwrite all current data and cannot be undone.')) return;

        importBtn.disabled = true;
        importBtn.textContent = 'Importing...';
        try {
            const response = await fetch('api.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'importState', data: dataToImport })
            });
            if (!response.ok) {
                const errorResult = await response.json();
                throw new Error(errorResult.error || 'API request failed during import.');
            }
            await response.json();
            alert('State imported successfully! The application data has been overwritten.');
            importArea.value = '';
        } catch (error) {
            console.error('Import Error:', error);
            alert(`An error occurred during import: ${error.message}`);
        } finally {
            importBtn.disabled = false;
            importBtn.textContent = 'Import This State';
        }
    });
}

function initializeComparePage() {
    const compareBtn = document.getElementById('compare-btn');
    const stateAArea = document.getElementById('state-a-area');
    const stateBArea = document.getElementById('state-b-area');
    const resultsSection = document.getElementById('results-section');
    const resultsContainer = document.getElementById('results-container');

    compareBtn.addEventListener('click', () => {
        let stateA, stateB;
        try {
            stateA = JSON.parse(stateAArea.value);
            stateB = JSON.parse(stateBArea.value);
        } catch (e) {
            alert('Invalid JSON in one or both text areas. Please check your input.');
            return;
        }

        const diffs = compareStates(stateA, stateB);
        renderDiffs(diffs);
        resultsSection.classList.remove('hidden');
    });

    const compareObjects = (objA, objB, keysToIgnore = ['notes', 'tags']) => {
        const changes = [];
        const allKeys = new Set([...Object.keys(objA), ...Object.keys(objB)]);
        for (const key of allKeys) {
            if (keysToIgnore.includes(key)) continue;
            const valueA = JSON.stringify(objA[key]);
            const valueB = JSON.stringify(objB[key]);
            if (valueA !== valueB) {
                changes.push(`- **${key}:** changed from \`${objA[key] || 'unset'}\` to \`${objB[key] || 'unset'}\``);
            }
        }
        // Special handling for tags
        const tagsA = objA.tags || [];
        const tagsB = objB.tags || [];
        if (JSON.stringify(tagsA.sort()) !== JSON.stringify(tagsB.sort())) {
             changes.push(`- **tags:** changed from \`[${tagsA.join(', ')}]\` to \`[${tagsB.join(', ')}]\``);
        }
        return changes;
    };

    const compareStates = (tasksA, tasksB) => {
        const diffs = { added: [], deleted: [], modified: [] };
        const mapA = new Map(tasksA.map(t => [t.id, t]));
        const mapB = new Map(tasksB.map(t => [t.id, t]));

        for (const [id, taskA] of mapA) {
            if (!mapB.has(id)) {
                diffs.deleted.push(taskA);
            } else {
                const taskB = mapB.get(id);
                const taskChanges = compareObjects(taskA, taskB);

                // Compare notes
                const notesA = new Map((taskA.notes || []).map(n => [n.id, n]));
                const notesB = new Map((taskB.notes || []).map(n => [n.id, n]));
                const noteChanges = { added: [], deleted: [], modified: [] };

                for (const [noteId, noteA] of notesA) {
                    if (!notesB.has(noteId)) {
                        noteChanges.deleted.push(noteA);
                    } else {
                        const noteB = notesB.get(noteId);
                        const noteDiff = compareObjects(noteA, noteB, []);
                        if (noteDiff.length > 0) {
                            noteChanges.modified.push({ name: `Note ${noteId}`, changes: noteDiff });
                        }
                    }
                }
                for (const [noteId, noteB] of notesB) {
                    if (!notesA.has(noteId)) {
                        noteChanges.added.push(noteB);
                    }
                }

                if (taskChanges.length > 0 || noteChanges.added.length > 0 || noteChanges.deleted.length > 0 || noteChanges.modified.length > 0) {
                    diffs.modified.push({ name: taskA.name, changes: taskChanges, noteChanges });
                }
            }
        }

        for (const [id, taskB] of mapB) {
            if (!mapA.has(id)) {
                diffs.added.push(taskB);
            }
        }
        return diffs;
    };

    const renderDiffs = (diffs) => {
        let html = '';
        if (diffs.added.length === 0 && diffs.deleted.length === 0 && diffs.modified.length === 0) {
            html = '<p class="text-lg text-emerald-700">✅ No differences found between State A and State B.</p>';
        }

        if (diffs.added.length > 0) {
            html += '<h3 class="text-xl font-bold text-emerald-800 mb-2">Added Tasks</h3>';
            html += `<ul class="list-disc pl-5 space-y-1 mb-4">${diffs.added.map(t => `<li class="diff-added p-2 rounded-md"><strong>${t.name}</strong> (ID: ${t.id})</li>`).join('')}</ul>`;
        }
        if (diffs.deleted.length > 0) {
            html += '<h3 class="text-xl font-bold text-red-800 mb-2">Deleted Tasks</h3>';
            html += `<ul class="list-disc pl-5 space-y-1 mb-4">${diffs.deleted.map(t => `<li class="diff-deleted p-2 rounded-md"><strong>${t.name}</strong> (ID: ${t.id})</li>`).join('')}</ul>`;
        }
        if (diffs.modified.length > 0) {
            html += '<h3 class="text-xl font-bold text-amber-800 mb-2">Modified Tasks</h3>';
            diffs.modified.forEach(mod => {
                html += `<div class="diff-modified p-3 rounded-md mb-3"><strong class="text-lg">${mod.name}</strong><ul class="list-disc pl-6 mt-1 text-sm space-y-1">`;
                mod.changes.forEach(ch => html += `<li>${ch.replace(/\`(.+?)\`/g, '<code class="bg-amber-200 text-amber-900 px-1 py-0.5 rounded text-xs">$1</code>')}</li>`);

                // Render note changes
                if (mod.noteChanges.added.length > 0) {
                    html += `<li>Notes Added: ${mod.noteChanges.added.map(n => `(ID: ${n.id})`).join(', ')}</li>`;
                }
                if (mod.noteChanges.deleted.length > 0) {
                    html += `<li>Notes Deleted: ${mod.noteChanges.deleted.map(n => `(ID: ${n.id})`).join(', ')}</li>`;
                }
                if (mod.noteChanges.modified.length > 0) {
                    mod.noteChanges.modified.forEach(nMod => {
                         html += `<li>Note ${nMod.name} changed: <ul class="list-circle pl-5">${nMod.changes.map(c => `<li>${c.replace(/\`(.+?)\`/g, '<code class="bg-amber-200 text-amber-900 px-1 py-0.5 rounded text-xs">$1</code>')}</li>`).join('')}</ul></li>`;
                    });
                }
                html += '</ul></div>';
            });
        }
        resultsContainer.innerHTML = html;
    };
}
