// Copies the web game into www/ so the phone and PC apps carry it inside them.
const fs = require('fs'), path = require('path');
const kok = path.join(__dirname, '..'), www = path.join(__dirname, 'www');
fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(www, { recursive: true });
fs.cpSync(path.join(kok, 'dort-cephe'), path.join(www, 'dort-cephe'), { recursive: true });
for (const f of ['three.min.js', 'THREE-LICENSE.txt']) fs.copyFileSync(path.join(kok, f), path.join(www, f));
// the connection library goes inside the app too, so the game does not depend on a download site
const SB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
const oyun = path.join(www, 'dort-cephe', 'index.html');
let html = fs.readFileSync(oyun, 'utf8');
if (!html.includes(SB)) throw new Error('supabase adresi değişmiş: hazirla.js ve package.json güncellenmeli');
fs.copyFileSync(require.resolve('@supabase/supabase-js/dist/umd/supabase.js'), path.join(www, 'dort-cephe', 'supabase.js'));
fs.writeFileSync(oyun, html.replace(SB, 'supabase.js'));
fs.writeFileSync(path.join(www, 'index.html'),
  '<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>Dört Cephe</title>' +
  '<meta http-equiv="refresh" content="0; url=dort-cephe/index.html"></head>' +
  '<body style="background:#0d1a26"></body></html>');
console.log('www hazır');
