const language = process.argv.includes('--uk') ? 'uk' : 'en';
const english = language === 'en';
const words = english ? require('./en.json') : require('./uk.json');
const stem = 'apexrest-jev-' + language + '-';
const root = require('node:path').resolve(__dirname, '..');
module.exports = { language, english, words, stem, root };
