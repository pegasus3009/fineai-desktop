'use strict';
// Gói MSIX của bản gọn cho Microsoft Store: npm run dist:store (chỉ chạy trên Windows).
// Mã định danh lấy từ Partner Center > Product identity và điền vào store.json, đúng từng ký tự.
const { build } = require('./package.json'), id = require('./store.json');
const LEFT_OUT = new Set(['fullscreen.ps1', 'folder.cjs', 'docx.cjs', 'capture.cjs', 'capture-preload.js', 'capture.html', 'capture.css', 'capture.js']);
module.exports = {
  ...build,
  appId: 'vn.fineai.store',
  productName: 'FineAI',
  // Tên riêng để hồ sơ máy không lẫn với bản cài thường. Store yêu cầu số đầu của phiên bản khác 0.
  extraMetadata: { name: 'fineai-store', productName: 'FineAI', version: id.version, edition: 'store' },
  files: [...build.files.filter(f => !LEFT_OUT.has(f)), 'store.cjs', 'page-store.js'],
  asarUnpack: undefined,
  directories: { output: 'dist-store' },
  win: { target: 'appx', icon: 'assets/icon.png' },
  appx: {
    applicationId: 'FineAI', identityName: id.identityName, publisher: id.publisher, publisherDisplayName: id.publisherDisplayName, displayName: id.displayName,
    languages: ['vi-VN'], backgroundColor: '#0B0F1A', minVersion: '10.0.17763.0', maxVersionTested: '10.0.26100.0',
    artifactName: 'FineAI-Store-${version}-${arch}.msix',
  },
};
