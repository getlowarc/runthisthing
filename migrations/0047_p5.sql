-- run this before the update, or new .p5 programs lose their type too. p5.js programs have a .p5 file now. The ones from before are webpages that load it, so that's what they are again
UPDATE blobs SET type = NULL WHERE type = 'p5';
