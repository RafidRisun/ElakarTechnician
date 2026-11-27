// Exercise native save/cancel/error handling without writing into a device's files.
const assert = require('node:assert/strict');
const root = require('node:path').resolve(__dirname, '..');
const bytes = new Uint8Array([37, 80, 68, 70]);
const filename = 'Elakar-Invoice-100001-bn.pdf';
const doc = {language:'bn', filename, title:'ব্যাজের ইনভয়েস',
  rows:[{label:'Provider',value:'<নাম> & Co.'}], instructions:['রেফারেন্স 100001'], support:'সহায়তা 01671048227'};
const state = {html:'', removed:[], saved:[], cancel:false, fail:false};
class File {
  constructor(uri) { this.uri = uri; }
  async base64() { return 'AAAA'; }
  async bytes() { return bytes; }
  delete() { state.removed.push(this.uri); }
}
const directory = {
  list:() => [{name:filename}],
  createFile: (name, mime) => {
    assert.equal(mime,'application/pdf');
    return {write: async data => {
      if (state.fail) throw new Error('Storage full');
      state.saved.push([name, data]);
    }, delete: () => state.removed.push(name)};
  },
};
const load = require('./test-support/load-typescript.cjs')(root, {
  '@expo-google-fonts/noto-sans-bengali/400Regular': {NotoSansBengali_400Regular:1},
  'expo-asset': {Asset:{fromModule:()=>({downloadAsync:async()=>({localUri:'cached-font'})})}},
  'expo-print': {printToFileAsync:async ({html})=>{state.html=html; return {uri:'temporary-pdf'};}},
  'expo-file-system': {File, Directory:{pickDirectoryAsync:async()=>{
    if (state.cancel) throw new Error('File picking was cancelled by the user');
    return directory;
  }}},
});
const {downloadInvoice} = load('src/features/learning/download-invoice.ts');
(async()=>{
  assert.equal(await downloadInvoice(doc,()=>true),true);
  assert.match(state.html,/&lt;নাম&gt; &amp; Co\./);
  assert.match(state.html,/data:font\/ttf;base64,AAAA/);
  assert.ok(state.html.includes(doc.instructions[0]) && state.html.includes(doc.support));
  assert.deepEqual(state.saved,[['Elakar-Invoice-100001-bn (2).pdf',bytes]]);
  state.cancel = true;
  assert.equal(await downloadInvoice(doc,()=>true),false);
  state.cancel = false;
  state.fail = true;
  await assert.rejects(downloadInvoice(doc,()=>true),/Storage full/);
  assert.deepEqual(state.removed,['temporary-pdf','temporary-pdf','Elakar-Invoice-100001-bn (2).pdf','temporary-pdf']);
  assert.equal(await downloadInvoice(doc,()=>false),false);
  assert.equal(state.saved.length,1);
  console.log('PASS native invoice HTML escaping, font embedding, duplicate filenames, cancellation and cleanup');
})().catch(error=>{console.error(error);process.exitCode=1;});
