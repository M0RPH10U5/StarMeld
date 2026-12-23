const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs/promises');
const executable = process.argv[2] || path.join(__dirname, '..', 'dist', 'win-unpacked', 'StarMeld.exe');
const child = spawn(executable, ['--remote-debugging-port=0'], { windowsHide: true });
const timeout = setTimeout(() => finish(1, 'Packaged smoke test timed out'), 45000);
let finished = false;
let passed = false;
let output = '';
const started = Date.now();

function finish(code, message) {
    if (finished) return;
    finished = true;
    clearTimeout(timeout);
    console.log(message);
    child.kill();
    process.exitCode = code;
}

child.on('error', error => finish(1, error.message));
child.on('exit', code => {
    if (!finished) finish(passed && code === 0 ? 0 : 1,
        passed && code === 0 ? 'Packaged smoke test passed' : 'Application exited: ' + code);
});
child.stderr.on('data', async chunk => {
    output += chunk.toString();
    const match = output.match(/DevTools listening on ws:\/\/(127\.0\.0\.1:\d+)/);
    if (match) inspectPort(match[1]);
});

// The Windows portable launcher may not forward the Electron stderr stream.
const portFile = path.join(path.dirname(path.resolve(executable)), 'StarMeld-Data', 'DevToolsActivePort');
const poll = setInterval(async () => {
    if (child.testing) return clearInterval(poll);
    try {
        const stat = await fs.stat(portFile);
        if (stat.mtimeMs < started - 2000) return;
        const port = Number((await fs.readFile(portFile, 'utf8')).split(/\r?\n/)[0]);
        if (port > 0) inspectPort('127.0.0.1:' + port);
    } catch { /* The portable app has not started yet. */ }
}, 250);

async function inspectPort(address) {
    if (child.testing) return;
    child.testing = true;
    clearInterval(poll);
    try {
        let page;
        for (let i = 0; i < 40 && !page; i++) {
            const targets = await fetch('http://' + address + '/json/list').then(r => r.json());
            page = targets.find(target => target.type === 'page' && target.url.startsWith('starmeld://app/'));
            if (!page) await new Promise(resolve => setTimeout(resolve, 250));
        }
        if (!page) throw new Error('No desktop page found');
        const socket = new WebSocket(page.webSocketDebuggerUrl);
        const checkPage = () => socket.send(JSON.stringify({
            id: 2,
            method: 'Runtime.evaluate',
            params: { expression: "location.href.startsWith('starmeld://app/') && document.readyState === 'complete'", returnByValue: true }
        }));
        const testPage = () => socket.send(JSON.stringify({
            id: 1,
            method: 'Runtime.evaluate',
            params: {
                expression: `(async () => {
                    if (document.readyState === 'loading') {
                        await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
                    }
                    const data = await fetch('starmeld://app/data/categories.json').then(r => r.json());
                    const { parseIni } = await import('starmeld://app/js/ini-parser.js');
                    return { groups: data.groups.length, keys: parseIni('a=b').size,
                        tabs: document.querySelectorAll('.tab-btn').length };
                })()`,
                awaitPromise: true,
                returnByValue: true
            }
        }));
        socket.onopen = checkPage;
        socket.onmessage = event => {
            const message = JSON.parse(event.data);
            if (message.id === 2) {
                if (message.result?.result?.value === true) testPage();
                else setTimeout(checkPage, 250);
                return;
            }
            if (message.id !== 1) return;
            const result = message.result?.result?.value;
            if (result?.groups && result.keys === 1 && result.tabs === 5) {
                passed = true;
                socket.send(JSON.stringify({ id: 3, method: 'Runtime.evaluate', params: { expression: 'window.close()' } }));
            } else {
                socket.close();
                finish(1, 'Packaged renderer failed: ' + JSON.stringify(message));
            }
        };
        socket.onerror = event => {
            if (!passed) finish(1, 'Debugger connection failed: ' + (event.message || String(event.error)));
        };
    } catch (error) {
        finish(1, error.message);
    }
}
