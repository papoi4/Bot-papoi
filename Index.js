const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys')
const { Boom } = require('@hapi/boom')
const fs = require('fs')

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('auth')
  const sock = makeWASocket({ auth: state, printQRInTerminal: true })
  sock.ev.on('creds.update', saveCreds)
  sock.ev.on('messages.upsert', async ({ messages }) => {
    const m = messages[0]
    if (!m.message || m.key.fromMe) return
    const text = (m.message.conversation || m.message.extendedTextMessage?.text || '').toLowerCase()
    const from = m.key.remoteJid
    const isGroup = from.endsWith('@g.us')
    const sender = m.key.participant || m.key.remoteJid

    // 1. REGLAS
    if (text === '!reglas') {
      await sock.sendMessage(from, { audio: fs.readFileSync('./reglas.ogg'), mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: m })
      return
    }
    // 2. BUENOS DIAS
    if (text === '!buenosdias' || text === '!buenos días') {
      await sock.sendMessage(from, { audio: fs.readFileSync('./buenosdias.ogg'), mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: m })
      return
    }
    // 3. REGAÑO - si no es admin y pone un comando
    if (isGroup && text.startsWith('!')) {
      const metadata = await sock.groupMetadata(from)
      const participant = metadata.participants.find(p => p.id === sender)
      const isAdmin = participant?.admin === 'admin' || participant?.admin === 'superadmin'
      if (!isAdmin) {
        await sock.sendMessage(from, { audio: fs.readFileSync('./regano.ogg'), mimetype: 'audio/ogg; codecs=opus', ptt: true, mentions: [sender] }, { quoted: m })
        return
      }
    }
    if (text === '!hola') {
      await sock.sendMessage(from, { text: 'Hola, soy el bot de Papoi 💖' })
    }
  })
  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect } = update
    if (connection === 'close') {
      const shouldReconnect = (lastDisconnect?.error instanceof Boom)?.output?.statusCode !== DisconnectReason.loggedOut
      if (shouldReconnect) start()
    }
  })
}
start()
