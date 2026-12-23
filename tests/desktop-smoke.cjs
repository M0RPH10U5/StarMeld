const { app } = require('electron');

// Exercise the real desktop protocol and renderer without showing a window.
app.on('browser-window-created', (_event, window) => {
    window.hide();
    window.webContents.once('did-finish-load', async () => {
        try {
            const result = await window.webContents.executeJavaScript(`(async () => {
                const categories = await fetch('data/categories.json').then(r => r.json());
                const db = await fetch('data/category_db.json');
                const { parseIni } = await import('./js/ini-parser.js');
                const { MergeEngine } = await import('./js/merge-engine.js');
                const engine = new MergeEngine({ classifyAll: keys => new Map([...keys].map(k => [k, 'all'])) });
                engine.setStock(parseIni('a=stock'));
                engine.addImport('pack', parseIni('a=changed'));
                return { groups: categories.groups.length, database: db.ok,
                    merged: engine.mergePriority(['pack']).merged.get('a'),
                    tabs: document.querySelectorAll('.tab-btn').length };
            })()`);
            if (!result.groups || !result.database || result.merged !== 'changed' || result.tabs !== 5) {
                throw new Error(JSON.stringify(result));
            }
            if (process.env.STARMELD_NETWORK_TEST === '1') {
                const remote = await window.webContents.executeJavaScript(`(async () => {
                    const { STOCK_SOURCE } = await import('./js/sources.js');
                    const response = await fetch(STOCK_SOURCE.url, { signal: AbortSignal.timeout(20000) });
                    const text = await response.text();
                    return { ok: response.ok, length: text.length, status: response.status };
                })()`);
                if (!remote.ok || remote.length < 1000) throw new Error('Stock fetch failed: ' + JSON.stringify(remote));
                console.log('Remote stock fetch passed', remote);
            }
            console.log('Desktop smoke test passed', result);
            app.exit(0);
        } catch (error) {
            console.error(error);
            app.exit(1);
        }
    });
    window.webContents.once('did-fail-load', (_event, code, description) => {
        console.error('Desktop load failed', code, description);
        app.exit(1);
    });
});
require('../desktop/main.cjs');
setTimeout(() => { console.error('Desktop smoke test timed out'); app.exit(1); }, 30000).unref();
