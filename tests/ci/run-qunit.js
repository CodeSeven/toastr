/*
 * Runs tests/toastr-tests.html in headless Chromium and exits non-zero on any failure.
 *
 *   JQUERY=jquery-1|jquery-3          which jQuery to test against (default jquery-3)
 *   TOASTR_SRC=toastr.js|build/toastr.min.js   which toastr file to test (default toastr.js)
 */
'use strict';

var fs = require('fs');
var http = require('http');
var path = require('path');
var chromium = require('playwright').chromium;

var root = path.resolve(__dirname, '..', '..');
var jqueryPackage = process.env.JQUERY || 'jquery-3';
var toastrSource = process.env.TOASTR_SRC || 'toastr.js';
var jqueryFile = require.resolve(jqueryPackage + '/dist/jquery.js');
var types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

var server = http.createServer(function (req, res) {
    var urlPath = decodeURIComponent(req.url.split('?')[0]);
    var file = path.join(root, urlPath);
    if (urlPath === '/toastr.js') {
        file = path.join(root, toastrSource);
    }
    if (file.indexOf(root) !== 0 || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404);
        res.end();
        return;
    }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
});

function run() {
    var browser;
    var failed = true;
    var port = server.address().port;

    return chromium.launch().then(function (b) {
        browser = b;
        return browser.newPage();
    }).then(function (page) {
        var pageErrors = [];
        page.on('pageerror', function (e) { pageErrors.push(e.message); });

        // The test page loads jQuery from a CDN; serve the pinned local copy instead.
        return page.route(/code\.jquery\.com/, function (route) {
            route.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(jqueryFile, 'utf8') });
        }).then(function () {
            return page.goto('http://127.0.0.1:' + port + '/tests/toastr-tests.html');
        }).then(function () {
            return page.waitForFunction(function () {
                var el = document.getElementById('qunit-testresult');
                return el && /tests completed/i.test(el.textContent);
            }, null, { timeout: 180000 });
        }).then(function () {
            return page.evaluate(function () {
                var result = document.getElementById('qunit-testresult');
                var fails = document.querySelectorAll('#qunit-tests > li.fail');
                return {
                    jquery: window.jQuery.fn.jquery,
                    toastr: window.toastr.version,
                    total: Number(result.querySelector('.total').textContent),
                    failed: Number(result.querySelector('.failed').textContent),
                    failures: Array.prototype.map.call(fails, function (li) { return li.innerText; })
                };
            });
        }).then(function (r) {
            console.log('toastr ' + r.toastr + ' (' + toastrSource + ') on jQuery ' + r.jquery);
            console.log(r.total + ' assertions, ' + r.failed + ' failed');
            r.failures.forEach(function (f) { console.log('\nFAIL: ' + f); });
            pageErrors.forEach(function (e) { console.log('\nPAGE ERROR: ' + e); });
            failed = r.failed > 0 || r.total === 0 || pageErrors.length > 0;
        });
    }).catch(function (e) {
        console.error(e);
    }).then(function () {
        return browser && browser.close();
    }).then(function () {
        server.close();
        process.exit(failed ? 1 : 0);
    });
}

server.listen(0, '127.0.0.1', run);
