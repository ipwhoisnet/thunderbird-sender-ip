'use strict';

const auto = document.getElementById('autoCheck');
const key = document.getElementById('apiKey');
const saved = document.getElementById('saved');

messenger.storage.local.get({ autoCheck: false, apiKey: '' }).then((o) => {
  auto.checked = !!o.autoCheck;
  key.value = o.apiKey || '';
});

document.getElementById('save').addEventListener('click', async () => {
  await messenger.storage.local.set({ autoCheck: auto.checked, apiKey: key.value.trim() });
  saved.textContent = 'Saved';
  setTimeout(() => { saved.textContent = ''; }, 2000);
});
