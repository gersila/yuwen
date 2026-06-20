const assert = require("assert");
const NoteCore = require("./app.js");

function createMemoryStorage() {
  return {
    value: null,
    getItem() {
      return this.value;
    },
    setItem(_key, value) {
      this.value = value;
    },
    removeItem() {
      this.value = null;
    }
  };
}

function run(name, fn) {
  try {
    fn();
    console.log("PASS " + name);
  } catch (error) {
    console.error("FAIL " + name + ": " + error.message);
    process.exitCode = 1;
  }
}

run("创建笔记会生成标题、内容、时间和唯一 id", () => {
  const note = NoteCore.createNote("标题", "内容");
  assert.ok(note.id);
  assert.equal(note.title, "标题");
  assert.equal(note.content, "内容");
  assert.ok(note.updatedAt);
});

run("保存后可以从 localStorage 恢复笔记", () => {
  const storage = createMemoryStorage();
  const store = NoteCore.createStore(storage, "notes-test");
  const note = store.addNote("第一条", "正文");
  const restored = NoteCore.createStore(storage, "notes-test");
  assert.equal(restored.getNotes().length, 1);
  assert.equal(restored.getNotes()[0].id, note.id);
});

run("更新笔记会修改标题、内容和更新时间", () => {
  const store = NoteCore.createStore(createMemoryStorage(), "notes-test-update");
  const note = store.addNote("旧标题", "旧内容");
  const updated = store.updateNote(note.id, { title: "新标题", content: "新内容" });
  assert.equal(updated.title, "新标题");
  assert.equal(updated.content, "新内容");
  assert.ok(updated.updatedAt >= note.updatedAt);
});

run("搜索会按标题和内容过滤", () => {
  const store = NoteCore.createStore(createMemoryStorage(), "notes-test-search");
  store.addNote("会议记录", "讨论产品");
  store.addNote("购物清单", "牛奶和面包");
  const byTitle = store.searchNotes("会议");
  const byContent = store.searchNotes("面包");
  assert.equal(byTitle.length, 1);
  assert.equal(byTitle[0].title, "会议记录");
  assert.equal(byContent.length, 1);
  assert.equal(byContent[0].title, "购物清单");
});

run("删除笔记会从列表和存储中移除", () => {
  const storage = createMemoryStorage();
  const store = NoteCore.createStore(storage, "notes-test-delete");
  const note = store.addNote("要删除", "正文");
  store.deleteNote(note.id);
  const restored = NoteCore.createStore(storage, "notes-test-delete");
  assert.equal(store.getNotes().length, 0);
  assert.equal(restored.getNotes().length, 0);
});
