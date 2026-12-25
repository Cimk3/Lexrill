import { copyFileSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
copyFileSync('LICENSE', 'public/LICENSE.txt')
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'))
const blocks = new Set()
for (const [folder, pkg] of Object.entries(lock.packages)) {
  if (!folder || pkg.dev) continue
  const file = readdirSync(folder).find((n) => /^licen[sc]e(\.|$)/i.test(n))
  if (!file) throw Error('Missing license: ' + folder)
  blocks.add(
    folder.split('node_modules/').pop() +
      ' ' +
      pkg.version +
      ' · ' +
      pkg.license +
      '\n\n' +
      readFileSync(folder + '/' + file, 'utf8').trim(),
  )
}
writeFileSync(
  'public/notices.txt',
  'Lexrill · Third-party notices\n\n' +
  'Source Serif 4 · https://github.com/adobe-fonts/source-serif/blob/release/LICENSE.md\n' +
  'Copyright 2014 - 2023 Adobe (http://www.adobe.com/), with Reserved Font Name ‘Source’. All Rights Reserved. Source is a trademark of Adobe in the United States and/or other countries.\n\n' +
    readFileSync('public/sounds/CREDITS.txt', 'utf8').trim().replaceAll('\r\n', '\n') +
    '\n' +
    '\n' +
    [...blocks].join('\n\n--------------------------------\n\n') +
    '\n',
)
