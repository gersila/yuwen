(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.NoteCore = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  const DEFAULT_STORAGE_KEY = "simple-notes-app";

  function nowIso() {
    return new Date().toISOString();
  }

  function createId() {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return "note-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }

  function normalizeTitle(title) {
    const cleanTitle = String(title || "").trim();
    return cleanTitle || "未命名笔记";
  }

  function createNote(title, content) {
    const timestamp = nowIso();
    return {
      id: createId(),
      title: normalizeTitle(title),
      content: String(content || ""),
      createdAt: timestamp,
      updatedAt: timestamp
    };
  }

  function readNotes(storage, key) {
    try {
      const raw = storage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_error) {
      return [];
    }
  }

  function writeNotes(storage, key, notes) {
    storage.setItem(key, JSON.stringify(notes));
  }

  function sortNotes(notes) {
    return notes.slice().sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  }

  function createStore(storage, key) {
    const storeKey = key || DEFAULT_STORAGE_KEY;
    let notes = sortNotes(readNotes(storage, storeKey));

    function persist() {
      notes = sortNotes(notes);
      writeNotes(storage, storeKey, notes);
    }

    return {
      getNotes() {
        return notes.slice();
      },
      getNote(id) {
        return notes.find((note) => note.id === id) || null;
      },
      addNote(title, content) {
        const note = createNote(title, content);
        notes.unshift(note);
        persist();
        return Object.assign({}, note);
      },
      updateNote(id, changes) {
        const index = notes.findIndex((note) => note.id === id);
        if (index === -1) {
          return null;
        }
        const updated = Object.assign({}, notes[index], {
          title: changes.title !== undefined ? normalizeTitle(changes.title) : notes[index].title,
          content: changes.content !== undefined ? String(changes.content) : notes[index].content,
          updatedAt: nowIso()
        });
        notes[index] = updated;
        persist();
        return Object.assign({}, updated);
      },
      deleteNote(id) {
        const before = notes.length;
        notes = notes.filter((note) => note.id !== id);
        persist();
        return notes.length !== before;
      },
      searchNotes(query) {
        const text = String(query || "").trim().toLowerCase();
        if (!text) {
          return this.getNotes();
        }
        return notes.filter((note) => {
          return note.title.toLowerCase().includes(text) || note.content.toLowerCase().includes(text);
        });
      }
    };
  }

  function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return "";
    }
    return new Intl.DateTimeFormat("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    }).format(date);
  }

  function initApp(documentRef, storage) {
    const documentObject = documentRef || document;
    const storageObject = storage || window.localStorage;
    const store = createStore(storageObject, DEFAULT_STORAGE_KEY);

    if (store.getNotes().length === 0) {
      store.addNote("欢迎使用笔记", "在右侧编辑标题和正文。内容会自动保存到浏览器本地。");
    }

    let selectedId = store.getNotes()[0] ? store.getNotes()[0].id : null;
    let searchQuery = "";

    const listEl = documentObject.querySelector("[data-note-list]");
    const countEl = documentObject.querySelector("[data-note-count]");
    const searchEl = documentObject.querySelector("[data-search]");
    const newBtn = documentObject.querySelector("[data-new-note]");
    const deleteBtn = documentObject.querySelector("[data-delete-note]");
    const titleEl = documentObject.querySelector("[data-title]");
    const contentEl = documentObject.querySelector("[data-content]");
    const statusEl = documentObject.querySelector("[data-save-status]");
    const emptyEl = documentObject.querySelector("[data-empty-state]");
    const editorEl = documentObject.querySelector("[data-editor]");

    function currentNote() {
      return store.getNote(selectedId);
    }

    function setStatus(text) {
      statusEl.textContent = text;
    }

    function renderList() {
      const notes = store.searchNotes(searchQuery);
      listEl.innerHTML = "";
      countEl.textContent = notes.length + " 条笔记";

      notes.forEach((note) => {
        const button = documentObject.createElement("button");
        button.type = "button";
        button.className = "note-item" + (note.id === selectedId ? " is-active" : "");
        button.dataset.noteId = note.id;

        const title = documentObject.createElement("span");
        title.className = "note-item-title";
        title.textContent = note.title;

        const preview = documentObject.createElement("span");
        preview.className = "note-item-preview";
        preview.textContent = note.content.trim() || "暂无内容";

        const time = documentObject.createElement("span");
        time.className = "note-item-time";
        time.textContent = formatDate(note.updatedAt);

        button.append(title, preview, time);
        listEl.appendChild(button);
      });
    }

    function renderEditor() {
      const note = currentNote();
      const hasNote = Boolean(note);
      editorEl.hidden = !hasNote;
      emptyEl.hidden = hasNote;
      deleteBtn.disabled = !hasNote;

      if (!note) {
        titleEl.value = "";
        contentEl.value = "";
        setStatus("没有选中的笔记");
        return;
      }

      titleEl.value = note.title;
      contentEl.value = note.content;
      setStatus("已保存 " + formatDate(note.updatedAt));
    }

    function render() {
      renderList();
      renderEditor();
    }

    function saveCurrent() {
      const note = currentNote();
      if (!note) {
        return;
      }
      const updated = store.updateNote(note.id, {
        title: titleEl.value,
        content: contentEl.value
      });
      selectedId = updated.id;
      renderList();
      setStatus("已保存 " + formatDate(updated.updatedAt));
    }

    newBtn.addEventListener("click", () => {
      const note = store.addNote("新笔记", "");
      selectedId = note.id;
      searchQuery = "";
      searchEl.value = "";
      render();
      titleEl.focus();
      titleEl.select();
    });

    deleteBtn.addEventListener("click", () => {
      const note = currentNote();
      if (!note || !window.confirm("删除这条笔记？")) {
        return;
      }
      store.deleteNote(note.id);
      selectedId = store.getNotes()[0] ? store.getNotes()[0].id : null;
      render();
    });

    listEl.addEventListener("click", (event) => {
      const item = event.target.closest("[data-note-id]");
      if (!item) {
        return;
      }
      selectedId = item.dataset.noteId;
      render();
    });

    searchEl.addEventListener("input", () => {
      searchQuery = searchEl.value;
      const visibleNotes = store.searchNotes(searchQuery);
      if (visibleNotes.length && !visibleNotes.some((note) => note.id === selectedId)) {
        selectedId = visibleNotes[0].id;
      }
      render();
    });

    titleEl.addEventListener("input", saveCurrent);
    contentEl.addEventListener("input", saveCurrent);

    render();
  }

  return {
    createNote,
    createStore,
    initApp
  };
});
